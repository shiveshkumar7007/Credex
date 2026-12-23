import { calculateBatchLever } from './batch.js'
import { calculateCachingLever } from './caching.js'
import type { EngineConfig } from './config.js'
import {
  getModelPricing,
  isModelEligibleForRecommendation,
  resolveActiveModelRates,
} from './current-cost.js'
import { modelPricing } from '../pricing.js'
import { checkModelCapabilityCompatibility } from '../suitability.js'
import { getModelTier } from '../tiers.js'
import { workloadLineSchema, type WorkloadLine } from '../workload.js'

function evaluateCandidatePostBatchCost(
  line: WorkloadLine,
  modelId: string,
  config: EngineConfig,
): number {
  const pricing = getModelPricing(modelId)
  const rates = resolveActiveModelRates(
    pricing,
    line.averageInputTokens,
    config,
    line.dataResidency,
  )
  const listCost =
    line.requestsPerMonth * line.averageInputTokens * (rates.standard.inputPerMillion / 1_000_000) +
    line.requestsPerMonth * line.averageOutputTokens * (rates.standard.outputPerMillion / 1_000_000)
  const cached = calculateCachingLever(line, modelId, listCost, config)
  const batched = calculateBatchLever(line, modelId, cached.costAfterCaching, config)
  return batched.costAfterBatch
}

/**
 * Routing lever: routes a conservative task-specific easy share of requests to
 * the cheapest model whose tier for that task is `small`.
 *
 * Skips routing for `must-stay-frontier` workloads, for task types configured with
 * 0 easy share (including `code-generation` and `agentic` by default), and when
 * the chosen model is already as cheap as or cheaper than the small target.
 */
export function calculateRoutingLever(
  line: WorkloadLine,
  chosenModelId: string,
  costAfterBatch: number,
  config: EngineConfig,
): { costAfterRouting: number; savings: number } {
  const parsed = workloadLineSchema.parse(line)
  if (parsed.requestsPerMonth === 0 || parsed.qualityRequirement === 'must-stay-frontier') {
    return { costAfterRouting: costAfterBatch, savings: 0 }
  }

  const easyShare = config.easyRequestShareByTask[parsed.taskType]
  if (easyShare <= 0) {
    return { costAfterRouting: costAfterBatch, savings: 0 }
  }

  const smallTargets = modelPricing
    .filter((model) => {
      if (
        config.restrictToProviders.length > 0 &&
        !config.restrictToProviders.includes(model.provider)
      ) {
        return false
      }
      if (!isModelEligibleForRecommendation(model, config)) {
        return false
      }
      if (!checkModelCapabilityCompatibility(model, parsed).compatible) {
        return false
      }
      return getModelTier(model.modelId, parsed.taskType).tier === 'small'
    })
    .map((model) => ({
      modelId: model.modelId,
      costAfterBatch: evaluateCandidatePostBatchCost(parsed, model.modelId, config),
    }))
    .sort((left, right) => left.costAfterBatch - right.costAfterBatch)

  const cheapestSmall = smallTargets[0]
  if (!cheapestSmall || cheapestSmall.modelId === chosenModelId) {
    return { costAfterRouting: costAfterBatch, savings: 0 }
  }

  if (cheapestSmall.costAfterBatch >= costAfterBatch) {
    return { costAfterRouting: costAfterBatch, savings: 0 }
  }

  const costAfterRouting = Math.max(
    0,
    (1 - easyShare) * costAfterBatch + easyShare * cheapestSmall.costAfterBatch,
  )

  return {
    costAfterRouting,
    savings: costAfterBatch - costAfterRouting,
  }
}
