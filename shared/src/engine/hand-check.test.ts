import { describe, expect, it } from 'vitest'
import { computePlainArithmeticHandChecks } from '../../scripts/hand-check.js'
import { calculateBatchLever } from './batch.js'
import { calculateCachingLever } from './caching.js'
import { DEFAULT_ENGINE_CONFIG } from './config.js'
import { calculateEngine, calculateEngineLineUnrounded } from './engine.js'
import type { WorkloadLine } from '../workload.js'

function makeLine(overrides: Partial<WorkloadLine>): WorkloadLine {
  return {
    provider: 'openai',
    modelId: 'gpt-6.2-sol',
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

describe('independent plain-arithmetic hand-check script vs engine', () => {
  const hand = computePlainArithmeticHandChecks()

  it('matches the worked support-bot and nightly tagging lines (unrounded and cent-reconciled)', () => {
    const botInput = makeLine({
      repeatedPrefixShare: 0.6,
      batchableShare: 0.25,
    })
    const jobInput = makeLine({
      requestsPerMonth: 200_000,
      averageInputTokens: 500,
      averageOutputTokens: 100,
      taskType: 'classification-extraction',
      qualityRequirement: 'cheapest-that-works',
      repeatedPrefixShare: 0.1,
      batchableShare: 1,
    })

    const unroundedBot = calculateEngineLineUnrounded(botInput, DEFAULT_ENGINE_CONFIG)
    expect(unroundedBot.currentCost).toBeCloseTo(hand.supportBot.current, 10)
    expect(unroundedBot.savings.downgrade).toBeCloseTo(hand.supportBot.downgrade, 10)
    expect(unroundedBot.savings.batch).toBeCloseTo(hand.supportBot.batch, 10)
    expect(unroundedBot.savings.routing).toBeCloseTo(hand.supportBot.routing, 10)
    expect(unroundedBot.savings.committedCapacity).toBeCloseTo(hand.supportBot.committed, 10)
    expect(unroundedBot.finalCost).toBeCloseTo(hand.supportBot.final, 10)

    const unroundedJob = calculateEngineLineUnrounded(jobInput, DEFAULT_ENGINE_CONFIG)
    expect(unroundedJob.currentCost).toBeCloseTo(hand.nightlyTagging.current, 10)
    expect(unroundedJob.savings.downgrade).toBeCloseTo(hand.nightlyTagging.downgrade, 10)
    expect(unroundedJob.savings.batch).toBeCloseTo(hand.nightlyTagging.batch, 10)
    expect(unroundedJob.savings.committedCapacity).toBeCloseTo(hand.nightlyTagging.committed, 10)
    expect(unroundedJob.finalCost).toBeCloseTo(hand.nightlyTagging.final, 10)

    const result = calculateEngine([botInput, jobInput])
    const botLine = result.lines[0]
    const jobLine = result.lines[1]
    if (!botLine || !jobLine) throw new Error('Expected two lines')

    expect(botLine.currentCost).toBe(236)
    expect(botLine.finalCost).toBe(9.6)
    expect(
      Number(
        (
          botLine.savings.downgrade +
          botLine.savings.caching +
          botLine.savings.batch +
          botLine.savings.routing +
          botLine.savings.committedCapacity
        ).toFixed(2),
      ),
    ).toBe(226.4)

    expect(jobLine.currentCost).toBe(400)
    expect(jobLine.finalCost).toBe(4.8)
    expect(jobLine.savings.batch).toBe(6)
  })

  it('matches the must-stay-frontier caching hand-check (Gemini 4 Carbon active for code-generation)', () => {
    const frontierInput = makeLine({
      modelId: 'gpt-6.3-astra',
      taskType: 'code-generation',
      qualityRequirement: 'must-stay-frontier',
      repeatedPrefixShare: 0.6,
      batchableShare: 0,
    })

    const unrounded = calculateEngineLineUnrounded(frontierInput, DEFAULT_ENGINE_CONFIG)
    expect(unrounded.recommendedModelId).toBe('gemini-4-carbon')
    expect(unrounded.currentCost).toBeCloseTo(hand.frontierCaching.current, 10)
    expect(unrounded.savings.downgrade).toBeCloseTo(hand.frontierCaching.downgrade, 10)
    expect(unrounded.savings.caching).toBeCloseTo(hand.frontierCaching.caching, 10)
    expect(unrounded.savings.committedCapacity).toBeCloseTo(hand.frontierCaching.committed, 10)
    expect(unrounded.finalCost).toBeCloseTo(hand.frontierCaching.final, 10)

    const result = calculateEngine([frontierInput])
    const line = result.lines[0]
    if (!line) throw new Error('Expected one line')
    expect(line.currentCost).toBe(944)
    expect(line.finalCost).toBe(307.56)

    // With includePhasingOut: true, deepseek-v4-pro ($71.775 list -> $43.21 final) is opt-in selectable.
    const optedIn = calculateEngine([frontierInput], {
      ...DEFAULT_ENGINE_CONFIG,
      includePhasingOut: true,
    })
    expect(optedIn.lines[0]?.recommendedModelId).toBe('deepseek-v4-pro')
    expect(optedIn.lines[0]?.finalCost).toBe(43.21)
  })

  it('matches the write-instead-of-input caching and non-stacking batch hand-check on gpt-6.2-sol', () => {
    const solLine = makeLine({
      requestsPerMonth: 1_000,
      averageInputTokens: 1_000,
      averageOutputTokens: 500,
      repeatedPrefixShare: 0.6,
      batchableShare: 1,
    })

    const cached = calculateCachingLever(
      solLine,
      'gpt-6.2-sol',
      hand.solCacheAndBatch.base,
      DEFAULT_ENGINE_CONFIG,
    )
    const batched = calculateBatchLever(
      solLine,
      'gpt-6.2-sol',
      cached.costAfterCaching,
      DEFAULT_ENGINE_CONFIG,
    )

    expect(cached.savings).toBeCloseTo(hand.solCacheAndBatch.caching, 10)
    expect(batched.savings).toBeCloseTo(hand.solCacheAndBatch.batch, 10)
    expect(batched.costAfterBatch).toBeCloseTo(hand.solCacheAndBatch.afterBatch, 10)
  })
})
