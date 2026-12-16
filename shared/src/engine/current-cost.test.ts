import { describe, expect, it } from 'vitest'
import { calculateCurrentCost, getModelPricing } from './current-cost.js'

const supportBotLine = {
  provider: 'mistral' as const,
  modelId: 'mistral-large-4-0',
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
}

describe('calculateCurrentCost', () => {
  it('matches the hand-calculated Mistral Large 4 monthly cost', () => {
    // 40,000 * 1,200 * ($0.70 / 1M) = $33.60 input.
    // 40,000 * 350 * ($2.10 / 1M) = $29.40 output.
    // $33.60 + $29.40 = $63.00 monthly.
    expect(calculateCurrentCost(supportBotLine)).toBe(63)
  })

  it('returns zero for a zero-request workload', () => {
    expect(calculateCurrentCost({ ...supportBotLine, requestsPerMonth: 0 })).toBe(0)
  })

  it('rejects an unknown model with a clear error', () => {
    expect(() => getModelPricing('model-does-not-exist')).toThrow(
      'Unknown model: model-does-not-exist',
    )
  })

  it('rejects invalid token values and shares through the shared schema', () => {
    expect(() => calculateCurrentCost({ ...supportBotLine, averageInputTokens: -1 })).toThrow()
    expect(() => calculateCurrentCost({ ...supportBotLine, repeatedPrefixShare: 1.01 })).toThrow()
  })
})
