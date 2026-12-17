import { calculateBatchLever } from './batch.js'
import { calculateCachingLever } from './caching.js'
import { DEFAULT_ENGINE_CONFIG, type EngineConfig } from './config.js'
import {
  assertProviderMatchesModel,
  getModelPricing,
  isModelEligibleForRecommendation,
  resolveActiveModelRates,
} from './current-cost.js'
import { costForModel, downgradeLine } from './downgrade.js'
import { calculateRoutingLever } from './routing.js'
import type {
  EngineLineResult,
  EngineResult,
  EngineWarning,
  LeverSavings,
  ModelOption,
} from './types.js'
import { modelPricing } from '../pricing.js'
import { workloadLinesSchema } from '../report.js'
import { getModelTier, isTierAcceptable, type QualityTier } from '../tiers.js'
import type { WorkloadLine } from '../workload.js'

const TIER_RANK: Record<QualityTier, number> = {
  frontier: 3,
  mid: 2,
  small: 1,
}

const ALREADY_EFFICIENT_THRESHOLD = 0.05
const LARGE_SAVINGS_WARNING_THRESHOLD = 0.9

interface UnroundedLineCalculation {
  currentModelId: string
  recommendedModelId: string
  currentCost: number
  finalCost: number
  savings: LeverSavings
  reason: string
  warnings: EngineWarning[]
  topOptions: Array<Omit<ModelOption, 'estimatedFinalCost'> & { unroundedFinalCost: number }>
}

/**
 * Deterministic 5-lever cost engine.
 *
 * Lever order (applied sequentially to a running unrounded cost state):
 * 1. Candidate selection / downgrade (evaluated by post-caching+batch cost).
 * 2. Prompt caching (input side only; misses pay write rate instead of standard input).
 * 3. Batch processing (all batchable requests including output; provider stacking rules).
 * 4. Small-tier routing (easy share per task type; skipped for must-stay-frontier).
 * 5. Committed capacity (flat 20% discount applied last to remaining spend).
 *
 * Rounding is deferred until the presentation boundary using largest-remainder cent
 * allocation so displayed current - final equals the sum of displayed lever savings
 * to the exact cent.
 */
