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

  it('subtracts explicit cache storage cost over assumed monthly hours (hand-calculated)', () => {
    // Model: gemini-2.5-flash-lite ($0.10/M in, $0.01/M read, no write surcharge, $1.00/M/hr storage).
    // Workload: 1,000,000 reqs * 1,000 in * 0 out, repeatedPrefixShare = 0.5 -> list cost = $100.00.
    // Token savings: 500M repeated tokens -> 400M hits ($4.00) + 100M misses ($10.00) = $14.00 vs $50.00 = $36.00.
    // Explicit storage for 1 stored prefix of 500 tokens (0.0005M) over 720 hours:
    //   0.0005 * $1.00 * 720 = $0.36.
    // Net savings = $36.00 - $0.36 = $35.64 -> cost after caching = $64.36.
    const result = calculateCachingLever(
      makeLine({
        provider: 'google',
        modelId: 'gemini-2.5-flash-lite',
        requestsPerMonth: 1_000_000,
        averageInputTokens: 1_000,
        averageOutputTokens: 0,
        repeatedPrefixShare: 0.5,
      }),
      'gemini-2.5-flash-lite',
      100,
      DEFAULT_ENGINE_CONFIG,
    )

    expect(result.savings).toBeCloseTo(35.64, 10)
    expect(result.costAfterCaching).toBeCloseTo(64.36, 10)
  })

  it('skips explicit caching (0 savings) when storage cost exceeds token read savings', () => {
    // 100 reqs * 100,000 in * 0.5 prefix = 5M repeated tokens ($1.00 list total).
    // Gross read savings = 5M * 0.8 * ($0.10 - $0.01)/1M = $0.36.
    // Storage for 50,000 prefix tokens (0.05M) over 720h = 0.05 * $1.00 * 720 = $36.00 > $0.36 -> skip (0 savings).
    const result = calculateCachingLever(
      makeLine({
        provider: 'google',
        modelId: 'gemini-2.5-flash-lite',
        requestsPerMonth: 100,
        averageInputTokens: 100_000,
        averageOutputTokens: 0,
        repeatedPrefixShare: 0.5,
      }),
      'gemini-2.5-flash-lite',
      1,
      DEFAULT_ENGINE_CONFIG,
    )

    expect(result.savings).toBe(0)
    expect(result.costAfterCaching).toBe(1)
  })
})
