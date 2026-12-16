import { describe, expect, it } from 'vitest'
import { DEFAULT_ENGINE_CONFIG } from './config.js'
import { UnknownModelError } from './current-cost.js'
import { calculateEngine, calculateEngineLineUnrounded } from './engine.js'
import type { WorkloadLine } from '../workload.js'

function makeLine(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    provider: 'openai',
    modelId: 'gpt-6.3-astra',
    requestsPerMonth: 10_000,
    averageInputTokens: 1_000,
    averageOutputTokens: 300,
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

describe('candidate selection, long-context, warnings, and presentation rounding', () => {
  it('keeps a below-requirement current model with 0 downgrade savings and emits current-below-requirement warning', () => {
    const result = calculateEngine([
      makeLine({
        provider: 'groq',
        modelId: 'llama-3.1-8b-instant',
        qualityRequirement: 'must-stay-frontier',
      }),
    ])
    const line = result.lines[0]
    if (!line) throw new Error('Expected line result')

    expect(line.recommendedModelId).toBe('llama-3.1-8b-instant')
    expect(line.savings.downgrade).toBe(0)
    expect(line.finalCost).toBeLessThanOrEqual(line.currentCost)
    expect(line.warnings.some((w) => w.code === 'current-below-requirement')).toBe(true)
    // Top options only contain acceptable (frontier) models.
    expect(line.topOptions.length).toBe(3)
    expect(line.topOptions.every((o) => o.tier === 'frontier')).toBe(true)
  })

  it('selects the candidate with the lowest cost AFTER caching and batch rather than standard list price', () => {
    // Compare two frontier models for must-stay-frontier with 90% repeated prefix and 0% batch:
    // - gemini-4-carbon: list $4/$20, cache read $0.20 (no write surcharge).
    // - claude-opus-5-5: list $4/$20, 5m write $5, cache read $0.20.
    // - deepseek-v4-pro: list $0.66/$1.98, cache read $0.022 -> still lowest ($0.022 read vs $0.20).
    // What about 100% batchable + 0% caching on a workload where list-equal models diverge?
    // Compare two small models for cheapest-that-works with 100% repeatedPrefixShare, 80% hit rate, 0 output:
    // - llama-3.1-8b-instant: list $0.05 in (no caching!) -> post-cache = $0.05/M
    // - gemini-2.5-flash-lite: list $0.10 in, cache read $0.01 (no write surcharge, 80% hit -> 0.8*0.01 + 0.2*0.10 = $0.028/M!)
    // On list price alone, llama-3.1-8b-instant ($0.05/M) beats gemini-2.5-flash-lite ($0.10/M).
    // After caching, gemini-2.5-flash-lite ($0.028/M) beats llama-3.1-8b-instant ($0.05/M)!
    const result = calculateEngine([
      makeLine({
        provider: 'groq',
        modelId: 'llama-3.1-8b-instant',
        requestsPerMonth: 1_000_000,
        averageInputTokens: 1_000,
        averageOutputTokens: 0,
        taskType: 'chat',
        qualityRequirement: 'cheapest-that-works',
        repeatedPrefixShare: 1,
        batchableShare: 0,
      }),
    ])
    const line = result.lines[0]
    if (!line) throw new Error('Expected line result')

    expect(line.recommendedModelId).toBe('gemini-2.5-flash-lite')
    expect(line.topOptions[0]?.modelId).toBe('gemini-2.5-flash-lite')
    expect(line.finalCost).toBeLessThan(line.currentCost)
  })

  it('covers the higher-list-but-cheaper-post-cache-and-batch branch with exact lever-sum reconciliation', () => {
    // Real pricing-table case where chosenListCost ($105) > currentListCost ($50.80):
    // Current: llama-3.1-8b-instant ($0.05 in, $0.08 out, no caching, 50% batch):
    //   1M req * 1000 in + 1M * 10 out = $50.00 + $0.80 = $50.80 list; 50% batchable -> $38.10 post-batch.
    // Candidate: claude-haiku-5-5 ($0.10 in, $0.50 out, $0.125 5m write, $0.01 read, 50% batch stacking):
    //   list = $100 + $5 = $105.00 (> $50.80);
    //   caching: 1000M * (0.8*0.01 + 0.2*0.125)/1M = $33.00 -> saves $67.00 ($38.00 remaining);
    //   batch (stacks on Anthropic): 0.5 * 0.5 * $38.00 = $9.50 saved -> $28.50 post-batch (< $38.10 and < Gemini Flash-Lite $31.00).
    // Branch keeps downgrade = 0 and attributes the net $22.30 saving proportionally across caching (67/76.5) and batch (9.5/76.5).
    const input = makeLine({
      provider: 'groq',
      modelId: 'llama-3.1-8b-instant',
      requestsPerMonth: 1_000_000,
      averageInputTokens: 1_000,
      averageOutputTokens: 10,
      taskType: 'chat',
      qualityRequirement: 'cheapest-that-works',
      repeatedPrefixShare: 1,
      batchableShare: 0.5,
    })

    const unrounded = calculateEngineLineUnrounded(input, DEFAULT_ENGINE_CONFIG)
    expect(unrounded.recommendedModelId).toBe('claude-haiku-5-5')
    expect(unrounded.currentCost).toBeCloseTo(50.8, 10)
    expect(unrounded.savings.downgrade).toBe(0)
    expect(unrounded.savings.caching).toBeCloseTo((22.3 * 67) / 76.5, 10)
    expect(unrounded.savings.batch).toBeCloseTo((22.3 * 9.5) / 76.5, 10)
    expect(unrounded.finalCost).toBeCloseTo(28.5 * 0.8, 10)

    const leverSum =
      unrounded.savings.downgrade +
      unrounded.savings.caching +
      unrounded.savings.batch +
      unrounded.savings.routing +
      unrounded.savings.committedCapacity
    expect(Math.abs(unrounded.currentCost - unrounded.finalCost - leverSum)).toBeLessThan(1e-10)

    const presented = calculateEngine([input], DEFAULT_ENGINE_CONFIG).lines[0]!
    const presentedSum = Number(
      (
        presented.savings.downgrade +
        presented.savings.caching +
        presented.savings.batch +
        presented.savings.routing +
        presented.savings.committedCapacity
      ).toFixed(2),
    )
    expect(presentedSum).toBe(Number((presented.currentCost - presented.finalCost).toFixed(2)))
  })

  it('applies long-context pricing when averageInputTokens exceeds the model threshold and emits a warning', () => {
    // gpt-6-luna threshold is 272,000 tokens; at 300,000 input tokens standard becomes $0.20/M in, $0.75/M out.
    // 1,000 requests * 300,000 in = 300M * $0.20/M = $60.00; 1,000 * 1,000 out = 1M * $0.75/M = $0.75 -> $60.75.
    const result = calculateEngine([
      makeLine({
        provider: 'openai',
        modelId: 'gpt-6-luna',
        requestsPerMonth: 1_000,
        averageInputTokens: 300_000,
        averageOutputTokens: 1_000,
        qualityRequirement: 'cheapest-that-works',
      }),
    ])
    const line = result.lines[0]
    if (!line) throw new Error('Expected line result')

    expect(line.currentCost).toBe(60.75)
    expect(line.warnings.some((w) => w.code === 'long-context-applied')).toBe(true)
  })

  it('marks alreadyEfficient when optimisation savings are under 5 percent using DEFAULT_ENGINE_CONFIG', () => {
    const result = calculateEngine(
      [
        makeLine({
          provider: 'groq',
          modelId: 'llama-3.1-8b-instant',
          qualityRequirement: 'cheapest-that-works',
        }),
      ],
      DEFAULT_ENGINE_CONFIG,
    )
    expect(result.totals.optimisationSavings).toBe(0)
    expect(result.totals.meterlineSavings).toBe(0.15)
    expect(result.alreadyEfficient).toBe(true)
    expect(result.lowSavings).toBe(true)
  })

  it('reconciles displayed current - final and sum of chart lever savings to the exact cent', () => {
    const result = calculateEngine([
      makeLine({
        requestsPerMonth: 12_345,
        averageInputTokens: 777,
        averageOutputTokens: 233,
        repeatedPrefixShare: 0.37,
        batchableShare: 0.41,
      }),
      makeLine({
        provider: 'anthropic',
        modelId: 'claude-opus-5-5',
        requestsPerMonth: 7_777,
        averageInputTokens: 911,
        averageOutputTokens: 417,
        taskType: 'code-generation',
        qualityRequirement: 'must-stay-frontier',
        repeatedPrefixShare: 0.55,
        batchableShare: 0.33,
      }),
    ])

    const { totals } = result
    const leverSum = Number(
      (
        totals.perLever.downgrade +
        totals.perLever.caching +
        totals.perLever.batch +
        totals.perLever.routing +
        totals.perLever.committedCapacity
      ).toFixed(2),
    )
    expect(totals.monthlySavings).toBe(
      Number((totals.currentMonthly - totals.optimisedMonthly).toFixed(2)),
    )
    expect(leverSum).toBe(totals.monthlySavings)
  })

  it('validates workload line count (1-20) and throws typed UnknownModelError', () => {
    expect(() => calculateEngine([])).toThrow()
    expect(() => calculateEngine([makeLine({ modelId: 'does-not-exist' })])).toThrow(
      UnknownModelError,
    )
  })

  it('emits large-savings warning when optimisationSavings exceed 90 percent and omits it for a 30 percent case', () => {
    const supportBot = calculateEngine([
      makeLine({
        provider: 'openai',
        modelId: 'gpt-6.2-sol',
        requestsPerMonth: 40_000,
        averageInputTokens: 1_200,
        averageOutputTokens: 350,
        repeatedPrefixShare: 0.6,
        batchableShare: 0.25,
      }),
    ])
    const supportLine = supportBot.lines[0]!
    expect(supportLine.optimisationSavings).toBeGreaterThan(supportLine.currentCost * 0.9)
    const largeWarning = supportLine.warnings.find((w) => w.code === 'large-savings')
    expect(largeWarning).toBeDefined()
    expect(largeWarning?.message).toMatch(/quality evaluation/i)

    // 30% optimisation savings case: gpt-6.2-sol restricted to openai, no routing, 60% batchable (60% * 50% = 30%).
    const thirtyPercent = calculateEngine(
      [
        makeLine({
          provider: 'openai',
          modelId: 'gpt-6.2-sol',
          batchableShare: 0.6,
        }),
      ],
      {
        ...DEFAULT_ENGINE_CONFIG,
        restrictToProviders: ['openai'],
        easyRequestShareByTask: {
          ...DEFAULT_ENGINE_CONFIG.easyRequestShareByTask,
          chat: 0,
        },
      },
    )
    const thirtyLine = thirtyPercent.lines[0]!
    expect(thirtyLine.optimisationSavings / thirtyLine.currentCost).toBeCloseTo(0.3, 2)
    expect(thirtyLine.warnings.some((w) => w.code === 'large-savings')).toBe(false)
  })
})
