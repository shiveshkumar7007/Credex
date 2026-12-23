import { getModelPricing, resolveActiveModelRates } from './current-cost.js'
import { DEFAULT_ENGINE_CONFIG, type EngineConfig } from './config.js'
import type { WorkloadLine } from '../workload.js'

export interface ContextCliffAlert {
  lineIndex: number
  modelId: string
  displayName: string
  averageInputTokens: number
  thresholdTokens: number
  percentOfThreshold: number
  status: 'exceeded' | 'approaching'
  standardInputBefore: number
  standardInputAfter: number
  standardOutputBefore: number
  standardOutputAfter: number
  rateJumpMultiplier: number
  message: string
}

/**
 * Detects workloads that exceed OR sit within 20% below a model's long-context
 * pricing cliff (e.g. >100K on Claude Haiku 5.5, >200K on Grok 4, >272K on GPT-6 Luna).
 * Helps engineering teams catch p95 prompts that silently multiply unit token rates.
 */
export function detectContextCliffs(
  lines: readonly WorkloadLine[],
  config: EngineConfig = DEFAULT_ENGINE_CONFIG,
): ContextCliffAlert[] {
  const alerts: ContextCliffAlert[] = []

  lines.forEach((line, index) => {
    const model = getModelPricing(line.modelId)
    const longContext = model.longContext
    if (!longContext || longContext.promptThresholdTokens <= 0) {
      return
    }
    const threshold = longContext.promptThresholdTokens
    const ratio = line.averageInputTokens / threshold
    if (ratio < 0.8) {
      return
    }

    const baseRates = resolveActiveModelRates(model, 100, config, line.dataResidency)
    const longRates = resolveActiveModelRates(model, threshold + 1, config, line.dataResidency)
    const multiplier =
      baseRates.standard.inputPerMillion > 0
        ? Number(
            (longRates.standard.inputPerMillion / baseRates.standard.inputPerMillion).toFixed(2),
          )
        : 1
    const status: ContextCliffAlert['status'] =
      line.averageInputTokens > threshold ? 'exceeded' : 'approaching'

    alerts.push({
      lineIndex: index,
      modelId: model.modelId,
      displayName: model.displayName,
      averageInputTokens: line.averageInputTokens,
      thresholdTokens: threshold,
      percentOfThreshold: Number((ratio * 100).toFixed(1)),
      status,
      standardInputBefore: baseRates.standard.inputPerMillion,
      standardInputAfter: longRates.standard.inputPerMillion,
      standardOutputBefore: baseRates.standard.outputPerMillion,
      standardOutputAfter: longRates.standard.outputPerMillion,
      rateJumpMultiplier: multiplier,
      message:
        status === 'exceeded'
          ? `Line ${index + 1} exceeds ${model.displayName}'s ${threshold.toLocaleString('en-US')}-token cliff (${multiplier}× input rate active: $${baseRates.standard.inputPerMillion.toFixed(2)} → $${longRates.standard.inputPerMillion.toFixed(2)}/1M).`
          : `Line ${index + 1} is at ${(ratio * 100).toFixed(0)}% of ${model.displayName}'s ${threshold.toLocaleString('en-US')}-token cliff — p95 prompts may trigger ${multiplier}× input pricing.`,
    })
  })

  return alerts
}

export interface TokenLifecycleCostBreakdown {
  modelId: string
  displayName: string
  creator: string
  hostingProvider: string
  standardInputTokens: number
  cachedReadTokens: number
  cacheWriteOrMissTokens: number
  outputTokens: number
  uncachedInputCost: number
  cachedReadCost: number
  cacheWriteCost: number
  explicitStorageCost: number
  outputCost: number
  batchDiscountApplied: number
  monthlyTotalRealTime: number
  monthlyTotalWithBatch: number
  costPerThousandRequests: number
  longContextThreshold: number | null
  contextWindowTokens: number | null
  latencyClass: string | null
  structuredOutput: boolean | null
  functionCalling: boolean | null
  reasoning: boolean | null
  streaming: boolean | null
  multimodal: boolean | null
  pricingVerified: boolean
}

function roundCents(value: number): number {
  return Number(value.toFixed(2))
}

/**
 * Disaggregates a single workload's monthly spend across the full token lifecycle
 * (uncached input, cached reads, cache writes/misses, explicit storage, output,
 * and batch savings) for transparent side-by-side comparison.
 */
