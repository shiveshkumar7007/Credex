import { DEFAULT_ENGINE_CONFIG, type EngineConfig } from './config.js'
import { getModelPricing, resolveActiveModelRates } from './current-cost.js'
import type { WorkloadLine } from '../workload.js'

export interface CacheSensitivityPoint {
  hitRate: number
  hitRatePercent: number
  monthlyCostWithCache: number
  monthlySavingVsStandard: number
  isNetPositive: boolean
}

export interface CacheBreakEvenAnalysis {
  supported: boolean
  modelId: string
  displayName: string
  repeatedTokensPerMonth: number
  standardRatePerMillion: number
  cacheReadRatePerMillion: number | null
  cacheWriteRatePerMillion: number | null
  explicitStorageCostPerMonth: number
  writeTtlMinutes: number | null
  /**
   * Minimum hit rate (0..1) on repeated-prefix tokens required for caching
   * to break even against standard input pricing (null if unsupported or impossible).
   */
  breakEvenHitRate: number | null
  /**
   * Exact minimum monthly requests needed to cover fixed explicit hourly cache
   * storage at the configured hit rate (0 when no hourly storage applies, null if unviable).
   */
  minMonthlyRequestsForStorage: number | null
  activeHitRate: number
  activeMonthlySaving: number
  viableAtActiveHitRate: boolean
  explanation: string
  sensitivityCurve: CacheSensitivityPoint[]
}

function roundCents(value: number): number {
  return Number(value.toFixed(2))
}

/**
 * Computes deterministic prompt-caching break-even economics and a hit-rate
 * sensitivity curve (0%..99%) including write surcharges and explicit hourly
 * context storage fees.
 */
