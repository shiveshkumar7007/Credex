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
    // At blended peak/off-peak rates, mistral-large-4-0 ($63.00) beats deepseek-v4-pro ($71.78) for chat.
    expect(frontierResult.recommendedModelId).toBe('mistral-large-4-0')
    expect(frontierResult.finalCost).toBeLessThan(frontierResult.currentCost)

    // Already cheapest frontier model for chat (mistral-large-4-0) stays put and never upgrades.
    const alreadyFrontierCheapest = firstLine(
      calculateEngine([
        makeLine({
          provider: 'mistral',
          modelId: 'mistral-large-4-0',
          qualityRequirement: 'must-stay-frontier',
        }),
      ]),
    )
    expect(alreadyFrontierCheapest.recommendedModelId).toBe('mistral-large-4-0')
    expect(alreadyFrontierCheapest.savings.downgrade).toBe(0)
    expect(alreadyFrontierCheapest.reason).toContain('already the cheapest acceptable option')
    expect(frontierResult.reason).toContain('Switching from')
  })

  it('computes caching savings using the RECOMMENDED model prices rather than the replaced model', () => {
    // Original: gpt-6.3-astra ($8/M in, $10/M write, $0.40/M read) at 40k*1200*0.6 = 28.8M repeated tokens.
    // On Astra, caching would save 28.8 * (8 - (0.8*0.4 + 0.2*10)) = $163.584.
    // For must-stay-frontier chat, engine recommends mistral-large-4-0 ($0.70/M in, no write surcharge, $0.07/M read).
    // On Mistral Large 4, unrounded caching saves 28.8 * 0.8 * (0.70 - 0.07) = $14.5152 ($14.51 after largest-remainder cent allocation, NOT $163.58!).
    const frontierLine = makeLine({
      qualityRequirement: 'must-stay-frontier',
      repeatedPrefixShare: 0.6,
    })
    const unrounded = calculateEngineLineUnrounded(frontierLine, DEFAULT_ENGINE_CONFIG)
    const output = firstLine(calculateEngine([frontierLine]))

    expect(output.recommendedModelId).toBe('mistral-large-4-0')
    expect(unrounded.savings.caching).toBeCloseTo(14.5152, 10)
    expect(output.savings.caching).toBe(14.51)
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
    // Chooses active mid model mistral-small-4-0-26-03 ($15.60) and routes 20% to ministral-3b-2512 ($6.20) -> saves $1.88.
    expect(midChat.recommendedModelId).toBe('mistral-small-4-0-26-03')
    expect(midChat.savings.routing).toBe(1.88)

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
    // mistral-large-4-0 must-stay-frontier chat, 0 cache, 0 batch, 0 routing:
    // list cost = 40k * 1200 * 0.70/1M + 40k * 350 * 2.10/1M = $33.60 + $29.40 = $63.00.
    // 20% committed off $63.00 = $12.60 -> final $50.40.
    const output = firstLine(
      calculateEngine([
        makeLine({
          provider: 'mistral',
          modelId: 'mistral-large-4-0',
          qualityRequirement: 'must-stay-frontier',
        }),
      ]),
    )

    expect(output.savings.committedCapacity).toBe(12.6)
    expect(output.finalCost).toBe(50.4)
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

  it('prices DeepSeek at blended off-peak * (1 + peakShare) and shifts chat frontier pick to Mistral Large 4', () => {
    // DeepSeek peak hours: 01:00-04:00 (3h) + 06:00-10:00 (4h) UTC Mon-Fri = 35h / 168h = 5/24 (~0.208333...).
    // Blended deepseek-v4-pro (off-peak $0.66 in / $1.98 out):
    //   input = $0.66 * (1 + 35/168) = $0.7975/M; output = $1.98 * (1 + 35/168) = $2.3925/M.
    //   40k * 1200 * 0.7975/1M + 40k * 350 * 2.3925/1M = $38.28 + $33.495 = $71.775 (IEEE-754 float 71.77499999999999 -> $71.77).
    // Since mistral-large-4-0 costs $63.00 (< $71.775) and is frontier for chat, chat frontier pick becomes mistral-large-4-0.
    // For code-generation (where mistral-large-4-0 is mid), deepseek-v4-pro remains cheapest frontier at $71.775 -> $57.42 final.
    const deepSeekInput = makeLine({
      provider: 'deepseek',
      modelId: 'deepseek-v4-pro',
      taskType: 'code-generation',
      qualityRequirement: 'must-stay-frontier',
    })
    const unroundedDeepSeek = calculateEngineLineUnrounded(deepSeekInput, DEFAULT_ENGINE_CONFIG)
    expect(unroundedDeepSeek.currentCost).toBeCloseTo(71.775, 10)
    expect(unroundedDeepSeek.finalCost).toBeCloseTo(57.42, 10)

    const deepSeekCode = firstLine(calculateEngine([deepSeekInput]))
    expect(deepSeekCode.currentCost).toBe(71.77)
    expect(deepSeekCode.recommendedModelId).toBe('deepseek-v4-pro')
    expect(deepSeekCode.finalCost).toBe(57.42)

    const chatFrontier = firstLine(
      calculateEngine([
        makeLine({
          qualityRequirement: 'must-stay-frontier',
          taskType: 'chat',
        }),
      ]),
    )
    expect(chatFrontier.recommendedModelId).toBe('mistral-large-4-0')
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

  it('excludes deprecated and phasing-out models by default, warns when current is deprecated, and honors includePhasingOut', () => {
    const deprecatedCurrent = firstLine(
      calculateEngine([
        makeLine({
          provider: 'groq',
          modelId: 'llama-3.1-8b-instant',
          qualityRequirement: 'cheapest-that-works',
          taskType: 'chat',
        }),
      ]),
    )
    expect(deprecatedCurrent.recommendedModelId).toBe('llama-3.1-8b-instant')
    expect(deprecatedCurrent.savings.downgrade).toBe(0)
    const deprecatedWarning = deprecatedCurrent.warnings.find(
      (w) => w.code === 'current-model-deprecated',
    )
    expect(deprecatedWarning).toBeDefined()
    expect(deprecatedWarning?.message).toMatch(/gpt-oss-20b/i)

    // With includePhasingOut: false (default), code-generation must-stay-frontier avoids deepseek-v4-pro (phasing-out)
    const activeFrontierCode = firstLine(
      calculateEngine([
        makeLine({
          provider: 'openai',
          modelId: 'gpt-6.3-astra',
          taskType: 'code-generation',
          qualityRequirement: 'must-stay-frontier',
          repeatedPrefixShare: 0.6,
        }),
      ]),
    )
    expect(activeFrontierCode.recommendedModelId).toBe('gemini-4-carbon')

    // Opting into phasing-out models restores deepseek-v4-pro for code-generation.
    const optedInFrontierCode = firstLine(
      calculateEngine(
        [
          makeLine({
            provider: 'openai',
            modelId: 'gpt-6.3-astra',
            taskType: 'code-generation',
            qualityRequirement: 'must-stay-frontier',
            repeatedPrefixShare: 0.6,
          }),
        ],
        {
          ...DEFAULT_ENGINE_CONFIG,
          includePhasingOut: true,
        },
      ),
    )
    expect(optedInFrontierCode.recommendedModelId).toBe('deepseek-v4-pro')

    // Unverified open-weight entries (pricingVerified: false / TODO: verify) stay out of recommendations.
    const unverifiedExcluded = firstLine(
      calculateEngine(
        [
          makeLine({
            provider: 'openai',
            modelId: 'gpt-6.2-sol',
            taskType: 'chat',
            qualityRequirement: 'good-enough',
          }),
        ],
        {
          ...DEFAULT_ENGINE_CONFIG,
          restrictToProviders: ['groq'],
        },
      ),
    )
    expect(unverifiedExcluded.recommendedModelId).toBe('gpt-6.2-sol')
    expect(unverifiedExcluded.savings.downgrade).toBe(0)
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
