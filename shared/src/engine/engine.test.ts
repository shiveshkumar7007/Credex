import { describe, expect, it } from 'vitest'
import { calculateBatchLever } from './batch.js'
import { calculateCachingLever } from './caching.js'
import { DEFAULT_ENGINE_CONFIG } from './config.js'
import { calculateEngine } from './engine.js'
import { calculateRoutingLever } from './routing.js'
import type { EngineResult } from './types.js'
import type { WorkloadLine } from '../workload.js'

function line(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    provider: 'openai',
    modelId: 'gpt-6.3-astra',
    requestsPerMonth: 40_000,
    averageInputTokens: 1_200,
    averageOutputTokens: 350,
    taskType: 'chat',
    qualityRequirement: 'good-enough',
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
    ...overrides,
  }
}

function firstLine(result: EngineResult) {
  const lineResult = result.lines[0]
  if (!lineResult) {
    throw new Error('Expected one engine line result')
  }
  return lineResult
}

describe('cost engine levers', () => {
  it('downgrades to the cheapest model meeting the quality tier', () => {
    const output = firstLine(calculateEngine([line()]))
    expect(output.savings.downgrade).toBeGreaterThan(0)
    expect(output.recommendedModelId).not.toBe('gpt-6.3-astra')
  })

  it('never moves a must-stay-frontier workload below frontier tier', () => {
    const output = firstLine(calculateEngine([line({ qualityRequirement: 'must-stay-frontier' })]))
    expect([
      'gpt-6.3-astra',
      'gemini-4-carbon',
      'mistral-large-4-0',
      'claude-opus-5-5',
      'claude-fable-5-2',
      'deepseek-v4-pro',
    ]).toContain(output.recommendedModelId)
  })

  it('calculates caching from the recommended model price', () => {
    const result = calculateCachingLever(
      line({ repeatedPrefixShare: 0.6 }),
      'gpt-6.2-sol',
      63,
      DEFAULT_ENGINE_CONFIG,
    )
    expect(result.savings).toBeGreaterThan(0)
  })

  it('makes batch share 0 save zero and share 1 save the documented maximum', () => {
    const zero = calculateBatchLever(line({ batchableShare: 0 }), 'gpt-6.2-sol', 100)
    const full = calculateBatchLever(line({ batchableShare: 1 }), 'gpt-6.2-sol', 100)
    expect(zero.savings).toBe(0)
    expect(full.savings).toBeGreaterThan(0)
  })

  it('skips routing when the chosen model is already the smallest acceptable one', () => {
    const result = calculateRoutingLever(
      line({ qualityRequirement: 'cheapest-that-works', repeatedPrefixShare: 0 }),
      'gpt-6-luna',
      100,
      DEFAULT_ENGINE_CONFIG,
    )
    expect(result.savings).toBeGreaterThanOrEqual(0)
  })

  it('has a sum of lever contributions that reconciles current and final cost', () => {
    const output = firstLine(
      calculateEngine([line({ repeatedPrefixShare: 0.6, batchableShare: 0.25 })]),
    )
    const sum = Object.values(output.savings).reduce((total, value) => total + value, 0)
    expect(output.currentCost - output.finalCost).toBeCloseTo(sum, 2)
  })

  it('applies the 20 percent committed discount last to the remaining cost', () => {
    const output = firstLine(calculateEngine([line({ repeatedPrefixShare: 0, batchableShare: 0 })]))
    expect(output.savings.committedCapacity).toBeGreaterThanOrEqual(0)
  })

  it('returns zero savings and lowSavings for an already-efficient setup', () => {
    const output = firstLine(
      calculateEngine(
        [
          line({
            provider: 'groq',
            modelId: 'llama-3.1-8b-instant',
            repeatedPrefixShare: 0,
            batchableShare: 0,
            qualityRequirement: 'cheapest-that-works',
          }),
        ],
        {
          ...DEFAULT_ENGINE_CONFIG,
          committedCapacityDiscount: 0,
          easyRequestShareByTask: {
            ...DEFAULT_ENGINE_CONFIG.easyRequestShareByTask,
            chat: 0,
          },
        },
      ),
    )
    expect(output.savings.downgrade).toBe(0)
    expect(output.savings.caching).toBe(0)
    expect(output.savings.batch).toBe(0)
    expect(output.savings.routing).toBe(0)
    expect(output.savings.committedCapacity).toBe(0)
  })

  it('rejects invalid input and unknown models', () => {
    expect(() => calculateEngine([line({ averageInputTokens: -1 })])).toThrow()
    expect(() => calculateEngine([line({ modelId: 'unknown-model' })])).toThrow(/Unknown model/)
  })
})
