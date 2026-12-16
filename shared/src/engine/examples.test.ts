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

    expect(result.totals.currentMonthly).toBe(636)
    expect(result.totals.optimisedMonthly).toBe(22.08)
    expect(result.totals.annualSavings).toBe(7367.04)
    expect(result.totals.perLever.downgrade).toBe(608.4)
    expect(result.totals.perLever.caching).toBe(0)
    expect(result.totals.perLever.batch).toBe(0)
    expect(result.totals.perLever.routing).toBe(0)
    expect(result.totals.perLever.committedCapacity).toBe(5.52)
  })
})
