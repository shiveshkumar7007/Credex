import type { EngineConfig } from './config.js'
import { modelPricing } from '../pricing.js'
import { getModelTier } from '../tiers.js'
import { workloadLineSchema, type WorkloadLine } from '../workload.js'
import { costForModel } from './downgrade.js'

export function calculateRoutingLever(
  line: WorkloadLine,
  modelId: string,
  costAfterBatch: number,
  config: EngineConfig,
): { costAfterRouting: number; savings: number } {
  const parsed = workloadLineSchema.parse(line)

  const candidates = modelPricing.filter((model) => {
    const tier = getModelTier(model.modelId, parsed.taskType).tier

    if (parsed.qualityRequirement === 'must-stay-frontier') {
      return tier === 'frontier'
    }
    if (parsed.qualityRequirement === 'good-enough') {
      return tier === 'frontier' || tier === 'mid'
    }

    if (parsed.taskType === 'code-generation' || parsed.taskType === 'agentic') {
      return tier === 'frontier' || tier === 'mid'
    }
    return true
  })

  const smallest = candidates
    .map((model) => ({ modelId: model.modelId, cost: costForModel(parsed, model.modelId) }))
    .sort((left, right) => left.cost - right.cost)[0]

  if (!smallest || smallest.modelId === modelId) {
    return { costAfterRouting: costAfterBatch, savings: 0 }
  }

  const stepModel = modelPricing.find((model) => model.modelId === modelId)
  if (!stepModel) {
    throw new Error(`Unknown model: ${modelId}`)
  }

  const stepCost = costForModel(parsed, modelId)
  const easyShare = config.easyRequestShareByTask[parsed.taskType]
  if (stepCost <= 0 || easyShare <= 0) {
    return { costAfterRouting: costAfterBatch, savings: 0 }
  }

  const easyRequestCost = costAfterBatch * easyShare
  const stepToSmallRatio = smallest.cost / stepCost
  const savings = Math.max(0, easyRequestCost * (1 - stepToSmallRatio))
  const roundedSavings = Number(savings.toFixed(10))

  return {
    costAfterRouting: Math.max(0, Number((costAfterBatch - roundedSavings).toFixed(10))),
    savings: roundedSavings,
  }
}
