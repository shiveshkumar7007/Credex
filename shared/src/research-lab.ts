export interface RouterVsCascadeResult {
  monthlyRequests: number
  directFrontierMonthly: number
  directSmallMonthly: number
  routerMonthly: number
  cascadeMonthly: number
  routerSavingVsFrontier: number
  cascadeSavingVsFrontier: number
  /**
   * FrugalGPT / AutoMix ceiling: if escalationRate > breakEvenEscalationRate,
   * calling the small model first + escalating LOSES money vs calling frontier directly.
   */
  breakEvenEscalationRate: number | null
  /**
   * RouteLLM binary router floor: small-traffic share required to offset router overhead.
   */
  breakEvenRouterSmallShare: number | null
  cascadeBeatsFrontier: boolean
  routerBeatsCascade: boolean
  winner: 'direct-frontier' | 'router' | 'cascade'
  explanation: string
}

function roundCents(value: number): number {
  return Number(value.toFixed(2))
}

/**
 * Deterministic FrugalGPT / RouteLLM / AutoMix economic comparison:
 * - Direct frontier: N * c_f
 * - Binary router (RouteLLM / HybridLLM / Not Diamond): N * (p * c_s + (1-p) * c_f + c_r)
 * - Sequential cascade (FrugalGPT / AutoMix): N * (c_s + c_v + e * c_f)
 */
export function analyzeRouterVsCascade(input: {
  monthlyRequests: number
  frontierCostPerRequest: number
  smallCostPerRequest: number
  routerSmallShare: number
  cascadeEscalationRate: number
  routerOverheadPer1kReqUsd?: number
  verifierOverheadPer1kReqUsd?: number
}): RouterVsCascadeResult {
  const n = Math.max(0, input.monthlyRequests)
  const cf = Math.max(0, input.frontierCostPerRequest)
  const cs = Math.max(0, input.smallCostPerRequest)
  const p = Math.max(0, Math.min(1, input.routerSmallShare))
  const e = Math.max(0, Math.min(1, input.cascadeEscalationRate))
  const cr = Math.max(0, input.routerOverheadPer1kReqUsd ?? 0.2) / 1000
  const cv = Math.max(0, input.verifierOverheadPer1kReqUsd ?? 0.5) / 1000

  const directFrontierMonthly = n * cf
  const directSmallMonthly = n * cs
  const routerMonthly = n * (p * cs + (1 - p) * cf + cr)
  const cascadeMonthly = n * (cs + cv + e * cf)

  const breakEvenEscalationRate = cf > 0 ? Math.max(0, Math.min(1, 1 - (cs + cv) / cf)) : null
  const breakEvenRouterSmallShare = cf > cs ? Math.max(0, Math.min(1, cr / (cf - cs))) : null

  const cascadeBeatsFrontier = cascadeMonthly < directFrontierMonthly
  const routerBeatsCascade = routerMonthly < cascadeMonthly

  const winner: RouterVsCascadeResult['winner'] =
    directFrontierMonthly <= routerMonthly && directFrontierMonthly <= cascadeMonthly
      ? 'direct-frontier'
      : routerMonthly <= cascadeMonthly
        ? 'router'
        : 'cascade'

  const explanation =
    cf <= cs
      ? 'Small model is not cheaper than frontier for this workload; skip routing and cascading.'
      : !cascadeBeatsFrontier
        ? `At ${(e * 100).toFixed(0)}% escalation, cascading LOSES ${roundCents(cascadeMonthly - directFrontierMonthly).toFixed(2)}/mo vs direct frontier (ceiling is ${((breakEvenEscalationRate ?? 0) * 100).toFixed(1)}%).`
        : routerBeatsCascade
          ? `Binary router saves $${roundCents(cascadeMonthly - routerMonthly).toFixed(2)}/mo vs cascading by avoiding wasted double-calls on escalated traffic.`
          : `Cascade saves $${roundCents(routerMonthly - cascadeMonthly).toFixed(2)}/mo vs binary routing when easy queries pass verification cleanly.`

  return {
    monthlyRequests: n,
    directFrontierMonthly: roundCents(directFrontierMonthly),
    directSmallMonthly: roundCents(directSmallMonthly),
    routerMonthly: roundCents(routerMonthly),
    cascadeMonthly: roundCents(cascadeMonthly),
    routerSavingVsFrontier: roundCents(directFrontierMonthly - routerMonthly),
    cascadeSavingVsFrontier: roundCents(directFrontierMonthly - cascadeMonthly),
    breakEvenEscalationRate:
      breakEvenEscalationRate === null ? null : Number(breakEvenEscalationRate.toFixed(4)),
    breakEvenRouterSmallShare:
      breakEvenRouterSmallShare === null ? null : Number(breakEvenRouterSmallShare.toFixed(4)),
    cascadeBeatsFrontier,
    routerBeatsCascade,
    winner,
    explanation,
  }
}

