import { modelPricing } from '../pricing.js'
import { workloadLineSchema, type WorkloadLine } from '../workload.js'

export function getModelPricing(modelId: string) {
  const pricing = modelPricing.find((model) => model.modelId === modelId)
  if (!pricing) {
    throw new Error(`Unknown model: ${modelId}`)
  }
  return pricing
}

export function calculateCurrentCost(line: WorkloadLine): number {
  const parsedLine = workloadLineSchema.parse(line)
  const pricing = getModelPricing(parsedLine.modelId)
  const inputCost =
    parsedLine.requestsPerMonth *
    parsedLine.averageInputTokens *
    (pricing.standard.inputPerMillion / 1_000_000)
  const outputCost =
    parsedLine.requestsPerMonth *
    parsedLine.averageOutputTokens *
    (pricing.standard.outputPerMillion / 1_000_000)

  const cost = inputCost + outputCost
  return Number(cost.toFixed(10))
}
