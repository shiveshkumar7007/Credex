import { DEFAULT_ENGINE_CONFIG, type EngineConfig } from './config.js'
import { getModelPricing, resolveActiveModelRates } from './current-cost.js'
import { workloadLineSchema, type WorkloadLine } from '../workload.js'

/**
 * Batch processing lever applied to the batchable share of requests (both input and output tokens).
 *
 * Stacking policy from official provider documentation:
 * - Anthropic Message Batches stack with prompt caching on a best-effort basis
 *   (https://platform.claude.com/docs/en/build-with-claude/prompt-caching).
 * - OpenAI Batch API (https://developers.openai.com/api/docs/guides/batch),
 *   Google Vertex/Gemini Batch (https://ai.google.dev/gemini-api/docs/pricing),
 *   Mistral Batch (https://docs.mistral.ai/getting-started/models),
 *   Groq Batch (https://console.groq.com/docs/batch), and DeepSeek do NOT stack
 *   prompt caching with batch discounts; on overlapping repeated-prefix tokens,
 *   we take the cheaper of caching vs batch.
 */
export function calculateBatchLever(
  line: WorkloadLine,
  modelId: string,
  costAfterCaching: number,
  config: EngineConfig = DEFAULT_ENGINE_CONFIG,
): { costAfterBatch: number; savings: number } {
  const parsed = workloadLineSchema.parse(line)
  if (parsed.batchableShare === 0 || parsed.requestsPerMonth === 0) {
    return { costAfterBatch: costAfterCaching, savings: 0 }
  }

  const model = getModelPricing(modelId)
  const rates = resolveActiveModelRates(
    model,
    parsed.averageInputTokens,
    config,
    parsed.dataResidency,
  )
  if (!rates.batch) {
    return { costAfterBatch: costAfterCaching, savings: 0 }
  }

  const effectiveHitRate = parsed.cacheHitRateOverride ?? config.cacheHitRate

  const batchRequests = parsed.requestsPerMonth * parsed.batchableShare
  const nonRepeatedInputTokens =
    batchRequests * parsed.averageInputTokens * (1 - parsed.repeatedPrefixShare)
  const repeatedInputTokens = batchRequests * parsed.averageInputTokens * parsed.repeatedPrefixShare
  const batchOutputTokens = batchRequests * parsed.averageOutputTokens

  const nonRepeatedInputSavings =
    nonRepeatedInputTokens *
    (Math.max(0, rates.standard.inputPerMillion - rates.batch.inputPerMillion) / 1_000_000)
  const outputSavings =
    batchOutputTokens *
    (Math.max(0, rates.standard.outputPerMillion - rates.batch.outputPerMillion) / 1_000_000)

  let overlapSavings = 0
  if (repeatedInputTokens > 0) {
    const standardPerMillion = rates.standard.inputPerMillion
    let effectiveRepeatedPerMillion = standardPerMillion

    const cache = rates.promptCache
    if (cache && cache.readPerMillion !== null) {
      const missRate = cache.writePerMillion ?? standardPerMillion
      const candidateRepeatedPerMillion =
        effectiveHitRate * cache.readPerMillion + (1 - effectiveHitRate) * missRate
      const totalRepeatedTokens =
        parsed.requestsPerMonth * parsed.averageInputTokens * parsed.repeatedPrefixShare
      const normalTotalRepeatedCost = totalRepeatedTokens * (standardPerMillion / 1_000_000)
      const tokenCachedTotalCost = totalRepeatedTokens * (candidateRepeatedPerMillion / 1_000_000)
      const storageRate = cache.cacheStoragePerMillionPerHour ?? 0
      const storageCost =
        storageRate > 0
          ? ((parsed.averageInputTokens * parsed.repeatedPrefixShare) / 1_000_000) *
            storageRate *
            config.cacheStorageHoursPerMonth
          : 0

      // Only treat repeated-prefix tokens as already discounted by caching when
      // caching was actually net-positive after including explicit hourly storage.
      if (tokenCachedTotalCost + storageCost < normalTotalRepeatedCost) {
        effectiveRepeatedPerMillion = candidateRepeatedPerMillion
      }
    }

    const currentOverlapCost = repeatedInputTokens * (effectiveRepeatedPerMillion / 1_000_000)
    if (model.stacksBatchWithCaching) {
      overlapSavings = currentOverlapCost * rates.batch.discountFraction
    } else {
      const batchOverlapCost = repeatedInputTokens * (rates.batch.inputPerMillion / 1_000_000)
      overlapSavings = Math.max(0, currentOverlapCost - batchOverlapCost)
    }
  }

  const rawSavings = Math.max(0, nonRepeatedInputSavings + outputSavings + overlapSavings)
  const costAfterBatch = Math.max(0, costAfterCaching - rawSavings)

  return {
    costAfterBatch,
    savings: costAfterCaching - costAfterBatch,
  }
}