export function calculateEngine(
  lines: WorkloadLine[],
  config: EngineConfig = DEFAULT_ENGINE_CONFIG,
): EngineResult {
  if (Array.isArray(lines)) {
    for (const line of lines) {
      if (line && typeof line === 'object') {
        assertProviderMatchesModel(line)
      }
    }
  }
  const parsedLines = workloadLinesSchema.parse(lines)
  const unroundedLines = parsedLines.map((line) => calculateEngineLineUnrounded(line, config))

  const lineResults: EngineLineResult[] = unroundedLines.map((line) => {
    const displayCurrent = roundCents(line.currentCost)
    const displayFinal = roundCents(line.finalCost)
    const displaySavings = roundCents(Math.max(0, displayCurrent - displayFinal))
    const reconciledLevers = allocateCentsToTarget(line.savings, displaySavings)
    const lineOptimisationSavings = roundCents(
      reconciledLevers.downgrade +
        reconciledLevers.caching +
        reconciledLevers.batch +
        reconciledLevers.routing,
    )
    const lineMeterlineSavings = reconciledLevers.committedCapacity

    return {
      currentModelId: line.currentModelId,
      recommendedModelId: line.recommendedModelId,
      currentCost: displayCurrent,
      finalCost: displayFinal,
      optimisationSavings: lineOptimisationSavings,
      meterlineSavings: lineMeterlineSavings,
      annualSavings: roundCents(displaySavings * 12),
      savings: reconciledLevers,
      reason: line.reason,
      warnings: line.warnings,
      topOptions: line.topOptions.map((option) => ({
        modelId: option.modelId,
        displayName: option.displayName,
        estimatedFinalCost: roundCents(option.unroundedFinalCost),
        tier: option.tier,
        tradeOff: option.tradeOff,
      })),
    }
  })

  const unroundedCurrentTotal = unroundedLines.reduce((sum, line) => sum + line.currentCost, 0)
  const unroundedOptimisationTotal = unroundedLines.reduce(
    (sum, line) =>
      sum +
      line.savings.downgrade +
      line.savings.caching +
      line.savings.batch +
      line.savings.routing,
    0,
  )

  // Sum totals in integer cents directly from the rounded per-line results so
  // every total field equals the sum of its line rows to the exact cent.
  const displayCurrentMonthly = sumDollarsInCents(lineResults.map((line) => line.currentCost))
  const displayOptimisedMonthly = sumDollarsInCents(lineResults.map((line) => line.finalCost))
  const displayMonthlySavings = roundCents(
    Math.max(0, displayCurrentMonthly - displayOptimisedMonthly),
  )
  const displayPerLever: LeverSavings = {
    downgrade: sumDollarsInCents(lineResults.map((line) => line.savings.downgrade)),
    caching: sumDollarsInCents(lineResults.map((line) => line.savings.caching)),
    batch: sumDollarsInCents(lineResults.map((line) => line.savings.batch)),
    routing: sumDollarsInCents(lineResults.map((line) => line.savings.routing)),
    committedCapacity: sumDollarsInCents(lineResults.map((line) => line.savings.committedCapacity)),
  }
  const displayOptimisationSavings = sumDollarsInCents(
    lineResults.map((line) => line.optimisationSavings),
  )
  const displayMeterlineSavings = displayPerLever.committedCapacity

  return {
    lines: lineResults,
    totals: {
      currentMonthly: displayCurrentMonthly,
      optimisedMonthly: displayOptimisedMonthly,
      monthlySavings: displayMonthlySavings,
      optimisationSavings: displayOptimisationSavings,
      meterlineSavings: displayMeterlineSavings,
      annualSavings: roundCents(displayMonthlySavings * 12),
      perLever: displayPerLever,
    },
    highSavings: displayMonthlySavings > 1000,
    lowSavings: displayMonthlySavings < 50,
    alreadyEfficient:
      unroundedCurrentTotal === 0 ||
      unroundedOptimisationTotal < unroundedCurrentTotal * ALREADY_EFFICIENT_THRESHOLD,
  }
}

