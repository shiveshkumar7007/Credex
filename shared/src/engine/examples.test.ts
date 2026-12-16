import { describe, expect, it } from 'vitest'
import { calculateEngine } from './engine.js'

const supportBotWorkload = [
  {
    provider: 'openai' as const,
    modelId: 'gpt-6.2-sol',
    requestsPerMonth: 40_000,
    averageInputTokens: 1_200,
    averageOutputTokens: 350,
    taskType: 'chat' as const,
    qualityRequirement: 'good-enough' as const,
    repeatedPrefixShare: 0.6,
    batchableShare: 0.25,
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
  },
  {
    provider: 'openai' as const,
    modelId: 'gpt-6.2-sol',
    requestsPerMonth: 200_000,
    averageInputTokens: 500,
    averageOutputTokens: 100,
    taskType: 'classification-extraction' as const,
    qualityRequirement: 'cheapest-that-works' as const,
    repeatedPrefixShare: 0.1,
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
  },
]

describe('worked support-bot example', () => {
  it('matches the fixture totals for the support bot and nightly tagging job', () => {
    const result = calculateEngine(supportBotWorkload)

    // Line 1 (support bot): current $236.00 -> llama-4-scout ($10.04) -> batch 50% on 0.25 ($1.255 -> $8.785) -> route 20% to llama-3.1-8b-instant ($3.08 post-batch; saves $1.141 -> $7.644) -> committed 20% ($1.5288 -> $6.1152)
    // Line 2 (nightly tagging): current $400.00 -> llama-3.1-8b-instant ($6.60) -> batch 50% on 1.0 ($3.30 -> $3.30) -> routing skipped -> committed 20% ($0.66 -> $2.64)
    // Totals: current $636.00, optimised $8.76, savings $627.24, reconciled per-lever cents: downgrade $619.36 + caching $0 + batch $4.55 + routing $1.14 + committed $2.19 = $627.24.
    expect(result.totals.currentMonthly).toBe(636)
    expect(result.totals.optimisedMonthly).toBe(8.76)
    expect(result.totals.monthlySavings).toBe(627.24)
    expect(result.totals.annualSavings).toBe(7526.88)
    expect(result.totals.perLever.downgrade).toBe(619.36)
    expect(result.totals.perLever.caching).toBe(0)
    expect(result.totals.perLever.batch).toBe(4.55)
    expect(result.totals.perLever.routing).toBe(1.14)
    expect(result.totals.perLever.committedCapacity).toBe(2.19)
  })
})
