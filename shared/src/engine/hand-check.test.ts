import { describe, expect, it } from 'vitest'
import { calculateEngine } from './engine.js'

const supportBotLine = {
  provider: 'openai' as const,
  modelId: 'gpt-6.2-sol',
  requestsPerMonth: 40_000,
  averageInputTokens: 1_200,
  averageOutputTokens: 350,
  taskType: 'chat' as const,
  qualityRequirement: 'good-enough' as const,
  repeatedPrefixShare: 0,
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
}

describe('independent engine hand-check', () => {
  it('matches plain-arithmetic support-bot values', () => {
    const result = calculateEngine([supportBotLine])
    const output = result.lines[0]
    if (!output) {
      throw new Error('Expected one engine line')
    }

    const plainCurrent = 40_000 * 1_200 * (2 / 1_000_000) + 40_000 * 350 * (10 / 1_000_000)

    const plainRecommendedCost =
      40_000 * 1_200 * (0.11 / 1_000_000) + 40_000 * 350 * (0.34 / 1_000_000)
    const plainSmallCost = 40_000 * 1_200 * (0.05 / 1_000_000) + 40_000 * 350 * (0.08 / 1_000_000)
    const plainAfterRouting = plainRecommendedCost - 0.2 * (plainRecommendedCost - plainSmallCost)

    const plainFinal = plainAfterRouting - plainAfterRouting * 0.2

    expect(output.currentCost).toBeCloseTo(Number(plainCurrent.toFixed(2)), 2)
    expect(output.finalCost).toBeCloseTo(Number(plainFinal.toFixed(2)), 2)
  })
})