export function calculateEngineLineUnrounded(
  line: WorkloadLine,
  config: EngineConfig = DEFAULT_ENGINE_CONFIG,
): UnroundedLineCalculation {
  const currentPricing = getModelPricing(line.modelId)
  const currentRates = resolveActiveModelRates(currentPricing, line.averageInputTokens, config)

  if (line.requestsPerMonth === 0) {
    return {
      currentModelId: line.modelId,
      recommendedModelId: line.modelId,
      currentCost: 0,
      finalCost: 0,
      savings: zeroLeverSavings(),
      reason: 'Zero requests means this workload has no model cost or savings.',
      warnings: [],
      topOptions: [],
    }
  }

  const state0 = costForModel(line, line.modelId, config)
  const downgrade = downgradeLine(line, config)
  const recommendedPricing = getModelPricing(downgrade.recommendedModelId)
  const recommendedRates = resolveActiveModelRates(
    recommendedPricing,
    line.averageInputTokens,
    config,
  )

  const warnings: EngineWarning[] = [...downgrade.warnings]
  if (currentRates.usedLongContext) {
    warnings.push({
      code: 'long-context-applied',
      message: `${currentPricing.displayName} long-context pricing applied (average input tokens exceed ${currentRates.promptThresholdTokens?.toLocaleString('en-US')}).`,
    })
  } else if (recommendedRates.usedLongContext) {
    warnings.push({
      code: 'long-context-applied',
      message: `${recommendedPricing.displayName} long-context pricing applied (average input tokens exceed ${recommendedRates.promptThresholdTokens?.toLocaleString('en-US')}).`,
    })
  }

  const chosenListCost = costForModel(line, downgrade.recommendedModelId, config)
  let state1 = downgrade.costAfterDowngrade
  let downgradeSaving = state0 - state1
  let cachingSaving = 0
  let batchSaving = 0
  let state3: number

  if (chosenListCost <= state0) {
    const caching = calculateCachingLever(line, downgrade.recommendedModelId, state1, config)
    const state2 = caching.costAfterCaching
    cachingSaving = state1 - state2

    const batch = calculateBatchLever(line, downgrade.recommendedModelId, state2, config)
    state3 = batch.costAfterBatch
    batchSaving = state2 - state3
  } else {
    // Rare case: chosen model has higher list price than current, yet lower cost after caching+batch.
    const caching = calculateCachingLever(
      line,
      downgrade.recommendedModelId,
      chosenListCost,
      config,
    )
    const batch = calculateBatchLever(
      line,
      downgrade.recommendedModelId,
      caching.costAfterCaching,
      config,
    )
    const netTarget = Math.min(state0, batch.costAfterBatch)
    const totalSubSavings = Math.max(0, state0 - netTarget)
    const rawCombined = caching.savings + batch.savings
    if (rawCombined > 0 && totalSubSavings > 0) {
      cachingSaving = totalSubSavings * (caching.savings / rawCombined)
      batchSaving = totalSubSavings - cachingSaving
    }
    state1 = state0
    downgradeSaving = 0
    const state2 = state1 - cachingSaving
    state3 = state2 - batchSaving
  }

  const routing = calculateRoutingLever(line, downgrade.recommendedModelId, state3, config)
  const state4 = routing.costAfterRouting
  const routingSaving = state3 - state4

  const state5 = Math.max(0, state4 * (1 - config.committedCapacityDiscount))
  const committedSaving = state4 - state5

  const unroundedOptSavings = downgradeSaving + cachingSaving + batchSaving + routingSaving
  if (state0 > 0 && unroundedOptSavings > state0 * LARGE_SAVINGS_WARNING_THRESHOLD) {
    warnings.push({
      code: 'large-savings',
      message: `Estimated optimisation savings exceed 90% of current spend; these savings need a quality evaluation on your real prompts before migrating.`,
    })
  }

  const topOptions = getTopOptionsUnrounded(line, config)

  const reason = downgrade.currentBelowRequirement
    ? `Kept ${currentPricing.displayName} with $0 downgrade savings because it is below the ${line.qualityRequirement} tier.`
    : downgrade.recommendedModelId === line.modelId
      ? `${currentPricing.displayName} is already the cheapest acceptable option meeting ${line.qualityRequirement} for ${line.taskType}.`
      : `Switching from ${currentPricing.displayName} to ${recommendedPricing.displayName} delivers the lowest post-caching and post-batch cost meeting ${line.qualityRequirement} for ${line.taskType}.`

  return {
    currentModelId: line.modelId,
    recommendedModelId: downgrade.recommendedModelId,
    currentCost: state0,
    finalCost: state5,
    savings: {
      downgrade: downgradeSaving,
      caching: cachingSaving,
      batch: batchSaving,
      routing: routingSaving,
      committedCapacity: committedSaving,
    },
    reason,
    warnings,
    topOptions,
  }
}

