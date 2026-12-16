import { describe, expect, it } from 'vitest'
import { calculateCachingLever } from './caching.js'
import { DEFAULT_ENGINE_CONFIG } from './config.js'
import type { WorkloadLine } from '../workload.js'

function makeLine(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    provider: 'openai',
    modelId: 'gpt-6.2-sol',
    requestsPerMonth: 1_000,
    averageInputTokens: 1_000,
    averageOutputTokens: 500,
    taskType: 'chat',
    qualityRequirement: 'good-enough',
    repeatedPrefixShare: 0.5,
    batchableShare: 0,
    inferred: {
      provider: false,
      modelId: false,
      requestsPerMonth: false,
      averageInputTokens: false,
      averageOutputTokens: false,
      taskType: false,
      qualityRequirement: false,
      repeatedPrefixShare: false,
      batchableShare: false,
    },
    ...overrides,
  }
}

describe('calculateCachingLever', () => {
  it('charges cache misses the write price instead of standard input price (hand-calculated)', () => {
    // Model: gpt-6.2-sol ($2.00/M input, $10.00/M output, $2.50/M 30m cache write, $0.10/M cache read)
    // Workload: 1,000 requests * 1,000 input tokens = 1.0M input tokens; repeatedPrefixShare = 0.5 -> 0.5M cached tokens.
    // Standard cost for those 0.5M tokens = 0.5 * $2.00 = $1.00.
    // Base total cost = 1.0 * $2.00 + 0.5 * $10.00 = $7.00.
    // With 80% cacheHitRate:
    //   hits = 0.5M * 0.8 = 0.4M tokens -> 0.4 * $0.10 = $0.04
    //   misses = 0.5M * 0.2 = 0.1M tokens -> paid at $2.50/M write INSTEAD of $2.00/M input = 0.1 * $2.50 = $0.25
    //   new repeated input cost = $0.04 + $0.25 = $0.29
    //   caching savings = $1.00 - $0.29 = $0.71 (cost after caching = $6.29)
    const result = calculateCachingLever(makeLine(), 'gpt-6.2-sol', 7, DEFAULT_ENGINE_CONFIG)

    expect(result.savings).toBeCloseTo(0.71, 10)
    expect(result.costAfterCaching).toBeCloseTo(6.29, 10)
  })

  it('never returns negative savings when cache hit rate is too low to beat standard input', () => {
    // At 0% cacheHitRate, misses pay $2.50/M write vs $2.00/M standard -> caching would cost more, so skip (0 savings).
    const result = calculateCachingLever(makeLine(), 'gpt-6.2-sol', 7, {
      ...DEFAULT_ENGINE_CONFIG,
      cacheHitRate: 0,
    })

    expect(result.savings).toBe(0)
    expect(result.costAfterCaching).toBe(7)
  })
})
