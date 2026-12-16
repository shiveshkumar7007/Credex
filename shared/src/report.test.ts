import { describe, expect, it } from 'vitest'
import { calculateEngine } from './engine/engine.js'
import { leadInputSchema, llmSpendInputSchema, reportRecordSchema } from './report.js'
import type { WorkloadLine } from './workload.js'

const sampleLine: WorkloadLine = {
  provider: 'openai',
  modelId: 'gpt-6.2-sol',
  requestsPerMonth: 10_000,
  averageInputTokens: 1_000,
  averageOutputTokens: 250,
  taskType: 'chat',
  qualityRequirement: 'good-enough',
  repeatedPrefixShare: 0.5,
  batchableShare: 0.2,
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

describe('report and lead schemas', () => {
  it('validates a persisted report record containing engine output', () => {
    const workload = [sampleLine]
    const result = calculateEngine(workload)
    expect(result.alreadyEfficient).toBe(false)

    const parsed = reportRecordSchema.parse({
      id: 'V1StGXR8_Z5jdHi6B-myT',
      workload,
      result,
      createdAt: '2026-12-16T12:00:00.000Z',
    })

    expect(parsed.id).toBe('V1StGXR8_Z5jdHi6B-myT')
    expect(parsed.createdAt).toBeInstanceOf(Date)
  })

  it('validates nullable optional lead fields and rejects invalid report ids', () => {
    const validLead = leadInputSchema.parse({
      email: 'eng@example.com',
      company: null,
      role: null,
      spendBand: '1k-5k',
      reportId: 'V1StGXR8_Z5jdHi6B-myT',
    })
    expect(validLead.company).toBeNull()

    expect(
      leadInputSchema.safeParse({
        email: 'eng@example.com',
        company: null,
        role: null,
        spendBand: null,
        reportId: 'short',
      }).success,
    ).toBe(false)
  })

  it('defaults dailyCapUsd to 5 for daily LLM spend inputs', () => {
    const parsed = llmSpendInputSchema.parse({
      day: '2026-12-16',
      amountUsd: 0.25,
    })

    expect(parsed.dailyCapUsd).toBe(5)
  })
})