export interface MultiTurnCurvePoint {
  turn: number
  uncachedInputTokens: number
  cachedReadTokens: number
  uncachedMonthlyUsd: number
  cachedMonthlyUsd: number
}

export interface MultiTurnAgenticResult {
  turns: number
  conversationsPerMonth: number
  expectedAttemptsPerTurn: number
  reasoningMultiplier: number
  totalInputTokensUncached: number
  totalOutputTokensWithReasoning: number
  uncachedMonthlyUsd: number
  prefixCachedMonthlyUsd: number
  cachingSavingsMonthlyUsd: number
  quadraticOverheadRatio: number
  reasoningOverheadMonthlyUsd: number
  retryOverheadMonthlyUsd: number
  budgetCappedMonthlyUsd: number
  curve: MultiTurnCurvePoint[]
}

/**
 * Exact closed-form O(N^2) multi-turn conversation & agentic loop model:
 * - Turn t resends staticPrefix (system prompt + tool defs) + all prior turns (t-1)*(U + A) + new user turn U.
 * - With RadixAttention / Prompt Caching, prior history pays cacheRead rate while only new delta pays standard input.
 * - Models bounded retry amplification sum_{k=0..maxRetries} r^k = (1 - r^(M+1)) / (1 - r).
 * - Models reasoning/thinking output multipliers (TALE / s1 budget forcing).
 */
export function analyzeMultiTurnAndAgenticCost(input: {
  conversationsPerMonth: number
  turns: number
  staticPrefixTokens: number
  avgUserTokensPerTurn: number
  avgAssistantTokensPerTurn: number
  inputPerMillion: number
  cacheReadPerMillion: number
  outputPerMillion: number
  retryProbability?: number
  maxRetries?: number
  reasoningMultiplier?: number
  reasoningBudgetCapFactor?: number
}): MultiTurnAgenticResult {
  const convos = Math.max(0, input.conversationsPerMonth)
  const N = Math.max(1, Math.min(100, Math.round(input.turns)))
  const P = Math.max(0, input.staticPrefixTokens)
  const U = Math.max(0, input.avgUserTokensPerTurn)
  const A = Math.max(0, input.avgAssistantTokensPerTurn)
  const r = Math.max(0, Math.min(0.9, input.retryProbability ?? 0))
  const maxRetries = Math.max(0, Math.min(10, Math.round(input.maxRetries ?? 2)))
  const reasoningMult = Math.max(1, Math.min(20, input.reasoningMultiplier ?? 1))
  const capFactor = Math.max(0.1, Math.min(1, input.reasoningBudgetCapFactor ?? 0.6))

  const expectedAttemptsPerTurn = r === 0 ? 1 : (1 - Math.pow(r, maxRetries + 1)) / (1 - r)

  const outTokensBasePerConvo = N * A
  const outTokensWithReasoningPerConvo = outTokensBasePerConvo * reasoningMult

  let cumHistory = 0
  let totalInputNoCache = 0
  let totalCachedRead = 0
  let totalFreshDelta = 0
  const curve: MultiTurnCurvePoint[] = []

  for (let t = 1; t <= N; t += 1) {
    const turnInput = P + cumHistory + U
    totalInputNoCache += turnInput
    if (t === 1) {
      totalFreshDelta += turnInput
    } else {
      totalCachedRead += P + cumHistory
      totalFreshDelta += U
    }
    cumHistory += U + A * reasoningMult

    if (
      t === 1 ||
      t === Math.ceil(N * 0.25) ||
      t === Math.ceil(N * 0.5) ||
      t === Math.ceil(N * 0.75) ||
      t === N
    ) {
      const uUsd = convos * (totalInputNoCache * (input.inputPerMillion / 1_000_000))
      const cUsd =
        convos *
        (totalFreshDelta * (input.inputPerMillion / 1_000_000) +
          totalCachedRead * (input.cacheReadPerMillion / 1_000_000))
      curve.push({
        turn: t,
        uncachedInputTokens: Math.round(totalInputNoCache),
        cachedReadTokens: Math.round(totalCachedRead),
        uncachedMonthlyUsd: roundCents(uUsd),
        cachedMonthlyUsd: roundCents(cUsd),
      })
    }
  }

  const baseInputCostNoCache = totalInputNoCache * (input.inputPerMillion / 1_000_000)
  const baseInputCostCached =
    totalFreshDelta * (input.inputPerMillion / 1_000_000) +
    totalCachedRead * (input.cacheReadPerMillion / 1_000_000)
  const baseOutputCost = outTokensBasePerConvo * (input.outputPerMillion / 1_000_000)
  const reasoningOutputCost = outTokensWithReasoningPerConvo * (input.outputPerMillion / 1_000_000)

  const uncachedNoRetry = convos * (baseInputCostNoCache + reasoningOutputCost)
  const cachedNoRetry = convos * (baseInputCostCached + reasoningOutputCost)

  const uncachedMonthlyUsd = uncachedNoRetry * expectedAttemptsPerTurn
  const prefixCachedMonthlyUsd = cachedNoRetry * expectedAttemptsPerTurn
  const retryOverheadMonthlyUsd = prefixCachedMonthlyUsd - cachedNoRetry
  const reasoningOverheadMonthlyUsd =
    convos * (reasoningOutputCost - baseOutputCost) * expectedAttemptsPerTurn

  const cappedOutputCost = baseOutputCost + (reasoningOutputCost - baseOutputCost) * capFactor
  const budgetCappedMonthlyUsd =
    convos * (baseInputCostCached + cappedOutputCost) * expectedAttemptsPerTurn

  const naiveLinearTokens = N * (P + U)
  const quadraticOverheadRatio =
    naiveLinearTokens > 0 ? Number((totalInputNoCache / naiveLinearTokens).toFixed(2)) : 1

  return {
    turns: N,
    conversationsPerMonth: convos,
    expectedAttemptsPerTurn: Number(expectedAttemptsPerTurn.toFixed(3)),
    reasoningMultiplier: reasoningMult,
    totalInputTokensUncached: Math.round(convos * totalInputNoCache * expectedAttemptsPerTurn),
    totalOutputTokensWithReasoning: Math.round(
      convos * outTokensWithReasoningPerConvo * expectedAttemptsPerTurn,
    ),
    uncachedMonthlyUsd: roundCents(uncachedMonthlyUsd),
    prefixCachedMonthlyUsd: roundCents(prefixCachedMonthlyUsd),
    cachingSavingsMonthlyUsd: roundCents(Math.max(0, uncachedMonthlyUsd - prefixCachedMonthlyUsd)),
    quadraticOverheadRatio,
    reasoningOverheadMonthlyUsd: roundCents(reasoningOverheadMonthlyUsd),
    retryOverheadMonthlyUsd: roundCents(retryOverheadMonthlyUsd),
    budgetCappedMonthlyUsd: roundCents(budgetCappedMonthlyUsd),
    curve,
  }
}

