import { calculateBatchLever } from './batch.js'
import { calculateCachingLever } from './caching.js'
import { DEFAULT_ENGINE_CONFIG, type EngineConfig } from './config.js'
import {
  getModelPricing,
  isModelEligibleForRecommendation,
  resolveActiveModelRates,
} from './current-cost.js'
import { calculateRoutingLever } from './routing.js'
import type { EngineWarning } from './types.js'
import { modelPricing, type LatencyClass, type ModelLifecycleStatus } from '../pricing.js'
import {
  buildCandidateComparisonSort,
  checkModelCapabilityCompatibility,
  computeParetoFrontierIds,
} from '../suitability.js'
import { getModelTier, isTierAcceptable, type QualityTier } from '../tiers.js'
import { workloadLineSchema, type WorkloadLine } from '../workload.js'

const TIER_RANK: Record<QualityTier, number> = {
  frontier: 3,
  mid: 2,
  small: 1,
}

export function costForModel(
  line: WorkloadLine,
  modelId: string,
  config: EngineConfig = DEFAULT_ENGINE_CONFIG,
): number {
  const parsed = workloadLineSchema.parse(line)
  const model = getModelPricing(modelId)
  const rates = resolveActiveModelRates(
    model,
    parsed.averageInputTokens,
    config,
    parsed.dataResidency,
  )

  const inputCost =
    parsed.requestsPerMonth *
    parsed.averageInputTokens *
    (rates.standard.inputPerMillion / 1_000_000)
  const outputCost =
    parsed.requestsPerMonth *
    parsed.averageOutputTokens *
    (rates.standard.outputPerMillion / 1_000_000)
  return inputCost + outputCost
}

export function evaluateCandidateAfterCachingAndBatch(
  line: WorkloadLine,
  modelId: string,
  config: EngineConfig = DEFAULT_ENGINE_CONFIG,
): {
  listCost: number
  costAfterCaching: number
  costAfterBatch: number
  cachingSavings: number
  batchSavings: number
} {
  const listCost = costForModel(line, modelId, config)
  const caching = calculateCachingLever(line, modelId, listCost, config)
  const batch = calculateBatchLever(line, modelId, caching.costAfterCaching, config)

  return {
    listCost,
    costAfterCaching: caching.costAfterCaching,
    costAfterBatch: batch.costAfterBatch,
    cachingSavings: caching.savings,
    batchSavings: batch.savings,
  }
}

export interface RankedCandidate {
  modelId: string
  displayName: string
  creator: string
  hostingProvider: string
  lifecycleStatus: ModelLifecycleStatus
  tier: QualityTier
  latencyClass: LatencyClass | null
  operationalComplexity: 'low' | 'medium' | 'high'
  contextWindowTokens: number | null
  residencyMatch: boolean
  paretoOptimal: boolean
  capabilityUnknowns: string[]
  pricingVerified: boolean
  listCost: number
  costAfterCaching: number
  costAfterBatch: number
  costAfterRouting: number
  finalCost: number
  tradeOff: string
}

export function evaluateCandidateFullPipeline(
  line: WorkloadLine,
  modelId: string,
  config: EngineConfig = DEFAULT_ENGINE_CONFIG,
): {
  listCost: number
  costAfterCaching: number
  costAfterBatch: number
  costAfterRouting: number
  finalCost: number
  cachingSavings: number
  batchSavings: number
  routingSavings: number
} {
  const evaluated = evaluateCandidateAfterCachingAndBatch(line, modelId, config)
  const routing = calculateRoutingLever(line, modelId, evaluated.costAfterBatch, config)
  const finalCost = Math.max(0, routing.costAfterRouting * (1 - config.committedCapacityDiscount))
  return {
    ...evaluated,
    costAfterRouting: routing.costAfterRouting,
    finalCost,
    routingSavings: routing.savings,
  }
}

