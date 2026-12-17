import { describe, expect, it } from 'vitest'
import { DEFAULT_ENGINE_CONFIG } from './config.js'
import { calculateEngine, calculateEngineLineUnrounded } from './engine.js'
import { modelPricing } from '../pricing.js'
import { getModelTier, isTierAcceptable } from '../tiers.js'
import type { QualityRequirement, TaskType, WorkloadLine } from '../workload.js'

const TASK_TYPES: readonly TaskType[] = [
  'chat',
  'classification-extraction',
  'summarisation',
  'code-generation',
  'rag-qa',
  'agentic',
]

const QUALITY_REQUIREMENTS: readonly QualityRequirement[] = [
  'must-stay-frontier',
  'good-enough',
  'cheapest-that-works',
]

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}

function pick<T>(items: readonly T[], rng: () => number): T {
  const index = Math.floor(rng() * items.length)
  const item = items[index]
  if (item === undefined) {
    throw new Error('Cannot pick from an empty array')
  }
  return item
}

function generateWorkloadLine(rng: () => number): WorkloadLine {
  const model = pick(modelPricing, rng)
  const taskType = pick(TASK_TYPES, rng)
  const qualityRequirement = pick(QUALITY_REQUIREMENTS, rng)
  const requestsPerMonth = rng() < 0.05 ? 0 : Math.floor(rng() * 500_000) + 1
  const averageInputTokens =
    rng() < 0.15 ? 110_000 + Math.floor(rng() * 200_000) : 50 + Math.floor(rng() * 5_000)
  const averageOutputTokens = Math.floor(rng() * 2_000)
  const repeatedPrefixShare = Number(rng().toFixed(4))
  const batchableShare = Number(rng().toFixed(4))

  return {
    provider: model.provider,
    modelId: model.modelId,
    requestsPerMonth,
    averageInputTokens,
    averageOutputTokens,
    taskType,
    qualityRequirement,
    repeatedPrefixShare,
    batchableShare,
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
}

function sumCents(values: number[]): number {
  return values.reduce((total, value) => total + Math.round(value * 100), 0) / 100
}

describe('engine property invariants (seeded deterministic generator)', () => {
  it('holds all accounting, tier, non-negativity, line-to-total cent reconciliation, and top-option invariants across 500 generated workloads', () => {
    const rng = createSeededRng(20261217)

    for (let trial = 0; trial < 500; trial += 1) {
      const lineCount = Math.floor(rng() * 4) + 1
      const workload = Array.from({ length: lineCount }, () => generateWorkloadLine(rng))
      const result = calculateEngine(workload, DEFAULT_ENGINE_CONFIG)

      expect(result.lines.length).toBe(lineCount)
      expect(result.totals.optimisedMonthly).toBeLessThanOrEqual(result.totals.currentMonthly)
      expect(result.totals.optimisedMonthly).toBeGreaterThanOrEqual(0)

      expect(result.totals.currentMonthly).toBe(
        sumCents(result.lines.map((line) => line.currentCost)),
      )
      expect(result.totals.optimisedMonthly).toBe(
        sumCents(result.lines.map((line) => line.finalCost)),
      )
      expect(result.totals.perLever.downgrade).toBe(
        sumCents(result.lines.map((line) => line.savings.downgrade)),
      )
      expect(result.totals.perLever.caching).toBe(
        sumCents(result.lines.map((line) => line.savings.caching)),
      )
      expect(result.totals.perLever.batch).toBe(
        sumCents(result.lines.map((line) => line.savings.batch)),
      )
      expect(result.totals.perLever.routing).toBe(
        sumCents(result.lines.map((line) => line.savings.routing)),
      )
      expect(result.totals.perLever.committedCapacity).toBe(
        sumCents(result.lines.map((line) => line.savings.committedCapacity)),
      )

      const totalLeverSum = Number(
        (
          result.totals.perLever.downgrade +
          result.totals.perLever.caching +
          result.totals.perLever.batch +
          result.totals.perLever.routing +
          result.totals.perLever.committedCapacity
        ).toFixed(2),
      )
      expect(result.totals.monthlySavings).toBe(
        Number((result.totals.currentMonthly - result.totals.optimisedMonthly).toFixed(2)),
      )
      expect(totalLeverSum).toBe(result.totals.monthlySavings)

      for (let idx = 0; idx < lineCount; idx += 1) {
        const inputLine = workload[idx]
        const outputLine = result.lines[idx]
        if (!inputLine || !outputLine) {
          throw new Error('Expected matching line index')
        }

        const unrounded = calculateEngineLineUnrounded(inputLine, DEFAULT_ENGINE_CONFIG)
        const unroundedSum =
          unrounded.savings.downgrade +
          unrounded.savings.caching +
          unrounded.savings.batch +
          unrounded.savings.routing +
          unrounded.savings.committedCapacity
        expect(Math.abs(unrounded.currentCost - unrounded.finalCost - unroundedSum)).toBeLessThan(
          1e-6,
        )

        expect(outputLine.finalCost).toBeLessThanOrEqual(outputLine.currentCost)
        expect(outputLine.finalCost).toBeGreaterThanOrEqual(0)
        expect(outputLine.savings.downgrade).toBeGreaterThanOrEqual(0)
        expect(outputLine.savings.caching).toBeGreaterThanOrEqual(0)
        expect(outputLine.savings.batch).toBeGreaterThanOrEqual(0)
        expect(outputLine.savings.routing).toBeGreaterThanOrEqual(0)
        expect(outputLine.savings.committedCapacity).toBeGreaterThanOrEqual(0)

        const currentTier = getModelTier(inputLine.modelId, inputLine.taskType).tier
        const currentAcceptable = isTierAcceptable(
          currentTier,
          inputLine.qualityRequirement,
          inputLine.taskType,
        )

        if (inputLine.requestsPerMonth > 0) {
          if (currentAcceptable) {
            const recTier = getModelTier(outputLine.recommendedModelId, inputLine.taskType).tier
            expect(
              isTierAcceptable(recTier, inputLine.qualityRequirement, inputLine.taskType),
            ).toBe(true)
            expect(outputLine.topOptions[0]?.modelId).toBe(outputLine.recommendedModelId)
          } else {
            expect(outputLine.warnings.some((w) => w.code === 'current-below-requirement')).toBe(
              true,
            )
            expect(outputLine.recommendedModelId).toBe(inputLine.modelId)
            expect(outputLine.savings.downgrade).toBe(0)
          }
        }
      }
    }
  }, 30_000)
})
