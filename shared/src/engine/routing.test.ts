import { describe, expect, it } from 'vitest'
import { DEFAULT_ENGINE_CONFIG } from './config.js'
import { calculateRoutingLever } from './routing.js'
import type { WorkloadLine } from '../workload.js'

function makeLine(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    provider: 'groq',
    modelId: 'meta-llama/llama-4-scout-17b-16e-instruct',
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

describe('calculateRoutingLever', () => {
  it('routes the configured easy share of a mid-tier good-enough chat line to the cheapest small model', () => {
    // Chosen model: llama-4-scout ($10.04 at 40k * 1200 in / 350 out).
    // Cheapest active small model for chat: ministral-3b-2512 ($0.10/M in, $0.10/M out = $4.80 + $1.40 = $6.20).
    // Default easyShare for chat = 0.2 -> saves 0.2 * ($10.04 - $6.20) = $0.768; new cost = $9.272.
    const result = calculateRoutingLever(
      makeLine(),
      'meta-llama/llama-4-scout-17b-16e-instruct',
      10.04,
      DEFAULT_ENGINE_CONFIG,
    )

    expect(result.savings).toBeCloseTo(0.768, 10)
    expect(result.costAfterRouting).toBeCloseTo(9.272, 10)
  })

  it('skips routing for must-stay-frontier lines', () => {
    const result = calculateRoutingLever(
      makeLine({
        provider: 'deepseek',
        modelId: 'deepseek-v4-pro',
        qualityRequirement: 'must-stay-frontier',
      }),
      'deepseek-v4-pro',
      59.4,
      DEFAULT_ENGINE_CONFIG,
    )

    expect(result.savings).toBe(0)
    expect(result.costAfterRouting).toBe(59.4)
  })

  it('skips code-generation and agentic by default unless explicitly configured', () => {
    const codeResult = calculateRoutingLever(
      makeLine({ taskType: 'code-generation' }),
      'meta-llama/llama-4-scout-17b-16e-instruct',
      10.04,
      DEFAULT_ENGINE_CONFIG,
    )
    const agenticResult = calculateRoutingLever(
      makeLine({ taskType: 'agentic' }),
      'meta-llama/llama-4-scout-17b-16e-instruct',
      10.04,
      DEFAULT_ENGINE_CONFIG,
    )

    expect(codeResult.savings).toBe(0)
    expect(agenticResult.savings).toBe(0)

    const configuredCodeResult = calculateRoutingLever(
      makeLine({ taskType: 'code-generation' }),
      'meta-llama/llama-4-scout-17b-16e-instruct',
      10.04,
      {
        ...DEFAULT_ENGINE_CONFIG,
        easyRequestShareByTask: {
          ...DEFAULT_ENGINE_CONFIG.easyRequestShareByTask,
          'code-generation': 0.1,
        },
      },
    )

    expect(configuredCodeResult.savings).toBeCloseTo(0.384, 10)
  })

  it('skips routing when the chosen model is already as cheap as the small target', () => {
    const result = calculateRoutingLever(
      makeLine({
        provider: 'mistral',
        modelId: 'ministral-3b-2512',
        qualityRequirement: 'cheapest-that-works',
      }),
      'ministral-3b-2512',
      6.2,
      DEFAULT_ENGINE_CONFIG,
    )

    expect(result.savings).toBe(0)
    expect(result.costAfterRouting).toBe(6.2)
  })
})
