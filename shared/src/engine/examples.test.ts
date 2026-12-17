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

    // Line 1 (support bot): current $236.00 -> mistral-small-4-0-26-03 ($15.60) -> batch 50% on 0.25 ($1.95 -> $13.65) -> route 20% to ministral-3b-2512 ($5.425 post-batch; saves $1.645 -> $12.005) -> committed 20% ($2.401 -> $9.604 -> $9.60)
    // Line 2 (nightly tagging): current $400.00 -> ministral-3b-2512 ($12.00) -> batch 50% on 1.0 ($6.00 -> $6.00) -> routing skipped -> committed 20% ($1.20 -> $4.80)
    // Totals: current $636.00, optimised $14.40, savings $621.60, reconciled per-lever cents: downgrade $608.40 + caching $0 + batch $7.95 + routing $1.65 + committed $3.60 = $621.60.
    expect(result.totals.currentMonthly).toBe(636)
    expect(result.totals.optimisedMonthly).toBe(14.4)
    expect(result.totals.monthlySavings).toBe(621.6)
    expect(result.totals.annualSavings).toBe(7459.2)
    expect(result.totals.perLever.downgrade).toBe(608.4)
    expect(result.totals.perLever.caching).toBe(0)
    expect(result.totals.perLever.batch).toBe(7.95)
    expect(result.totals.perLever.routing).toBe(1.65)
    expect(result.totals.perLever.committedCapacity).toBe(3.6)
  })
})
