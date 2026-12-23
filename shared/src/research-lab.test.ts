import { describe, expect, it } from 'vitest'
import { RESEARCH_CITATIONS } from './research-citations.js'
import {
  analyzeFineTuningPayback,
  analyzeMultiTurnAndAgenticCost,
  analyzeRouterVsCascade,
  analyzeSelfHostingBreakEven,
} from './research-lab.js'

describe('research-lab deterministic economics & citations', () => {
  it('stores only valid HTTPS verified citation URLs with authors and caveats', () => {
    expect(RESEARCH_CITATIONS.length).toBeGreaterThanOrEqual(12)
    for (const cite of RESEARCH_CITATIONS) {
      expect(new URL(cite.url).protocol).toBe('https:')
      expect(cite.authors.length).toBeGreaterThan(3)
      expect(cite.caveat.length).toBeGreaterThan(10)
    }
  })

  it('computes exact FrugalGPT cascade break-even escalation ceiling and RouteLLM comparison', () => {
    // c_f = $0.01, c_s = $0.001, c_v = $0.0005  =>  e* = 1 - 0.0015 / 0.01 = 0.85
    const losingCascade = analyzeRouterVsCascade({
      monthlyRequests: 100_000,
      frontierCostPerRequest: 0.01,
      smallCostPerRequest: 0.001,
      routerSmallShare: 0.7,
      cascadeEscalationRate: 0.9,
      routerOverheadPer1kReqUsd: 0.2,
      verifierOverheadPer1kReqUsd: 0.5,
    })
    expect(losingCascade.breakEvenEscalationRate).toBeCloseTo(0.85, 4)
    expect(losingCascade.cascadeBeatsFrontier).toBe(false)
    expect(losingCascade.winner).toBe('router')

    const winningCascade = analyzeRouterVsCascade({
      monthlyRequests: 100_000,
      frontierCostPerRequest: 0.01,
      smallCostPerRequest: 0.001,
      routerSmallShare: 0.5,
      cascadeEscalationRate: 0.15,
      routerOverheadPer1kReqUsd: 0.2,
      verifierOverheadPer1kReqUsd: 0.5,
    })
    expect(winningCascade.cascadeBeatsFrontier).toBe(true)
    expect(winningCascade.winner).toBe('cascade')
  })

  it('models multi-turn quadratic explosion, RadixAttention caching savings, retries, and reasoning multiplier', () => {
    const res = analyzeMultiTurnAndAgenticCost({
      conversationsPerMonth: 1_000,
      turns: 20,
      staticPrefixTokens: 1_000,
      avgUserTokensPerTurn: 200,
      avgAssistantTokensPerTurn: 300,
      inputPerMillion: 2,
      cacheReadPerMillion: 0.1,
      outputPerMillion: 10,
      retryProbability: 0.2,
      maxRetries: 2,
      reasoningMultiplier: 3,
      reasoningBudgetCapFactor: 0.5,
    })
    expect(res.quadraticOverheadRatio).toBeGreaterThan(2)
    expect(res.prefixCachedMonthlyUsd).toBeLessThan(res.uncachedMonthlyUsd)
    expect(res.retryOverheadMonthlyUsd).toBeGreaterThan(0)
    expect(res.reasoningOverheadMonthlyUsd).toBeGreaterThan(0)
    expect(res.budgetCappedMonthlyUsd).toBeLessThan(res.prefixCachedMonthlyUsd)
    expect(res.curve.length).toBeGreaterThanOrEqual(4)
  })

  it('captures Utilization Tax and exact break-even volume for self-hosted GPU clusters', () => {
    // 8 * $3 * 730 = $17,520 raw; * 1.15 ops = $20,148/mo
    // At $5/1M API blended => break-even = 20148 / 5 * 1M = 4.0296B tokens/mo
    const res = analyzeSelfHostingBreakEven({
      gpuCount: 8,
      hourlyRatePerGpuUsd: 3,
      mlopsOverheadFraction: 0.15,
      sustainedTokensPerSecond: 2_500,
      utilizationFraction: 0.25,
      monthlyWorkloadTokens: 1_000_000_000,
      blendedApiPerMillionUsd: 5,
    })
    expect(res.monthlyGpuCostUsd).toBeCloseTo(17_520, 2)
    expect(res.monthlyFullyLoadedCostUsd).toBeCloseTo(20_148, 2)
    expect(res.utilizationPenaltyMultiple).toBe(4)
    expect(res.breakEvenTokensPerMonth).toBeCloseTo(4_029_600_000, -3)
    expect(res.selfHostingWinsAtVolume).toBe(false)
  })

  it('calculates fine-tuning/distillation payback period and 6-month viability flag', () => {
    // API: 150 * $15 = $2,250; FT: 150 * $4 = $600; saving = $1,650/mo; $6,000 / $1,650 = 3.64 mo
    const fast = analyzeFineTuningPayback({
      upfrontTrainingCostUsd: 6_000,
      monthlyTokensMillions: 150,
      apiBlendedPerMillionUsd: 15,
      fineTunedBlendedPerMillionUsd: 4,
    })
    expect(fast.monthlyNetSavingUsd).toBeCloseTo(1_650, 2)
    expect(fast.paybackMonths).toBeCloseTo(3.64, 2)
    expect(fast.viableWithinSixMonths).toBe(true)

    const slow = analyzeFineTuningPayback({
      upfrontTrainingCostUsd: 20_000,
      monthlyTokensMillions: 100,
      apiBlendedPerMillionUsd: 2,
      fineTunedBlendedPerMillionUsd: 1,
    })
    // $20,000 / (100M * ($2 - $1)/1M) = $20,000 / $100 = 200 months
    expect(slow.paybackMonths).toBe(200)
    expect(slow.viableWithinSixMonths).toBe(false)
  })
})
