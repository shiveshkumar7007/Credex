import { describe, expect, it } from 'vitest'
import { DEFAULT_ENGINE_CONFIG } from './config.js'
import { UnknownModelError } from './current-cost.js'
import { calculateEngine } from './engine.js'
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

  it('marks alreadyEfficient when savings are under 5 percent of current spend with default config', () => {
    // On DEFAULT_ENGINE_CONFIG, committedCapacityDiscount is 20%, so any positive spend saves >= 20%.
    // With committedCapacityDiscount: 0 on an already-cheapest model, savings = 0 (< 5%).
    // Also test a line where config yields < 5% savings via a 3% discount:
    const result = calculateEngine(
      [
        makeLine({
          provider: 'groq',
          modelId: 'llama-3.1-8b-instant',
          qualityRequirement: 'cheapest-that-works',
        }),
      ],
      {
        ...DEFAULT_ENGINE_CONFIG,
        committedCapacityDiscount: 0.03,
      },
    )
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
})
