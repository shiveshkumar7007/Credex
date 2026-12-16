import { modelPricing } from '../pricing.js'
import { getModelTier } from '../tiers.js'
import { workloadLineSchema, type WorkloadLine } from '../workload.js'

export function costForModel(line: WorkloadLine, modelId: string): number {
  const parsed = workloadLineSchema.parse(line)
  const model = modelPricing.find((candidate) => candidate.modelId === modelId)
  if (!model) {
    throw new Error(`Unknown model: ${modelId}`)
  }

  const inputCost =
    parsed.requestsPerMonth *
    parsed.averageInputTokens *
    (model.standard.inputPerMillion / 1_000_000)
  const outputCost =
    parsed.requestsPerMonth *
    parsed.averageOutputTokens *
    (model.standard.outputPerMillion / 1_000_000)
  return Number((inputCost + outputCost).toFixed(10))
}

export function downgradeLine(line: WorkloadLine): {
  recommendedModelId: string
  costAfterDowngrade: number
  savings: number
} {
  const parsed = workloadLineSchema.parse(line)
  const current = modelPricing.find((model) => model.modelId === parsed.modelId)
  if (!current) {
    throw new Error(`Unknown model: ${parsed.modelId}`)
  }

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

  if (candidates.length === 0) {
    throw new Error(`No acceptable model tier for ${parsed.taskType}`)
  }

  const currentCost = costForModel(parsed, parsed.modelId)
  const cheapest = candidates
    .map((model) => ({ modelId: model.modelId, cost: costForModel(parsed, model.modelId) }))
    .sort((left, right) => left.cost - right.cost)[0]

  if (!cheapest) {
    throw new Error(`No candidate model for ${parsed.taskType}`)
  }

  const costAfterDowngrade = Math.max(0, cheapest.cost)
  const savings = Math.max(0, currentCost - costAfterDowngrade)

  return { recommendedModelId: cheapest.modelId, costAfterDowngrade, savings }
}
