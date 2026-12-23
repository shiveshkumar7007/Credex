import type { EngineConfig } from './config.js'
import { getModelPricing, resolveActiveModelRates } from './current-cost.js'
import { workloadLineSchema, type WorkloadLine } from '../workload.js'

/**
 * Prompt caching lever (input side only).
 *
 * Assumes an explicit documented cache hit rate (default 0.80) on the
 * repeated-prefix share of input tokens, subject to the provider's TTL
 * caveat (for example 5m Anthropic writes or 30m OpenAI writes) so prefixes
 * must remain warm within that window. Cache misses pay the cache write
 * price INSTEAD of the standard input price where a write price exists.
 */
export function calculateCachingLever(
  line: WorkloadLine,
  modelId: string,
  costBeforeCaching: number,
  config: EngineConfig,
): { costAfterCaching: number; savings: number } {
  const parsed = workloadLineSchema.parse(line)
  if (
    parsed.repeatedPrefixShare === 0 ||
    parsed.requestsPerMonth === 0 ||
    parsed.averageInputTokens === 0
  ) {
    return { costAfterCaching: costBeforeCaching, savings: 0 }
  }

  const model = getModelPricing(modelId)
  const rates = resolveActiveModelRates(
    model,
    parsed.averageInputTokens,
    config,
    parsed.dataResidency,
  )
  const cache = rates.promptCache
  if (!cache || cache.readPerMillion === null) {
    return { costAfterCaching: costBeforeCaching, savings: 0 }
  }

  const effectiveHitRate = parsed.cacheHitRateOverride ?? config.cacheHitRate
  const cachedTokens =
    parsed.requestsPerMonth * parsed.averageInputTokens * parsed.repeatedPrefixShare
  const cacheHitTokens = cachedTokens * effectiveHitRate
  const cacheMissTokens = cachedTokens - cacheHitTokens

  const normalRepeatedInputCost = cachedTokens * (rates.standard.inputPerMillion / 1_000_000)
  const cacheHitCost = cacheHitTokens * (cache.readPerMillion / 1_000_000)
  // Cache misses pay the write rate INSTEAD of standard input where a write rate exists.
  const missRatePerMillion = cache.writePerMillion ?? rates.standard.inputPerMillion
  const cacheMissCost = cacheMissTokens * (missRatePerMillion / 1_000_000)
  const storageRatePerMillionPerHour = cache.cacheStoragePerMillionPerHour ?? 0
  const storedPrefixTokens = parsed.averageInputTokens * parsed.repeatedPrefixShare
  const explicitStorageCost =
    parsed.requestsPerMonth > 0 && storageRatePerMillionPerHour > 0
      ? (storedPrefixTokens / 1_000_000) *
        storageRatePerMillionPerHour *
        config.cacheStorageHoursPerMonth
      : 0

  const newRepeatedInputCost = cacheHitCost + cacheMissCost + explicitStorageCost
  const savings = Math.max(0, normalRepeatedInputCost - newRepeatedInputCost)
  const costAfterCaching = Math.max(0, costBeforeCaching - savings)

  return {
    costAfterCaching,
    savings: costBeforeCaching - costAfterCaching,
  }
}