export interface SelfHostingBreakEvenResult {
  monthlyGpuCostUsd: number
  monthlyFullyLoadedCostUsd: number
  monthlyCapacityTokensAtUtilization: number
  effectiveSelfHostedPerMillionUsd: number | null
  blendedApiPerMillionUsd: number
  breakEvenTokensPerMonth: number | null
  utilizationPenaltyMultiple: number
  selfHostingWinsAtVolume: boolean
  currentApiMonthlyUsd: number
  deltaVsApiMonthlyUsd: number
  explanation: string
}

const SECONDS_PER_MONTH = 730 * 3600 // 2,628,000

/**
 * Dedicated GPU / vLLM self-hosting vs. Managed API break-even calculator.
 * Explicitly models the "Utilization Tax" because cloud GPUs bill by hour,
 * not by token.
 */
export function analyzeSelfHostingBreakEven(input: {
  gpuCount: number
  hourlyRatePerGpuUsd: number
  mlopsOverheadFraction?: number
  sustainedTokensPerSecond: number
  utilizationFraction: number
  monthlyWorkloadTokens: number
  blendedApiPerMillionUsd: number
}): SelfHostingBreakEvenResult {
  const gpus = Math.max(1, input.gpuCount)
  const rate = Math.max(0.1, input.hourlyRatePerGpuUsd)
  const overhead = Math.max(0, Math.min(2, input.mlopsOverheadFraction ?? 0.15))
  const tps = Math.max(1, input.sustainedTokensPerSecond)
  const util = Math.max(0.01, Math.min(1, input.utilizationFraction))
  const volume = Math.max(0, input.monthlyWorkloadTokens)
  const apiRate = Math.max(0.01, input.blendedApiPerMillionUsd)

  const monthlyGpuCostUsd = gpus * rate * 730
  const monthlyFullyLoadedCostUsd = monthlyGpuCostUsd * (1 + overhead)
  const monthlyCapacityTokensAtUtilization = tps * SECONDS_PER_MONTH * util
  const effectiveSelfHostedPerMillionUsd =
    monthlyCapacityTokensAtUtilization > 0
      ? monthlyFullyLoadedCostUsd / (monthlyCapacityTokensAtUtilization / 1_000_000)
      : null

  const currentApiMonthlyUsd = (volume / 1_000_000) * apiRate
  const breakEvenTokensPerMonth = (monthlyFullyLoadedCostUsd / apiRate) * 1_000_000
  const utilizationPenaltyMultiple = Number((1 / util).toFixed(2))
  const selfHostingWinsAtVolume = monthlyFullyLoadedCostUsd < currentApiMonthlyUsd

  const explanation = selfHostingWinsAtVolume
    ? `At ${(volume / 1_000_000_000).toFixed(2)}B tokens/mo, dedicated GPUs save $${roundCents(currentApiMonthlyUsd - monthlyFullyLoadedCostUsd).toFixed(2)}/mo vs API (assuming ${(util * 100).toFixed(0)}% sustained utilization).`
    : `Stay on serverless/managed APIs: need ${(breakEvenTokensPerMonth / 1_000_000_000).toFixed(2)}B tokens/mo to cover $${roundCents(monthlyFullyLoadedCostUsd).toLocaleString('en-US')}/mo fixed GPU + ops cost. At ${(util * 100).toFixed(0)}% utilization you pay a ${utilizationPenaltyMultiple}× idle tax.`

  return {
    monthlyGpuCostUsd: roundCents(monthlyGpuCostUsd),
    monthlyFullyLoadedCostUsd: roundCents(monthlyFullyLoadedCostUsd),
    monthlyCapacityTokensAtUtilization: Math.round(monthlyCapacityTokensAtUtilization),
    effectiveSelfHostedPerMillionUsd:
      effectiveSelfHostedPerMillionUsd === null
        ? null
        : Number(effectiveSelfHostedPerMillionUsd.toFixed(4)),
    blendedApiPerMillionUsd: apiRate,
    breakEvenTokensPerMonth: Math.round(breakEvenTokensPerMonth),
    utilizationPenaltyMultiple,
    selfHostingWinsAtVolume,
    currentApiMonthlyUsd: roundCents(currentApiMonthlyUsd),
    deltaVsApiMonthlyUsd: roundCents(currentApiMonthlyUsd - monthlyFullyLoadedCostUsd),
    explanation,
  }
}

