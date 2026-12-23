import { describe, expect, it } from 'vitest'
import { buildDecisionReport } from './decision-report.js'
import { calculateCachingLever } from './engine/caching.js'
import { DEFAULT_ENGINE_CONFIG } from './engine/config.js'
import { calculateCurrentCost, isModelEligibleForRecommendation } from './engine/current-cost.js'
import { calculateEngine } from './engine/engine.js'
import { runSampleEvaluation } from './engine/evaluation.js'
import { buildCostForecast } from './engine/forecast.js'
import { simulateCostScenarios } from './engine/scenarios.js'
import { diffPricingCatalog } from './pricing-workflow.js'
import { createPricingSnapshot, getDeploymentsForModelFamily, modelPricing } from './pricing.js'
import { checkModelCapabilityCompatibility, computeParetoFrontierIds } from './suitability.js'
import type { WorkloadLine } from './workload.js'

function baseLine(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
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

describe('expanded multi-host catalog & pricing intelligence', () => {
  it('separates model creator from hosting provider across DeepSeek V4.1 Flash deployments', () => {
    const deepSeekV4Deployments = getDeploymentsForModelFamily('DeepSeek V4', 'deepseek')
    const hosts = new Set(deepSeekV4Deployments.map((item) => item.provider))
    expect(hosts.has('deepseek')).toBe(true)
    expect(hosts.has('together')).toBe(true)
    expect(hosts.has('fireworks')).toBe(true)
  })

  it('applies regional multipliers strictly when matching dataResidency is requested', () => {
    const togetherGlobal = baseLine({
      provider: 'together',
      modelId: 'deepseek-ai/DeepSeek-V4.1-Flash',
      requestsPerMonth: 1_000_000,
      averageInputTokens: 1_000,
      averageOutputTokens: 0,
      dataResidency: 'any',
    })
    const togetherUsOnly = { ...togetherGlobal, dataResidency: 'us-only' as const }

    // 1M * 1000 * $0.30/1M = $300 global; US-only = 1.25x = $375
    expect(calculateCurrentCost(togetherGlobal)).toBeCloseTo(300, 6)
    expect(calculateCurrentCost(togetherUsOnly)).toBeCloseTo(375, 6)

    const fireworksGlobal = baseLine({
      provider: 'fireworks',
      modelId: 'accounts/fireworks/models/deepseek-v4-1-flash',
      requestsPerMonth: 1_000_000,
      averageInputTokens: 1_000,
      averageOutputTokens: 0,
      dataResidency: 'any',
    })
    const fireworksUsOnly = { ...fireworksGlobal, dataResidency: 'us-only' as const }
    expect(calculateCurrentCost(fireworksGlobal)).toBeCloseTo(300, 6)
    expect(calculateCurrentCost(fireworksUsOnly)).toBeCloseTo(450, 6)
  })

  it('excludes expired, future-dated, and unverified prices by default', () => {
    const active = modelPricing.find((m) => m.modelId === 'gpt-6-luna')!
    expect(
      isModelEligibleForRecommendation(
        { ...active, effectiveUntil: '2026-01-01' },
        { ...DEFAULT_ENGINE_CONFIG, asOfDate: '2026-12-23' },
      ),
    ).toBe(false)
    expect(
      isModelEligibleForRecommendation(
        { ...active, effectiveFrom: '2027-06-01' },
        { ...DEFAULT_ENGINE_CONFIG, asOfDate: '2026-12-23' },
      ),
    ).toBe(false)

    const unverified = modelPricing.find((m) => m.modelId === 'grok-4.7')!
    expect(isModelEligibleForRecommendation(unverified, DEFAULT_ENGINE_CONFIG)).toBe(false)
    expect(
      isModelEligibleForRecommendation(unverified, {
        ...DEFAULT_ENGINE_CONFIG,
        includeUnverified: true,
      }),
    ).toBe(true)
  })

  it('decouples cacheHitRateOverride from repeatedPrefixShare and clamps negative cache savings to zero', () => {
    const line = baseLine({
      modelId: 'gpt-6.2-sol',
      repeatedPrefixShare: 0.5,
      cacheHitRateOverride: 0,
    })
    // Hit rate 0%: every repeated token pays 1.25x write price ($2.50 vs $2.00 standard), so saving must be 0.
    const outcome = calculateCachingLever(line, 'gpt-6.2-sol', 100, DEFAULT_ENGINE_CONFIG)
    expect(outcome.savings).toBe(0)
    expect(outcome.costAfterCaching).toBe(100)
  })

  it('diffs proposed pricing updates without auto-publishing and holds unusual or low-confidence changes', () => {
    const proposal = diffPricingCatalog(
      modelPricing,
      [
        {
          provider: 'openai',
          modelId: 'gpt-6.2-sol',
          inputPerMillion: 5, // +150% jump -> unusual change
          outputPerMillion: 10,
          sourceUrl: 'https://developers.openai.com/api/docs/pricing',
          checkedOn: '2026-12-23',
          extractionConfidence: 'high',
        },
        {
          provider: 'openai',
          modelId: 'gpt-future-9',
          inputPerMillion: 1,
          outputPerMillion: 4,
          sourceUrl: 'https://developers.openai.com/api/docs/pricing',
          checkedOn: '2026-12-23',
          extractionConfidence: 'low',
        },
      ],
      { proposedAt: '2026-12-23T00:00:00.000Z' },
    )

    expect(proposal.autoPublishAllowed).toBe(false)
    expect(proposal.requiresHumanReview).toBe(true)
    expect(proposal.summary.newModels).toBe(1)
    expect(proposal.summary.priceChanges).toBeGreaterThanOrEqual(1)
    expect(proposal.summary.heldCount).toBeGreaterThanOrEqual(2)
  })
})

describe('hard capability constraints, Pareto frontier, scenarios, forecast & decision report', () => {
  it('enforces embedding/chat isolation and EU-only data residency hard constraints', () => {
    const embedModel = modelPricing.find((m) => m.modelId === 'embed-5-fast')!
    const chatModel = modelPricing.find((m) => m.modelId === 'gpt-6-luna')!
    const mistralModel = modelPricing.find((m) => m.modelId === 'mistral-large-4-0')!

    expect(
      checkModelCapabilityCompatibility(embedModel, baseLine({ category: 'customer-support' }))
        .compatible,
    ).toBe(false)
    expect(
      checkModelCapabilityCompatibility(embedModel, baseLine({ category: 'embeddings' }))
        .compatible,
    ).toBe(true)
    expect(
      checkModelCapabilityCompatibility(chatModel, baseLine({ category: 'embeddings' })).compatible,
    ).toBe(false)

    expect(
      checkModelCapabilityCompatibility(chatModel, baseLine({ dataResidency: 'eu-only' }))
        .compatible,
    ).toBe(false)
    expect(
      checkModelCapabilityCompatibility(mistralModel, baseLine({ dataResidency: 'eu-only' }))
        .compatible,
    ).toBe(true)
  })

  it('computes non-dominated Pareto frontier candidates accurately', () => {
    const ids = computeParetoFrontierIds([
      { modelId: 'cheap-slow-small', finalCost: 10, tier: 'small', latencyClass: 'medium' },
      { modelId: 'dominated-small', finalCost: 20, tier: 'small', latencyClass: 'medium' },
      { modelId: 'frontier-high', finalCost: 100, tier: 'frontier', latencyClass: 'high' },
    ])
    expect(ids.has('cheap-slow-small')).toBe(true)
    expect(ids.has('frontier-high')).toBe(true)
    expect(ids.has('dominated-small')).toBe(false)
  })

  it('simulates all 6 strategies independently and preserves negative delta when quality-first costs more', () => {
    const line = baseLine({ provider: 'mistral', modelId: 'mistral-small-4-0-26-03' })
    const scenarios = simulateCostScenarios([line], DEFAULT_ENGINE_CONFIG)
    expect(scenarios.map((s) => s.id)).toEqual([
      'current',
      'cheapest-viable',
      'balanced',
      'quality-first',
      'latency-first',
      'custom',
    ])
    const qualityFirst = scenarios.find((s) => s.id === 'quality-first')!
    const cheapest = scenarios.find((s) => s.id === 'cheapest-viable')!
    expect(qualityFirst.monthlyCost).toBeGreaterThanOrEqual(cheapest.monthlyCost)
  })

  it('projects 0/3/6/12-month forecast bands deterministically', () => {
    const forecast = buildCostForecast({
      currentMonthly: 1000,
      optimisedMonthly: 400,
      monthlyGrowthRate: 0.1,
    })
    expect(forecast.horizons.map((h) => h.month)).toEqual([0, 3, 6, 12])
    const m12 = forecast.horizons[3]!
    expect(m12.conservativeOptimisedMonthly).toBeGreaterThan(m12.expectedOptimisedMonthly)
    expect(m12.optimisticOptimisedMonthly).toBeLessThan(m12.expectedOptimisedMonthly)
    expect(m12.cumulativeSavingsExpected).toBeGreaterThan(0)
  })

  it('gates optional live evaluation behind explicit userConsent and configured client', async () => {
    const withoutConsent = await runSampleEvaluation(
      {
        userConsent: false,
        candidateModelIds: ['gpt-6-luna'],
        samples: [{ id: 's1', prompt: 'Hello' }],
      },
      null,
    )
    expect(withoutConsent.executed).toBe(false)

    const withFakeClient = await runSampleEvaluation(
      {
        userConsent: true,
        candidateModelIds: ['gpt-6-luna'],
        samples: [{ id: 's1', prompt: 'Classify', expectedJsonSchemaKeys: ['label'] }],
      },
      {
        runSample: async () => ({
          latencyMs: 120,
          inputTokens: 50,
          outputTokens: 10,
          estimatedCostUsd: 0.0001,
          text: '{"label":"billing"}',
        }),
      },
    )
    expect(withFakeClient.executed).toBe(true)
    expect(withFakeClient.results[0]?.structuredOutputValid).toBe(true)
  })

  it('builds a reproducible 12-section decision report retaining pricing evidence and theoretical separation', () => {
    const line = baseLine({ name: 'Customer support chat', category: 'customer-support' })
    const result = calculateEngine([line], DEFAULT_ENGINE_CONFIG)
    const snapshot = createPricingSnapshot('2026-12-23')
    const report = buildDecisionReport([line], result, {
      snapshot,
      generatedAt: '2026-12-23T12:00:00.000Z',
    })

    expect(report.pricingSnapshot.version).toBe(snapshot.version)
    expect(report.executiveSummary.workloadsAnalyzed).toBe(1)
    expect(report.executiveSummary.currentMonthlySpend).toBe(result.totals.currentMonthly)
    expect(report.pricingEvidence.length).toBeGreaterThan(0)
    expect(report.scenarios.length).toBe(6)
    expect(report.forecast.horizons.length).toBe(4)
    expect(
      report.optimizationOpportunities
        .filter((item) => item.theoreticalOnly)
        .every((item) => item.expectedMonthlySaving === 0),
    ).toBe(true)
    expect(report.confidenceAndLimitations.unverifiedOrExcluded.length).toBeGreaterThan(0)
    expect(report.actionPlan.length).toBeGreaterThan(0)
    // Simple plain-English receipt reconciles exactly from currentMonthly -> optimisedMonthly.
    expect(report.simpleBreakdown.receipt.length).toBe(5)
    expect(report.simpleBreakdown.receipt.at(-1)?.remainingBalance).toBe(
      result.totals.optimisedMonthly,
    )
    expect(report.simpleBreakdown.researchChecks.length).toBeGreaterThanOrEqual(5)
    expect(report.simpleBreakdown.headlineVerdict.length).toBeGreaterThan(20)
  })
})
