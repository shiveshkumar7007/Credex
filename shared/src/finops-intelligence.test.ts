import { describe, expect, it } from 'vitest'
import { buildDecisionReport } from './decision-report.js'
import { analyzeCacheBreakEven } from './engine/cache-breakeven.js'
import { buildTokenLifecycleBreakdown, detectContextCliffs } from './engine/cliff-detector.js'
import { DEFAULT_ENGINE_CONFIG } from './engine/config.js'
import { calculateEngine } from './engine/engine.js'
import { compareGatewayOverhead } from './engine/gateway-comparison.js'
import { formatReportAsCsv, formatReportAsMarkdown } from './report-export.js'
import type { WorkloadLine } from './workload.js'

function makeLine(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    provider: 'openai',
    modelId: 'gpt-6.2-sol',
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
    ...overrides,
  }
}

describe('FinOps intelligence modules', () => {
  it('computes exact prompt-caching break-even hit rate for OpenAI 1.25x writes and 0.05x reads', () => {
    // 0.10*h + 2.50*(1-h) = 2.00  =>  2.40*h = 0.50  =>  h* = 0.50 / 2.40 = 0.208333...
    const analysis = analyzeCacheBreakEven(makeLine(), 'gpt-6.2-sol', DEFAULT_ENGINE_CONFIG)
    expect(analysis.supported).toBe(true)
    expect(analysis.breakEvenHitRate).toBeCloseTo(0.2083, 4)
    expect(analysis.viableAtActiveHitRate).toBe(true)
    expect(analysis.sensitivityCurve[0]?.isNetPositive).toBe(false)
    expect(analysis.sensitivityCurve.at(-1)?.isNetPositive).toBe(true)
  })

  it('flags explicit hourly storage unviability at low volume for gemini-2.5-flash-lite', () => {
    const lowVolume = makeLine({
      provider: 'google',
      modelId: 'gemini-2.5-flash-lite',
      requestsPerMonth: 100,
      averageInputTokens: 10_000,
      repeatedPrefixShare: 0.8,
    })
    const analysis = analyzeCacheBreakEven(
      lowVolume,
      'gemini-2.5-flash-lite',
      DEFAULT_ENGINE_CONFIG,
    )
    expect(analysis.explicitStorageCostPerMonth).toBeGreaterThan(0)
    expect(analysis.breakEvenHitRate).toBeNull()
    expect(analysis.viableAtActiveHitRate).toBe(false)
    expect(analysis.minMonthlyRequestsForStorage).toBeGreaterThan(100)
  })

  it('computes gateway overhead comparison and self-hosting break-even spend accurately', () => {
    // $50 / 0.055 = $909.09/mo break-even
    const lowSpend = compareGatewayOverhead({
      monthlyTokenSpend: 400,
      managedFeePercent: 5.5,
      selfHostedInfraMonthlyUsd: 50,
    })
    expect(lowSpend.breakEvenMonthlySpendForSelfHosting).toBeCloseTo(909.09, 2)
    expect(lowSpend.recommendedArchitecture).toBe('direct')

    const highSpend = compareGatewayOverhead({
      monthlyTokenSpend: 5_000,
      managedFeePercent: 5.5,
      selfHostedInfraMonthlyUsd: 50,
    })
    expect(highSpend.recommendedArchitecture).toBe('self-hosted-proxy')
  })

  it('detects approaching and exceeded long-context pricing cliffs', () => {
    const alerts = detectContextCliffs([
      makeLine({
        provider: 'anthropic',
        modelId: 'claude-haiku-5-5',
        averageInputTokens: 90_000,
      }),
      makeLine({
        provider: 'openai',
        modelId: 'gpt-6-luna',
        averageInputTokens: 300_000,
      }),
      makeLine({
        provider: 'openai',
        modelId: 'gpt-6-luna',
        averageInputTokens: 5_000,
      }),
    ])
    expect(alerts.length).toBe(2)
    expect(alerts[0]?.status).toBe('approaching')
    expect(alerts[0]?.rateJumpMultiplier).toBe(5)
    expect(alerts[1]?.status).toBe('exceeded')
    expect(alerts[1]?.rateJumpMultiplier).toBe(2)
  })

  it('disaggregates token lifecycle costs consistently across input, cache, output, and batch', () => {
    const breakdown = buildTokenLifecycleBreakdown(makeLine(), 'gpt-6.2-sol', DEFAULT_ENGINE_CONFIG)
    expect(breakdown.uncachedInputCost).toBeGreaterThan(0)
    expect(breakdown.cachedReadCost).toBeGreaterThan(0)
    expect(breakdown.cacheWriteCost).toBeGreaterThan(0)
    expect(breakdown.outputCost).toBeGreaterThan(0)
    expect(breakdown.batchDiscountApplied).toBeGreaterThan(0)
    expect(breakdown.monthlyTotalWithBatch).toBeLessThan(breakdown.monthlyTotalRealTime)
  })

  it('neutralizes CSV formula injection (CWE-1236) and renders clean Markdown summary', () => {
    const line = makeLine({ name: '=cmd|"/C calc"!A0' })
    const result = calculateEngine([line], DEFAULT_ENGINE_CONFIG)
    const decision = buildDecisionReport([line], result, {
      generatedAt: '2026-12-23T00:00:00.000Z',
    })
    const csv = formatReportAsCsv([line], result, decision)
    expect(csv).toContain("'=cmd|")
    expect(csv).toContain('TOTAL')

    const md = formatReportAsMarkdown([line], result, decision)
    expect(md).toContain('# TokenLedger Cost Optimization Summary')
    expect(md).toContain('Prioritized next steps')
  })
})