export interface FineTuningPaybackResult {
  upfrontCostUsd: number
  monthlyApiCostUsd: number
  monthlyFineTunedCostUsd: number
  monthlyNetSavingUsd: number
  paybackMonths: number | null
  viableWithinSixMonths: boolean
  explanation: string
}

/**
 * Fine-tuning / distillation vs. heavy API prompting payback period calculator.
 * Accounts for upfront dataset/distillation/training costs, optional prompt-length
 * reduction (baking instructions into weights), and ongoing retraining/maintenance.
 */
export function analyzeFineTuningPayback(input: {
  upfrontTrainingCostUsd: number
  monthlyTokensMillions: number
  apiBlendedPerMillionUsd: number
  fineTunedBlendedPerMillionUsd: number
  promptCompressionFraction?: number
  monthlyMaintenanceUsd?: number
}): FineTuningPaybackResult {
  const cTrain = Math.max(0, input.upfrontTrainingCostUsd)
  const v = Math.max(0, input.monthlyTokensMillions)
  const pApi = Math.max(0, input.apiBlendedPerMillionUsd)
  const pFt = Math.max(0, input.fineTunedBlendedPerMillionUsd)
  const compression = Math.max(0, Math.min(0.8, input.promptCompressionFraction ?? 0))
  const maintenance = Math.max(0, input.monthlyMaintenanceUsd ?? 0)

  const monthlyApiCostUsd = v * pApi
  const effectiveFtTokens = v * (1 - compression)
  const monthlyFineTunedCostUsd = effectiveFtTokens * pFt + maintenance
  const monthlyNetSavingUsd = monthlyApiCostUsd - monthlyFineTunedCostUsd

  const paybackMonths =
    monthlyNetSavingUsd > 0 ? Number((cTrain / monthlyNetSavingUsd).toFixed(2)) : null
  const viableWithinSixMonths = paybackMonths !== null && paybackMonths <= 6

  const explanation =
    monthlyNetSavingUsd <= 0
      ? 'Fine-tuning does not reduce monthly run-rate at this volume/price gap; keep API prompting.'
      : paybackMonths !== null && paybackMonths <= 6
        ? `Pays back upfront $${cTrain.toLocaleString('en-US')} in ${paybackMonths} months (viable before typical base-model rotation cycles).`
        : `Long payback (${paybackMonths} months > 6 months): high risk that newer API models reduce rates before upfront training amortizes.`

  return {
    upfrontCostUsd: roundCents(cTrain),
    monthlyApiCostUsd: roundCents(monthlyApiCostUsd),
    monthlyFineTunedCostUsd: roundCents(monthlyFineTunedCostUsd),
    monthlyNetSavingUsd: roundCents(monthlyNetSavingUsd),
    paybackMonths,
    viableWithinSixMonths,
    explanation,
  }
}