export function buildTokenLifecycleBreakdown(
  line: WorkloadLine,
  modelId: string,
  config: EngineConfig = DEFAULT_ENGINE_CONFIG,
): TokenLifecycleCostBreakdown {
  const model = getModelPricing(modelId)
  const rates = resolveActiveModelRates(model, line.averageInputTokens, config, line.dataResidency)
  const totalInputTokens = line.requestsPerMonth * line.averageInputTokens
  const outputTokens = line.requestsPerMonth * line.averageOutputTokens

  const hasCache = Boolean(rates.promptCache && rates.promptCache.readPerMillion !== null)
  const effectiveHitRate = line.cacheHitRateOverride ?? config.cacheHitRate
  const repeatedTokens = hasCache ? totalInputTokens * line.repeatedPrefixShare : 0
  const uncachedTokens = totalInputTokens - repeatedTokens
  const cachedReadTokens = repeatedTokens * effectiveHitRate
  const cacheWriteOrMissTokens = repeatedTokens - cachedReadTokens

  const uncachedInputCost = uncachedTokens * (rates.standard.inputPerMillion / 1_000_000)
  const cachedReadCost =
    hasCache && rates.promptCache?.readPerMillion !== null && rates.promptCache
      ? cachedReadTokens * (rates.promptCache.readPerMillion / 1_000_000)
      : 0
  const missRate = rates.promptCache?.writePerMillion ?? rates.standard.inputPerMillion
  const cacheWriteCost = hasCache ? cacheWriteOrMissTokens * (missRate / 1_000_000) : 0
  const storageRate = rates.promptCache?.cacheStoragePerMillionPerHour ?? 0
  const explicitStorageCost =
    hasCache && storageRate > 0 && line.requestsPerMonth > 0
      ? ((line.averageInputTokens * line.repeatedPrefixShare) / 1_000_000) *
        storageRate *
        config.cacheStorageHoursPerMonth
      : 0
  const outputCost = outputTokens * (rates.standard.outputPerMillion / 1_000_000)

  const listInputTotal = totalInputTokens * (rates.standard.inputPerMillion / 1_000_000)
  const rawCachedTotal = cachedReadCost + cacheWriteCost + explicitStorageCost + uncachedInputCost
  const effectiveInputTotal = hasCache ? Math.min(listInputTotal, rawCachedTotal) : listInputTotal
  const monthlyTotalRealTime = Math.max(0, effectiveInputTotal + outputCost)

  let batchDiscountApplied = 0
  if (rates.batch && line.batchableShare > 0 && line.requestsPerMonth > 0) {
    const batchOutSaving =
      outputTokens *
      line.batchableShare *
      (Math.max(0, rates.standard.outputPerMillion - rates.batch.outputPerMillion) / 1_000_000)
    const nonRepeatedBatchInSaving =
      uncachedTokens *
      line.batchableShare *
      (Math.max(0, rates.standard.inputPerMillion - rates.batch.inputPerMillion) / 1_000_000)
    const cachedActive =
      hasCache &&
      cachedReadCost + cacheWriteCost + explicitStorageCost <
        repeatedTokens * (rates.standard.inputPerMillion / 1_000_000)
    const repeatedBatchInSaving =
      repeatedTokens > 0
        ? model.stacksBatchWithCaching && cachedActive
          ? (cachedReadCost + cacheWriteCost) * line.batchableShare * rates.batch.discountFraction
          : Math.max(
              0,
              (cachedActive
                ? (cachedReadCost + cacheWriteCost) * line.batchableShare
                : repeatedTokens *
                  line.batchableShare *
                  (rates.standard.inputPerMillion / 1_000_000)) -
                repeatedTokens * line.batchableShare * (rates.batch.inputPerMillion / 1_000_000),
            )
        : 0
    batchDiscountApplied = Math.max(
      0,
      batchOutSaving + nonRepeatedBatchInSaving + repeatedBatchInSaving,
    )
  }

  const monthlyTotalWithBatch = Math.max(0, monthlyTotalRealTime - batchDiscountApplied)
  const caps = model.catalog?.capabilities

  return {
    modelId: model.modelId,
    displayName: model.displayName,
    creator: model.catalog?.creator ?? model.provider,
    hostingProvider: model.catalog?.hostingProvider ?? model.provider,
    standardInputTokens: Math.round(uncachedTokens),
    cachedReadTokens: Math.round(cachedReadTokens),
    cacheWriteOrMissTokens: Math.round(cacheWriteOrMissTokens),
    outputTokens: Math.round(outputTokens),
    uncachedInputCost: roundCents(uncachedInputCost),
    cachedReadCost: roundCents(cachedReadCost),
    cacheWriteCost: roundCents(cacheWriteCost),
    explicitStorageCost: roundCents(explicitStorageCost),
    outputCost: roundCents(outputCost),
    batchDiscountApplied: roundCents(batchDiscountApplied),
    monthlyTotalRealTime: roundCents(monthlyTotalRealTime),
    monthlyTotalWithBatch: roundCents(monthlyTotalWithBatch),
    costPerThousandRequests:
      line.requestsPerMonth > 0
        ? Number(((monthlyTotalWithBatch / line.requestsPerMonth) * 1000).toFixed(4))
        : 0,
    longContextThreshold: model.longContext?.promptThresholdTokens ?? null,
    contextWindowTokens: model.catalog?.contextWindowTokens ?? null,
    latencyClass: caps?.latencyClass ?? null,
    structuredOutput: caps?.structuredOutput ?? null,
    functionCalling: caps?.functionCalling ?? null,
    reasoning: caps?.reasoning ?? null,
    streaming: caps?.streaming ?? null,
    multimodal: caps?.multimodal ?? null,
    pricingVerified: model.pricingVerified !== false,
  }
}
