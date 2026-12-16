import { modelPricing } from '../pricing.js'
import { workloadLineSchema, type WorkloadLine } from '../workload.js'

export function calculateBatchLever(
  line: WorkloadLine,
  modelId: string,
  costAfterCaching: number,
): { costAfterBatch: number; savings: number } {
  const parsed = workloadLineSchema.parse(line)
  if (parsed.batchableShare === 0) {
    return { costAfterBatch: costAfterCaching, savings: 0 }
  }

  const model = modelPricing.find((candidate) => candidate.modelId === modelId)
  if (!model || !model.batch) {
    return { costAfterBatch: costAfterCaching, savings: 0 }
  }

  const nonCachedCost = costAfterCaching * (1 - parsed.repeatedPrefixShare)
  const savings = Math.max(0, nonCachedCost * parsed.batchableShare * model.batch.discountFraction)
  const roundedSavings = Number(savings.toFixed(10))

  return {
    costAfterBatch: Math.max(0, Number((costAfterCaching - roundedSavings).toFixed(10))),
    savings: roundedSavings,
  }
}
