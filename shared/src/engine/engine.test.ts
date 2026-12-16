import { describe, expect, it } from 'vitest'
import { calculateBatchLever } from './batch.js'
import { calculateCachingLever } from './caching.js'
import { DEFAULT_ENGINE_CONFIG } from './config.js'
import { ProviderModelMismatchError, UnknownModelError } from './current-cost.js'
import { costForModel } from './downgrade.js'
import { calculateEngine, calculateEngineLineUnrounded } from './engine.js'
import { calculateRoutingLever } from './routing.js'
import type { EngineResult } from './types.js'
import { getModelTier, isTierAcceptable } from '../tiers.js'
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

describe('cost engine exact behavior and invariants', () => {
  it('matches a hand-calculated current cost (40k * 1200 in @ $8/M + 40k * 350 out @ $40/M = $944)', () => {
    const result = calculateEngine([makeLine()])
    expect(firstLine(result).currentCost).toBe(944)
  })

  it('respects task tiers, keeps must-stay-frontier in frontier, and never recommends a pricier model', () => {
    const frontierResult = firstLine(
      calculateEngine([makeLine({ qualityRequirement: 'must-stay-frontier' })]),
    )
    const recommendedTier = getModelTier(frontierResult.recommendedModelId, 'chat').tier
    expect(recommendedTier).toBe('frontier')
    expect(isTierAcceptable(recommendedTier, 'must-stay-frontier', 'chat')).toBe(true)
    expect(frontierResult.recommendedModelId).toBe('deepseek-v4-pro')
    expect(frontierResult.finalCost).toBeLessThan(frontierResult.currentCost)

    // Already cheapest frontier model (deepseek-v4-pro) stays put and never upgrades.
    const alreadyFrontierCheapest = firstLine(
      calculateEngine([
        makeLine({
          provider: 'deepseek',
          modelId: 'deepseek-v4-pro',
          qualityRequirement: 'must-stay-frontier',
        }),
      ]),
    )
    expect(alreadyFrontierCheapest.recommendedModelId).toBe('deepseek-v4-pro')
    expect(alreadyFrontierCheapest.savings.downgrade).toBe(0)
  })

  it('computes caching savings using the RECOMMENDED model prices rather than the replaced model', () => {
    // Original: gpt-6.3-astra ($8/M in, $10/M write, $0.40/M read) at 40k*1200*0.6 = 28.8M repeated tokens.
    // On Astra, caching would save 28.8 * (8 - (0.8*0.4 + 0.2*10)) = $163.584.
    // For must-stay-frontier, engine recommends deepseek-v4-pro ($0.66/M in, no write surcharge, $0.022/M read).
    // On DeepSeek V4 Pro, caching saves 28.8 * 0.8 * (0.66 - 0.022) = $14.69952 -> rounded $14.70 (NOT $163.58!).
    const output = firstLine(
      calculateEngine([
        makeLine({
          qualityRequirement: 'must-stay-frontier',
          repeatedPrefixShare: 0.6,
        }),
      ]),
    )

    expect(output.recommendedModelId).toBe('deepseek-v4-pro')
    expect(output.savings.caching).toBe(14.7)
  })

  it('fires routing on a mid-tier good-enough chat line and skips when frontier or already cheapest', () => {
    const midChat = firstLine(
      calculateEngine([
        makeLine({
          provider: 'openai',
          modelId: 'gpt-6.2-sol',
          qualityRequirement: 'good-enough',
          taskType: 'chat',
        }),
      ]),
    )
    // Chooses llama-4-scout ($10.04) and routes 20% to llama-3.1-8b-instant ($3.52) -> saves $1.304 (~$1.30).
    expect(midChat.recommendedModelId).toBe('meta-llama/llama-4-scout-17b-16e-instruct')
    expect(midChat.savings.routing).toBe(1.3)

    const frontier = firstLine(
      calculateEngine([
        makeLine({
          qualityRequirement: 'must-stay-frontier',
          taskType: 'chat',
        }),
      ]),
    )
    expect(frontier.savings.routing).toBe(0)

    const alreadySmallest = firstLine(
      calculateEngine([
        makeLine({
          provider: 'groq',
          modelId: 'llama-3.1-8b-instant',
          qualityRequirement: 'cheapest-that-works',
          taskType: 'chat',
        }),
      ]),
    )
    expect(alreadySmallest.savings.routing).toBe(0)
  })

  it('applies the 20 percent committed discount last to the exact post-routing remainder', () => {
    // deepseek-v4-pro must-stay-frontier, 0 cache, 0 batch, 0 routing:
    // list cost = 40k * 1200 * 0.66/1M + 40k * 350 * 1.98/1M = $31.68 + $27.72 = $59.40.
    // 20% committed off $59.40 = $11.88 -> final $47.52.
    const output = firstLine(
      calculateEngine([
        makeLine({
          provider: 'deepseek',
          modelId: 'deepseek-v4-pro',
          qualityRequirement: 'must-stay-frontier',
        }),
      ]),
    )

    expect(output.savings.committedCapacity).toBe(11.88)
    expect(output.finalCost).toBe(47.52)
  })

  it('proves no double counting: combined savings < sum of independent single-lever savings on original model and reconciles unrounded to <1e-6', () => {
    const workload = makeLine({
      provider: 'openai',
      modelId: 'gpt-6.3-astra',
      qualityRequirement: 'good-enough',
      repeatedPrefixShare: 0.6,
      batchableShare: 0.5,
    })

    const unrounded = calculateEngineLineUnrounded(workload, DEFAULT_ENGINE_CONFIG)
    const leverSum =
      unrounded.savings.downgrade +
      unrounded.savings.caching +
      unrounded.savings.batch +
      unrounded.savings.routing +
      unrounded.savings.committedCapacity

    expect(Math.abs(unrounded.currentCost - unrounded.finalCost - leverSum)).toBeLessThan(1e-6)

    // Each lever computed alone on the ORIGINAL model (gpt-6.3-astra):
    const origList = costForModel(workload, 'gpt-6.3-astra')
    const downgradeAlone = origList - costForModel(workload, unrounded.recommendedModelId)
    const cachingAlone = calculateCachingLever(
      workload,
      'gpt-6.3-astra',
      origList,
      DEFAULT_ENGINE_CONFIG,
    ).savings
    const batchAlone = calculateBatchLever(
      workload,
      'gpt-6.3-astra',
      origList,
      DEFAULT_ENGINE_CONFIG,
    ).savings
    const routingAlone = calculateRoutingLever(
      workload,
      'gpt-6.3-astra',
      origList,
      DEFAULT_ENGINE_CONFIG,
    ).savings
    const committedAlone = origList * DEFAULT_ENGINE_CONFIG.committedCapacityDiscount

    const sumIndependent =
      downgradeAlone + cachingAlone + batchAlone + routingAlone + committedAlone
    const combinedSavings = unrounded.currentCost - unrounded.finalCost

    expect(combinedSavings).toBeLessThan(sumIndependent)
  })

  it('marks alreadyEfficient when optimisationSavings < 5% even with the 20% Meterline discount under DEFAULT_ENGINE_CONFIG', () => {
    // llama-3.1-8b-instant, 100k req, 1000 in ($0.05/M), 500 out ($0.08/M) = $5.00 + $4.00 = $9.00.
    // Already cheapest acceptable model -> downgrade=0, caching=0, batch=0, routing=0 -> optimisationSavings = 0 (< 5%).
    // Meterline committed discount (20% of $9.00) = $1.80 -> monthlySavings = $1.80.
    const efficientLine = makeLine({
      provider: 'groq',
      modelId: 'llama-3.1-8b-instant',
      requestsPerMonth: 100_000,
      averageInputTokens: 1_000,
      averageOutputTokens: 500,
      qualityRequirement: 'cheapest-that-works',
    })
    const result = calculateEngine([efficientLine], DEFAULT_ENGINE_CONFIG)
    const output = firstLine(result)

    expect(output.recommendedModelId).toBe('llama-3.1-8b-instant')
    expect(output.optimisationSavings).toBe(0)
    expect(output.meterlineSavings).toBe(1.8)
    expect(result.totals.optimisationSavings).toBe(0)
    expect(result.totals.meterlineSavings).toBe(1.8)
    expect(
      Number((result.totals.optimisationSavings + result.totals.meterlineSavings).toFixed(2)),
    ).toBe(result.totals.monthlySavings)
    expect(result.alreadyEfficient).toBe(true)
    expect(result.lowSavings).toBe(true)

    const largeOptResult = calculateEngine([makeLine()], DEFAULT_ENGINE_CONFIG)
    expect(largeOptResult.alreadyEfficient).toBe(false)
    expect(
      Number(
        (
          largeOptResult.totals.optimisationSavings + largeOptResult.totals.meterlineSavings
        ).toFixed(2),
      ),
    ).toBe(largeOptResult.totals.monthlySavings)

    const zeroSpendResult = calculateEngine(
      [makeLine({ requestsPerMonth: 0 })],
      DEFAULT_ENGINE_CONFIG,
    )
    expect(zeroSpendResult.alreadyEfficient).toBe(true)
    expect(zeroSpendResult.lowSavings).toBe(true)
  })

  it('rejects provider/model mismatches with ProviderModelMismatchError', () => {
    expect(() =>
      calculateEngine([
        makeLine({
          provider: 'openai',
          modelId: 'claude-opus-5-5',
        }),
      ]),
    ).toThrow(ProviderModelMismatchError)
  })

  it('rejects invalid input, excessive line counts, and unknown models', () => {
    expect(() => calculateEngine([])).toThrow()
    expect(() => calculateEngine(Array.from({ length: 21 }, () => makeLine()))).toThrow()
    expect(() => calculateEngine([makeLine({ averageInputTokens: -1 })])).toThrow()
    expect(() => calculateEngine([makeLine({ batchableShare: 1.5 })])).toThrow()
    expect(() => calculateEngine([makeLine({ modelId: 'unknown-model' })])).toThrow(
      UnknownModelError,
    )
  })
})