export function rankAcceptableCandidates(
  line: WorkloadLine,
  config: EngineConfig = DEFAULT_ENGINE_CONFIG,
  includeCurrentFallback = true,
): RankedCandidate[] {
  const parsed = workloadLineSchema.parse(line)
  const acceptableModels = modelPricing.filter((model) => {
    const providerAllowed =
      config.restrictToProviders.length === 0 ||
      config.restrictToProviders.includes(model.provider) ||
      (includeCurrentFallback && model.modelId === parsed.modelId)
    if (!providerAllowed) {
      return false
    }
    if (
      !isModelEligibleForRecommendation(model, config) &&
      !(includeCurrentFallback && model.modelId === parsed.modelId)
    ) {
      return false
    }
    const compat = checkModelCapabilityCompatibility(model, parsed)
    if (!compat.compatible && !(includeCurrentFallback && model.modelId === parsed.modelId)) {
      return false
    }
    const tier = getModelTier(model.modelId, parsed.taskType).tier
    return isTierAcceptable(tier, parsed.qualityRequirement, parsed.taskType)
  })

  const priority = config.optimizationPriority ?? 'lowest-cost'
  const prioritySort = buildCandidateComparisonSort(priority)

  const candidates = acceptableModels.map((model) => {
    const evaluated = evaluateCandidateFullPipeline(parsed, model.modelId, config)
    const tier = getModelTier(model.modelId, parsed.taskType).tier
    const compat = checkModelCapabilityCompatibility(model, parsed)
    const caps = model.catalog?.capabilities
    const residencyMatch =
      !parsed.dataResidency ||
      parsed.dataResidency === 'any' ||
      Boolean(caps?.dataResidency.includes(parsed.dataResidency))

    return {
      modelId: model.modelId,
      displayName: model.displayName,
      creator: model.catalog?.creator ?? model.provider,
      hostingProvider: model.catalog?.hostingProvider ?? model.provider,
      lifecycleStatus: model.lifecycleStatus,
      tier,
      latencyClass: caps?.latencyClass ?? null,
      operationalComplexity: caps?.operationalComplexity ?? 'medium',
      contextWindowTokens: model.catalog?.contextWindowTokens ?? null,
      residencyMatch,
      paretoOptimal: false,
      capabilityUnknowns: compat.unknowns,
      pricingVerified: model.pricingVerified !== false,
      listCost: evaluated.listCost,
      costAfterCaching: evaluated.costAfterCaching,
      costAfterBatch: evaluated.costAfterBatch,
      costAfterRouting: evaluated.costAfterRouting,
      finalCost: evaluated.finalCost,
      tradeOff:
        tier === 'frontier'
          ? 'Highest quality margin, usually highest cost.'
          : tier === 'mid'
            ? 'Balanced quality and cost; may need an evaluation.'
            : 'Lowest cost; validate difficult or agentic requests.',
    }
  })

  const paretoIds = computeParetoFrontierIds(candidates)
  const annotated = candidates.map((candidate) => ({
    ...candidate,
    paretoOptimal: paretoIds.has(candidate.modelId),
  }))

  return annotated.sort((left, right) => {
    const priorityDiff = prioritySort(left, right)
    if (priorityDiff !== 0) {
      return priorityDiff
    }
    if (left.lifecycleStatus !== 'deprecated' && right.lifecycleStatus === 'deprecated') {
      return -1
    }
    if (right.lifecycleStatus !== 'deprecated' && left.lifecycleStatus === 'deprecated') {
      return 1
    }
    // Tie-break 1: prefer the current model.
    if (left.modelId === parsed.modelId && right.modelId !== parsed.modelId) {
      return -1
    }
    if (right.modelId === parsed.modelId && left.modelId !== parsed.modelId) {
      return 1
    }
    // Tie-break 2: prefer the higher quality tier.
    const tierDiff = TIER_RANK[right.tier] - TIER_RANK[left.tier]
    if (tierDiff !== 0) {
      return tierDiff
    }
    return left.modelId.localeCompare(right.modelId)
  })
}

export function downgradeLine(
  line: WorkloadLine,
  config: EngineConfig = DEFAULT_ENGINE_CONFIG,
): {
  recommendedModelId: string
  currentListCost: number
  costAfterDowngrade: number
  savings: number
  currentBelowRequirement: boolean
  warnings: EngineWarning[]
} {
  const parsed = workloadLineSchema.parse(line)
  const current = getModelPricing(parsed.modelId)
  const currentListCost = costForModel(parsed, current.modelId, config)
  const currentTier = getModelTier(current.modelId, parsed.taskType).tier
  const currentAcceptable = isTierAcceptable(
    currentTier,
    parsed.qualityRequirement,
    parsed.taskType,
  )
  const warnings: EngineWarning[] = []
  if (current.lifecycleStatus === 'deprecated') {
    warnings.push({
      code: 'current-model-deprecated',
      message:
        current.deprecationNote ??
        `${current.displayName} is deprecated; consider migrating to an active replacement.`,
    })
  }

  if (!currentAcceptable) {
    warnings.push({
      code: 'current-below-requirement',
      message: `${current.displayName} (${currentTier}) is below the ${parsed.qualityRequirement} requirement for ${parsed.taskType}; keeping current model with $0 downgrade savings to avoid recommending a pricier upgrade.`,
    })
    return {
      recommendedModelId: current.modelId,
      currentListCost,
      costAfterDowngrade: currentListCost,
      savings: 0,
      currentBelowRequirement: true,
      warnings,
    }
  }

  const ranked = rankAcceptableCandidates(parsed, config, true)

  const chosen = ranked[0]
  if (!chosen) {
    throw new Error(`No acceptable model tier for ${parsed.taskType}`)
  }

  const costAfterDowngrade = Math.min(currentListCost, chosen.listCost)
  const savings = currentListCost - costAfterDowngrade

  return {
    recommendedModelId: chosen.modelId,
    currentListCost,
    costAfterDowngrade,
    savings,
    currentBelowRequirement: false,
    warnings,
  }
}