export function analyzeCacheBreakEven(
  line: WorkloadLine,
  modelId: string = line.modelId,
  config: EngineConfig = DEFAULT_ENGINE_CONFIG,
): CacheBreakEvenAnalysis {
  const pricing = getModelPricing(modelId)
  const rates = resolveActiveModelRates(
    pricing,
    line.averageInputTokens,
    config,
    line.dataResidency,
  )
  const cache = rates.promptCache
  const activeHitRate = line.cacheHitRateOverride ?? config.cacheHitRate
  const standardRate = rates.standard.inputPerMillion

  if (!cache || cache.readPerMillion === null) {
    return {
      supported: false,
      modelId: pricing.modelId,
      displayName: pricing.displayName,
      repeatedTokensPerMonth: 0,
      standardRatePerMillion: standardRate,
      cacheReadRatePerMillion: null,
      cacheWriteRatePerMillion: null,
      explicitStorageCostPerMonth: 0,
      writeTtlMinutes: null,
      breakEvenHitRate: null,
      minMonthlyRequestsForStorage: null,
      activeHitRate,
      activeMonthlySaving: 0,
      viableAtActiveHitRate: false,
      explanation: `${pricing.displayName} has no verified prompt-caching read rate in the catalog.`,
      sensitivityCurve: [],
    }
  }

  const readRate = cache.readPerMillion
  const missRate = cache.writePerMillion ?? standardRate
  const repeatedPrefixTokens = line.averageInputTokens * line.repeatedPrefixShare
  const repeatedTokensPerMonth = line.requestsPerMonth * repeatedPrefixTokens
  const storageRatePerMillionPerHour = cache.cacheStoragePerMillionPerHour ?? 0
  const explicitStorageCost =
    repeatedPrefixTokens > 0 && storageRatePerMillionPerHour > 0
      ? (repeatedPrefixTokens / 1_000_000) *
        storageRatePerMillionPerHour *
        config.cacheStorageHoursPerMonth
      : 0

  const standardRepeatedMonthly = repeatedTokensPerMonth * (standardRate / 1_000_000)
  const storagePerMillionRepeated =
    repeatedTokensPerMonth > 0 ? explicitStorageCost / (repeatedTokensPerMonth / 1_000_000) : 0

  // Solve: h * readRate + (1 - h) * missRate + storagePerMillionRepeated = standardRate
  // => h * (missRate - readRate) = missRate + storagePerMillionRepeated - standardRate
  const denominator = missRate - readRate
  let breakEvenHitRate: number | null = null
  if (denominator > 0 && repeatedTokensPerMonth > 0) {
    const rawH = (missRate + storagePerMillionRepeated - standardRate) / denominator
    if (rawH <= 0) {
      breakEvenHitRate = 0
    } else if (rawH <= 1) {
      breakEvenHitRate = Number(rawH.toFixed(4))
    } else {
      breakEvenHitRate = null
    }
  } else if (denominator === 0 && storagePerMillionRepeated === 0 && missRate < standardRate) {
    breakEvenHitRate = 0
  }

  // Per-request net token saving at active hit rate before fixed hourly storage.
  const blendedPerMillionAtActive = activeHitRate * readRate + (1 - activeHitRate) * missRate
  const savingPerRequest =
    repeatedPrefixTokens > 0
      ? (repeatedPrefixTokens / 1_000_000) * (standardRate - blendedPerMillionAtActive)
      : 0

  let minMonthlyRequestsForStorage: number | null = 0
  if (explicitStorageCost > 0) {
    minMonthlyRequestsForStorage =
      savingPerRequest > 0 ? Math.ceil(explicitStorageCost / savingPerRequest) : null
  }

  const curveRates = [0, 0.1, 0.25, 0.4, 0.5, 0.65, 0.8, 0.9, 0.99]
  const sensitivityCurve: CacheSensitivityPoint[] = curveRates.map((hitRate) => {
    const blended = hitRate * readRate + (1 - hitRate) * missRate
    const cachedCost =
      repeatedTokensPerMonth * (blended / 1_000_000) +
      (line.requestsPerMonth > 0 ? explicitStorageCost : 0)
    const saving = standardRepeatedMonthly - cachedCost
    return {
      hitRate,
      hitRatePercent: Math.round(hitRate * 100),
      monthlyCostWithCache: roundCents(cachedCost),
      monthlySavingVsStandard: roundCents(saving),
      isNetPositive: saving > 0,
    }
  })

  const activeBlended = activeHitRate * readRate + (1 - activeHitRate) * missRate
  const activeCachedCost =
    repeatedTokensPerMonth * (activeBlended / 1_000_000) +
    (line.requestsPerMonth > 0 ? explicitStorageCost : 0)
  const activeMonthlySaving = roundCents(standardRepeatedMonthly - activeCachedCost)
  const viableAtActiveHitRate = activeMonthlySaving > 0

  let explanation: string
  if (repeatedTokensPerMonth === 0) {
    explanation = 'Set repeated-prefix share > 0% and requests > 0 to evaluate caching break-even.'
  } else if (breakEvenHitRate === null) {
    explanation = `Not viable at current volume: fixed storage ($${explicitStorageCost.toFixed(2)}/mo) and/or write surcharge outweigh maximum possible read savings.`
  } else if (breakEvenHitRate === 0) {
    explanation = `No write surcharge penalty — caching saves money on any positive hit rate${cache.writeTtlMinutes ? ` (TTL ${cache.writeTtlMinutes}m)` : ''}.`
  } else {
    explanation = `Needs at least ${(breakEvenHitRate * 100).toFixed(1)}% hit rate on repeated prefixes to beat standard input${cache.writeTtlMinutes ? ` (TTL ${cache.writeTtlMinutes}m)` : ''}${explicitStorageCost > 0 ? ` including $${explicitStorageCost.toFixed(2)}/mo explicit storage` : ''}.`
  }

  return {
    supported: true,
    modelId: pricing.modelId,
    displayName: pricing.displayName,
    repeatedTokensPerMonth,
    standardRatePerMillion: standardRate,
    cacheReadRatePerMillion: readRate,
    cacheWriteRatePerMillion: cache.writePerMillion,
    explicitStorageCostPerMonth: roundCents(explicitStorageCost),
    writeTtlMinutes: cache.writeTtlMinutes,
    breakEvenHitRate,
    minMonthlyRequestsForStorage,
    activeHitRate,
    activeMonthlySaving,
    viableAtActiveHitRate,
    explanation,
    sensitivityCurve,
  }
}
