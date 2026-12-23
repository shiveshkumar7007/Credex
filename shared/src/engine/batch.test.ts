import { describe, expect, it } from 'vitest'
import { calculateBatchLever } from './batch.js'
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
    repeatedPrefixShare: 0.6,
    batchableShare: 1,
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

describe('calculateBatchLever', () => {
  it('saves 0 when batchableShare is 0', () => {
    const result = calculateBatchLever(
      makeLine({ batchableShare: 0 }),
      'gpt-6.2-sol',
      6.148,
      DEFAULT_ENGINE_CONFIG,
    )
    expect(result.savings).toBe(0)
    expect(result.costAfterBatch).toBe(6.148)
  })

  it('applies batch prices to all batchable output and non-cached input tokens without stacking on OpenAI', () => {
    // gpt-6.2-sol: $2/M in, $10/M out, batch $1/M in, $5/M out, non-stacking.
    // 1,000 req * 1,000 in = 1.0M ($2.00) + 1,000 req * 500 out = 0.5M ($5.00) -> base $7.00.
    // repeatedPrefixShare = 0.6 -> 0.6M cached (0.48M read @ $0.10 + 0.12M write @ $2.50 = $0.348 vs $1.20 std -> cache saves $0.852).
    // costAfterCaching = $6.148.
    // batchableShare = 1:
    //   output savings: 0.5M * ($10 - $5) = $2.50
    //   non-repeated input savings: 0.4M * ($2 - $1) = $0.40
    //   repeated input: cache ($0.348 = $0.58/M) beats batch ($0.60 = $1.00/M), non-stacking -> $0 extra.
    //   total batch savings = $2.90; costAfterBatch = $3.248.
    const line = makeLine()
    const cached = calculateCachingLever(line, 'gpt-6.2-sol', 7, DEFAULT_ENGINE_CONFIG)
    const batched = calculateBatchLever(
      line,
      'gpt-6.2-sol',
      cached.costAfterCaching,
      DEFAULT_ENGINE_CONFIG,
    )

    expect(batched.savings).toBeCloseTo(2.9, 10)
    expect(batched.costAfterBatch).toBeCloseTo(3.248, 10)
  })

  it('stacks batch discount with caching on Anthropic where official docs permit stacking', () => {
    // claude-sonnet-5-5: identical base & cache rates to gpt-6.2-sol, but stacksBatchWithCaching = true.
    // costAfterCaching = $6.148; 50% batch discount stacks across all tokens -> saves $3.074, final $3.074.
    const line = makeLine({ provider: 'anthropic', modelId: 'claude-sonnet-5-5' })
    const cached = calculateCachingLever(line, 'claude-sonnet-5-5', 7, DEFAULT_ENGINE_CONFIG)
    const batched = calculateBatchLever(
      line,
      'claude-sonnet-5-5',
      cached.costAfterCaching,
      DEFAULT_ENGINE_CONFIG,
    )

    expect(batched.savings).toBeCloseTo(3.074, 10)
    expect(batched.costAfterBatch).toBeCloseTo(3.074, 10)
  })

  it('applies batch rate to repeated-prefix tokens on non-stacking providers when caching did not beat standard input', () => {
    const line = makeLine()
    const zeroHitConfig = { ...DEFAULT_ENGINE_CONFIG, cacheHitRate: 0 }
    const cached = calculateCachingLever(line, 'gpt-6.2-sol', 7, zeroHitConfig)
    const batched = calculateBatchLever(line, 'gpt-6.2-sol', cached.costAfterCaching, zeroHitConfig)

    // Caching was skipped (0 savings), so batch applies 50% off the full $7.00 -> $3.50 saved.
    expect(cached.savings).toBe(0)
    expect(batched.savings).toBeCloseTo(3.5, 10)
    expect(batched.costAfterBatch).toBeCloseTo(3.5, 10)
  })

  it('applies full batch discount when explicit cache storage makes caching net-negative', () => {
    // gemini-2.5-flash-lite at 100 reqs * 1000 in ($0.10/1M) = $0.01 list cost.
    // Explicit storage ($1/1M/hr * 720h * 0.0008M = $0.576) overwhelms token savings -> cache clamped to $0.
    // Batch (50% off full $0.01) must still save $0.005 cleanly.
    const line = makeLine({
      provider: 'google',
      modelId: 'gemini-2.5-flash-lite',
      requestsPerMonth: 100,
      averageInputTokens: 1_000,
      averageOutputTokens: 0,
      repeatedPrefixShare: 0.8,
      batchableShare: 1,
    })
    const cached = calculateCachingLever(line, 'gemini-2.5-flash-lite', 0.01, DEFAULT_ENGINE_CONFIG)
    const batched = calculateBatchLever(
      line,
      'gemini-2.5-flash-lite',
      cached.costAfterCaching,
      DEFAULT_ENGINE_CONFIG,
    )

    expect(cached.savings).toBe(0)
    expect(batched.savings).toBeCloseTo(0.005, 10)
    expect(batched.costAfterBatch).toBeCloseTo(0.005, 10)
  })
})
