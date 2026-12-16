import type { EngineConfig } from './config.js'
import { modelPricing } from '../pricing.js'
import { workloadLineSchema, type WorkloadLine } from '../workload.js'

export function calculateCachingLever(
  line: WorkloadLine,
  modelId: string,
  costAfterDowngrade: number,
  config: EngineConfig,
): { costAfterCaching: number; savings: number } {
  const parsed = workloadLineSchema.parse(line)
  const model = modelPricing.find((candidate) => candidate.modelId === modelId)
  if (!model) {
    throw new Error(`Unknown model: ${modelId}`)
  }
  const cache = model.promptCache
  if (!cache || cache.readPerMillion === null) {
    return { costAfterCaching: costAfterDowngrade, savings: 0 }
  }

  const repeatedTokens =
    parsed.requestsPerMonth * parsed.averageInputTokens * parsed.repeatedPrefixShare
  const cacheHitTokens = repeatedTokens * config.cacheHitRate
  const cacheMissTokens = repeatedTokens - cacheHitTokens

  const normalRepeatedInputCost = repeatedTokens * (model.standard.inputPerMillion / 1_000_000)
  const cacheHitCost = cacheHitTokens * (cache.readPerMillion / 1_000_000)
  const cacheMissCost = cacheMissTokens * (model.standard.inputPerMillion / 1_000_000)
  const cacheWriteCost =
    cache.writePerMillion === null ? 0 : cacheMissTokens * (cache.writePerMillion / 1_000_000)

  const savings = Math.max(
    0,
    normalRepeatedInputCost - cacheHitCost - cacheMissCost - cacheWriteCost,
  )
  const roundedSavings = Number(savings.toFixed(10))

  return {
    costAfterCaching: Math.max(0, Number((costAfterDowngrade - roundedSavings).toFixed(10))),
    savings: roundedSavings,
  }
}
