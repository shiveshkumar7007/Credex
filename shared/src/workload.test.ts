import { expect, it } from 'vitest'
import { workloadLineSchema, type WorkloadLine } from './workload.js'

const validWorkloadLine: WorkloadLine = {
  provider: 'openai',
  modelId: 'example-model-id',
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
}

it('accepts a bounded workload line and preserves its field inference flags', () => {
  expect(workloadLineSchema.parse(validWorkloadLine)).toEqual(validWorkloadLine)
})

it('rejects request counts above the configured upper bound', () => {
  expect(
    workloadLineSchema.safeParse({
      ...validWorkloadLine,
      requestsPerMonth: 1_000_000_001,
    }).success,
  ).toBe(false)
})

it('rejects token shares outside the inclusive zero-to-one range', () => {
  expect(
    workloadLineSchema.safeParse({
      ...validWorkloadLine,
      repeatedPrefixShare: 1.01,
    }).success,
  ).toBe(false)
})

it('rejects missing per-field inference flags and unknown fields', () => {
  const missingFlag = structuredClone(validWorkloadLine)
  Reflect.deleteProperty(missingFlag.inferred, 'taskType')
  const withUnknownField = { ...validWorkloadLine, extra: true }

  expect(
    workloadLineSchema.safeParse({
      ...validWorkloadLine,
      inferred: missingFlag.inferred,
    }).success,
  ).toBe(false)
  expect(workloadLineSchema.safeParse(withUnknownField).success).toBe(false)
})

it('rejects a known model paired with the wrong provider', () => {
  expect(
    workloadLineSchema.safeParse({
      ...validWorkloadLine,
      provider: 'openai',
      modelId: 'claude-opus-5-5',
    }).success,
  ).toBe(false)
})

it('accepts a zero-request workload for engine zero-cost handling', () => {
  expect(
    workloadLineSchema.safeParse({
      ...validWorkloadLine,
      requestsPerMonth: 0,
    }).success,
  ).toBe(true)
})