function getTopOptionsUnrounded(line: WorkloadLine, config: EngineConfig) {
  const acceptableModels = modelPricing.filter((model) => {
    const providerAllowed =
      config.restrictToProviders.length === 0 ||
      config.restrictToProviders.includes(model.provider) ||
      model.modelId === line.modelId
    if (!providerAllowed) {
      return false
    }
    if (!isModelEligibleForRecommendation(model, config) && model.modelId !== line.modelId) {
      return false
    }
    const tier = getModelTier(model.modelId, line.taskType).tier
    return isTierAcceptable(tier, line.qualityRequirement, line.taskType)
  })

  return acceptableModels
    .map((model) => {
      const listCost = costForModel(line, model.modelId, config)
      const caching = calculateCachingLever(line, model.modelId, listCost, config)
      const batch = calculateBatchLever(line, model.modelId, caching.costAfterCaching, config)
      const routing = calculateRoutingLever(line, model.modelId, batch.costAfterBatch, config)
      const finalCost = Math.max(
        0,
        routing.costAfterRouting * (1 - config.committedCapacityDiscount),
      )
      const tier = getModelTier(model.modelId, line.taskType).tier

      return {
        modelId: model.modelId,
        lifecycleStatus: model.lifecycleStatus,
        displayName: model.displayName,
        unroundedFinalCost: finalCost,
        tier,
        tradeOff:
          tier === 'frontier'
            ? 'Highest quality margin, usually highest cost.'
            : tier === 'mid'
              ? 'Balanced quality and cost; may need an evaluation.'
              : 'Lowest cost; validate difficult or agentic requests.',
      }
    })
    .sort((left, right) => {
      const diff = left.unroundedFinalCost - right.unroundedFinalCost
      if (Math.abs(diff) > 1e-12) {
        return diff
      }
      if (left.lifecycleStatus !== 'deprecated' && right.lifecycleStatus === 'deprecated') {
        return -1
      }
      if (right.lifecycleStatus !== 'deprecated' && left.lifecycleStatus === 'deprecated') {
        return 1
      }
      if (left.modelId === line.modelId && right.modelId !== line.modelId) {
        return -1
      }
      if (right.modelId === line.modelId && left.modelId !== line.modelId) {
        return 1
      }
      const tierDiff = TIER_RANK[right.tier] - TIER_RANK[left.tier]
      if (tierDiff !== 0) {
        return tierDiff
      }
      return left.modelId.localeCompare(right.modelId)
    })
    .slice(0, 3)
}

function roundCents(value: number): number {
  return Number(value.toFixed(2))
}

function sumDollarsInCents(values: number[]): number {
  return values.reduce((totalCents, value) => totalCents + Math.round(value * 100), 0) / 100
}

/**
 * Largest-remainder (Hamilton) cent allocation.
 * Converts unrounded lever savings into integer cents whose sum equals
 * roundCents(targetSavings) * 100 exactly, preventing 1-cent chart discrepancies.
 */
function allocateCentsToTarget(savings: LeverSavings, targetDollars: number): LeverSavings {
  const targetCents = Math.max(0, Math.round(targetDollars * 100))
  if (targetCents === 0) {
    return zeroLeverSavings()
  }

  const keys: Array<keyof LeverSavings> = [
    'downgrade',
    'caching',
    'batch',
    'routing',
    'committedCapacity',
  ]
  const exactCents = keys.map((key) => Math.max(0, savings[key]) * 100)
  const cents = exactCents.map((value) => Math.floor(value))
  let diff = targetCents - cents.reduce((sum, value) => sum + value, 0)

  if (diff > 0) {
    const order = keys
      .map((_, index) => ({
        index,
        remainder: (exactCents[index] ?? 0) - (cents[index] ?? 0),
        exact: exactCents[index] ?? 0,
      }))
      .sort((a, b) => b.remainder - a.remainder || b.exact - a.exact)

    let cursor = 0
    while (diff > 0 && order.length > 0) {
      const item = order[cursor % order.length]
      if (item) {
        cents[item.index] = (cents[item.index] ?? 0) + 1
      }
      diff -= 1
      cursor += 1
    }
  } else if (diff < 0) {
    const order = keys
      .map((_, index) => ({
        index,
        remainder: (exactCents[index] ?? 0) - (cents[index] ?? 0),
      }))
      .sort((a, b) => a.remainder - b.remainder)

    let cursor = 0
    while (diff < 0 && cursor < order.length * 4) {
      const item = order[cursor % order.length]
      if (item && (cents[item.index] ?? 0) > 0) {
        cents[item.index] = (cents[item.index] ?? 0) - 1
        diff += 1
      }
      cursor += 1
    }
  }

  return {
    downgrade: (cents[0] ?? 0) / 100,
    caching: (cents[1] ?? 0) / 100,
    batch: (cents[2] ?? 0) / 100,
    routing: (cents[3] ?? 0) / 100,
    committedCapacity: (cents[4] ?? 0) / 100,
  }
}

function zeroLeverSavings(): LeverSavings {
  return {
    downgrade: 0,
    caching: 0,
    batch: 0,
    routing: 0,
    committedCapacity: 0,
  }
}

export {
  calculateCurrentCost,
  ProviderModelMismatchError,
  UnknownModelError,
} from './current-cost.js'
