import { describe, expect, it } from 'vitest'
import {
  intakeLlmOutputSchema,
  intakeRequestSchema,
  mapIntakeOutputToLines,
  resolveModelHint,
} from './intake.js'

describe('intake schema and deterministic model alias mapping', () => {
  it('enforces 10..1000 character trimmed text on intakeRequestSchema', () => {
    expect(intakeRequestSchema.safeParse({ text: 'short' }).success).toBe(false)
    expect(intakeRequestSchema.safeParse({ text: 'a'.repeat(1001) }).success).toBe(false)
    expect(intakeRequestSchema.safeParse({ text: 'Support bot on GPT-4-class' }).success).toBe(true)
  })

  it('maps informal aliases deterministically and marks inferred true for aliases', () => {
    expect(resolveModelHint('GPT-4-class')).toEqual({
      provider: 'openai',
      modelId: 'gpt-6.2-sol',
      exact: false,
    })
    expect(resolveModelHint('Claude Sonnet')).toEqual({
      provider: 'anthropic',
      modelId: 'claude-sonnet-5-5',
      exact: false,
    })
    expect(resolveModelHint('gpt-6.2-sol')).toEqual({
      provider: 'openai',
      modelId: 'gpt-6.2-sol',
      exact: true,
    })
    expect(resolveModelHint('mystery-private-finetune-9000')).toBeNull()
  })

  it('keeps unresolvable model hints null and flags guessed fields as inferred', () => {
    const parsed = intakeLlmOutputSchema.parse({
      lines: [
        {
          modelHint: 'mystery-model',
          requestsPerMonth: 25_000,
          averageInputTokens: null,
          averageOutputTokens: null,
          taskType: 'chat',
          qualityRequirement: null,
          repeatedPrefixShare: null,
          batchableShare: null,
        },
      ],
      assumptions: ['User did not specify token counts.'],
      confidence: 'low',
    })

    const mapped = mapIntakeOutputToLines(parsed)
    expect(mapped.lines[0]?.provider).toBeNull()
    expect(mapped.lines[0]?.modelId).toBeNull()
    expect(mapped.lines[0]?.inferred.provider).toBe(true)
    expect(mapped.lines[0]?.inferred.modelId).toBe(true)
    expect(mapped.lines[0]?.inferred.requestsPerMonth).toBe(false)
    expect(mapped.lines[0]?.inferred.averageInputTokens).toBe(true)
    expect(mapped.assumptions.some((a) => a.includes('mystery-model'))).toBe(true)
  })
})
