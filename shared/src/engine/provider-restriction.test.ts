import { describe, expect, it } from 'vitest'
import { DEFAULT_ENGINE_CONFIG } from './config.js'
import { calculateEngine } from './engine.js'
import { getModelPricing } from './current-cost.js'
import type { WorkloadLine } from '../workload.js'

function makeLine(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    provider: 'openai',
    modelId: 'gpt-6.3-astra',
    requestsPerMonth: 40_000,
    averageInputTokens: 1_200,
    averageOutputTokens: 350,
    taskType: 'chat',
    qualityRequirement: 'good-enough',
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
    ...overrides,
  }
}

describe('EngineConfig.restrictToProviders', () => {
  it('never recommends another provider when restricted to openai and yields >= unrestricted cost', () => {
    const line = makeLine()
    const unrestricted = calculateEngine([line], DEFAULT_ENGINE_CONFIG)
    const restricted = calculateEngine([line], {
      ...DEFAULT_ENGINE_CONFIG,
      restrictToProviders: ['openai'],
    })

    const recPricing = getModelPricing(restricted.lines[0]!.recommendedModelId)
    expect(recPricing.provider).toBe('openai')
    for (const option of restricted.lines[0]!.topOptions) {
      expect(getModelPricing(option.modelId).provider).toBe('openai')
    }
    expect(restricted.totals.optimisedMonthly).toBeGreaterThanOrEqual(
      unrestricted.totals.optimisedMonthly,
    )
    // With openai-only restriction on good-enough chat, gpt-6.2-sol is recommended ($106.48 list+cache+batch),
    // and routing targets gpt-6-luna (openai's small model) rather than groq's llama-3.1-8b-instant.
    expect(restricted.lines[0]!.recommendedModelId).toBe('gpt-6.2-sol')
  })

  it('still allows the current model when the current provider is not in restrictToProviders', () => {
    const line = makeLine({
      provider: 'groq',
      modelId: 'llama-3.1-8b-instant',
      qualityRequirement: 'cheapest-that-works',
      repeatedPrefixShare: 0,
      batchableShare: 0,
    })
    const restricted = calculateEngine([line], {
      ...DEFAULT_ENGINE_CONFIG,
      restrictToProviders: ['openai'],
    })

    // Current groq model ($3.52) is cheaper than openai's gpt-6-luna ($11.80) and remains allowed.
    expect(restricted.lines[0]!.recommendedModelId).toBe('llama-3.1-8b-instant')
    expect(restricted.lines[0]!.topOptions[0]!.modelId).toBe('llama-3.1-8b-instant')
  })
})
