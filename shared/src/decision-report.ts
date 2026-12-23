import { analyzeCacheBreakEven } from './engine/cache-breakeven.js'
import { detectContextCliffs } from './engine/cliff-detector.js'
import { DEFAULT_ENGINE_CONFIG, type EngineConfig } from './engine/config.js'
import { buildCostForecast, type CostForecastResult } from './engine/forecast.js'
import { compareGatewayOverhead } from './engine/gateway-comparison.js'
import { simulateCostScenarios, type StrategyScenario } from './engine/scenarios.js'
import type { EngineResult } from './engine/types.js'
import {
  analyzeFineTuningPayback,
  analyzeMultiTurnAndAgenticCost,
  analyzeRouterVsCascade,
  analyzeSelfHostingBreakEven,
} from './research-lab.js'
import {
  PRICING_CATALOG_VERSION,
  createPricingSnapshot,
  modelPricing,
  type PricingEvidenceRecord,
  type PricingSnapshot,
} from './pricing.js'
import { getModelTier } from './tiers.js'
import type { WorkloadLine } from './workload.js'

export interface DecisionRoadmapItem {
  bucket: 'quick-win' | 'medium-effort' | 'architectural'
  order: number
  title: string
  workloadLabel: string
  expectedMonthlyImpact: number
  difficulty: 'low' | 'medium' | 'high'
  dependencies: string[]
  risks: string[]
  confidence: 'high' | 'medium' | 'low'
}

export interface DecisionOptimizationItem {
  lever: string
  workloadLabel: string
  whatIsInefficient: string
  whyItMatters: string
  proposedChange: string
  expectedMonthlySaving: number
  implementationDifficulty: 'low' | 'medium' | 'high'
  technicalRequirements: string[]
  risks: string[]
  confidence: 'high' | 'medium' | 'low'
  theoreticalOnly: boolean
}

export interface SavingsReceiptStep {
  step: number
  label: string
  plainExplanation: string
  effortTag:
    'Easy win' | 'Test quality first' | 'Async 24h jobs' | 'Engineering work' | 'Contract quote'
  savingAmount: number
  remainingBalance: number
  isAssumedDiscount: boolean
}

export interface ResearchCheckItem {
  id: string
  title: string
  status: 'worth-doing' | 'watch-out' | 'skip-for-now'
  verdictLabel: string
  simpleAnswer: string
  paperName: string
  paperUrl: string
}

export interface SimpleReportBreakdown {
  headlineVerdict: string
  inputCostShareNote: string
  receipt: SavingsReceiptStep[]
  researchChecks: ResearchCheckItem[]
  simpleNextSteps: string[]
}

export interface DecisionReport {
  catalogVersion: string
  generatedAt: string
  pricingSnapshot: PricingSnapshot
  simpleBreakdown: SimpleReportBreakdown
  executiveSummary: {
    currentMonthlySpend: number
    optimisedMonthlySpend: number
    monthlySavings: number
    annualSavings: number
    workloadsAnalyzed: number
    biggestOpportunityLabel: string
    biggestOpportunityAmount: number
    overallConfidence: 'high' | 'medium' | 'low'
  }
  currentStateAnalysis: {
    totalMonthlyRequests: number
    totalMonthlyInputTokens: number
    totalMonthlyOutputTokens: number
    providerMix: Array<{ provider: string; monthlyCost: number; sharePercent: number }>
    highestCostWorkload: { label: string; monthlyCost: number }
    mainCostDrivers: string[]
  }
  workloadBreakdown: Array<{
    index: number
    label: string
    purpose: string
    category: string
    currentModelId: string
    currentDisplayName: string
    recommendedModelId: string
    recommendedDisplayName: string
    requestsPerMonth: number
    inputTokensPerMonth: number
    outputTokensPerMonth: number
    currentCost: number
    finalCost: number
    monthlySavings: number
    costPerThousandRequests: number
    constraintsSummary: string[]
    confidence: 'high' | 'medium' | 'low'
  }>
  optimizationOpportunities: DecisionOptimizationItem[]
  modelComparison: Array<{
    workloadLabel: string
    currentModelId: string
    candidateModelId: string
    candidateDisplayName: string
    creator: string
    hostingProvider: string
    tier: string
    estimatedMonthlyCost: number
    contextWindowTokens: number | null
    latencyClass: string | null
    paretoOptimal: boolean
    tradeOff: string
    limitations: string[]
  }>
  scenarios: StrategyScenario[]
  forecast: CostForecastResult
  roadmap: DecisionRoadmapItem[]
  assumptionsAndMethodology: string[]
  pricingEvidence: PricingEvidenceRecord[]
  confidenceAndLimitations: {
    directlyCalculated: string[]
    officialSearchSummary: string[]
    userAssumptions: string[]
    qualitativeEstimates: string[]
    unverifiedOrExcluded: string[]
  }
  actionPlan: string[]
}

function roundCents(value: number): number {
  return Number(value.toFixed(2))
}

function getWorkloadLabel(line: WorkloadLine, index: number): string {
  return line.name?.trim() || `Workload ${index + 1} (${line.category ?? line.taskType})`
}

function getModelDisplayName(modelId: string): string {
  return modelPricing.find((item) => item.modelId === modelId)?.displayName ?? modelId
}

export function buildDecisionReport(
  workload: readonly WorkloadLine[],
  result: EngineResult,
  options: {
    config?: EngineConfig
    snapshot?: PricingSnapshot
    monthlyGrowthRate?: number
    monthlyTokenGrowthRate?: number
    generatedAt?: string
  } = {},
): DecisionReport {
  const config = options.config ?? DEFAULT_ENGINE_CONFIG
  const generatedAt = options.generatedAt ?? new Date().toISOString()
  const pricingSnapshot = options.snapshot ?? createPricingSnapshot(generatedAt.slice(0, 10))

  const totalMonthlyRequests = workload.reduce((sum, line) => sum + line.requestsPerMonth, 0)
  const totalMonthlyInputTokens = workload.reduce(
    (sum, line) => sum + line.requestsPerMonth * line.averageInputTokens,
    0,
  )
  const totalMonthlyOutputTokens = workload.reduce(
    (sum, line) => sum + line.requestsPerMonth * line.averageOutputTokens,
    0,
  )

  const leverTotals: Array<[string, number]> = [
    ['Model substitution', result.totals.perLever.downgrade],
    ['Prompt caching', result.totals.perLever.caching],
    ['Batch processing', result.totals.perLever.batch],
    ['Small-tier routing', result.totals.perLever.routing],
    ['Committed capacity (assumed)', result.totals.perLever.committedCapacity],
  ]
  const biggestLever = [...leverTotals].sort((a, b) => b[1] - a[1])[0] ?? ['None', 0]

  const providerSpend = new Map<string, number>()
  result.lines.forEach((lineResult, idx) => {
    const provider = workload[idx]?.provider ?? 'unknown'
    providerSpend.set(provider, (providerSpend.get(provider) ?? 0) + lineResult.currentCost)
  })
  const providerMix = Array.from(providerSpend.entries())
    .map(([provider, monthlyCost]) => ({
      provider,
      monthlyCost: roundCents(monthlyCost),
      sharePercent:
        result.totals.currentMonthly > 0
          ? Number(((monthlyCost / result.totals.currentMonthly) * 100).toFixed(1))
          : 0,
    }))
    .sort((a, b) => b.monthlyCost - a.monthlyCost)

  let highestCostIdx = 0
  result.lines.forEach((lineResult, idx) => {
    if (lineResult.currentCost > (result.lines[highestCostIdx]?.currentCost ?? -1)) {
      highestCostIdx = idx
    }
  })

  const workloadBreakdown = result.lines.map((lineResult, index) => {
    const line = workload[index]
    const label = line ? getWorkloadLabel(line, index) : `Workload ${index + 1}`
    const constraintsSummary: string[] = []
    if (line?.requiredContextTokens) {
      constraintsSummary.push(`Context >= ${line.requiredContextTokens.toLocaleString('en-US')}`)
    }
    if (line?.requiresStructuredOutput) constraintsSummary.push('Structured JSON required')
    if (line?.requiresFunctionCalling) constraintsSummary.push('Tool/function calling required')
    if (line?.requiresReasoning) constraintsSummary.push('Reasoning required')
    if (line?.requiresStreaming) constraintsSummary.push('Streaming required')
    if (line?.dataResidency && line.dataResidency !== 'any') {
      constraintsSummary.push(`Residency: ${line.dataResidency}`)
    }
    if (line?.maxLatencyMs) constraintsSummary.push(`Latency <= ${line.maxLatencyMs}ms`)

    const reqs = line?.requestsPerMonth ?? 0
    return {
      index: index + 1,
      label,
      purpose: line?.purpose ?? line?.taskType ?? 'General LLM inference',
      category: line?.category ?? line?.taskType ?? 'chat',
      currentModelId: lineResult.currentModelId,
      currentDisplayName: getModelDisplayName(lineResult.currentModelId),
      recommendedModelId: lineResult.recommendedModelId,
      recommendedDisplayName: getModelDisplayName(lineResult.recommendedModelId),
      requestsPerMonth: reqs,
      inputTokensPerMonth: reqs * (line?.averageInputTokens ?? 0),
      outputTokensPerMonth: reqs * (line?.averageOutputTokens ?? 0),
      currentCost: lineResult.currentCost,
      finalCost: lineResult.finalCost,
      monthlySavings: roundCents(lineResult.optimisationSavings + lineResult.meterlineSavings),
      costPerThousandRequests:
        lineResult.costPerThousandRequests ??
        (reqs > 0 ? Number(((lineResult.finalCost / reqs) * 1000).toFixed(4)) : 0),
      constraintsSummary,
      confidence: lineResult.confidence ?? 'medium',
    }
  })

  const optimizationOpportunities: DecisionOptimizationItem[] = []
  result.lines.forEach((lineResult, index) => {
    const line = workload[index]
    const label = line ? getWorkloadLabel(line, index) : `Workload ${index + 1}`

    if (lineResult.savings.downgrade > 0) {
      optimizationOpportunities.push({
        lever: 'Model substitution',
        workloadLabel: label,
        whatIsInefficient: `${getModelDisplayName(lineResult.currentModelId)} carries higher per-token pricing than a lower-cost model meeting the selected tier.`,
        whyItMatters: 'Base token price multiplies every request and output token.',
        proposedChange: `Evaluate switching from ${getModelDisplayName(lineResult.currentModelId)} to ${getModelDisplayName(lineResult.recommendedModelId)}.`,
        expectedMonthlySaving: lineResult.savings.downgrade,
        implementationDifficulty: 'medium',
        technicalRequirements: [
          'Prompt compatibility check and SDK/API endpoint update',
          'Offline evaluation on real production samples',
        ],
        risks: [
          'Quality regressions on edge-case prompts',
          'Different tone, formatting, or refusal behavior',
        ],
        confidence: 'medium',
        theoreticalOnly: false,
      })
    }

    if (lineResult.savings.caching > 0) {
      optimizationOpportunities.push({
        lever: 'Prompt caching',
        workloadLabel: label,
        whatIsInefficient: 'Repeated static prefixes are billed at standard input rates.',
        whyItMatters: 'Read rates are typically 5%–10% of standard input rates once warm.',
        proposedChange: 'Enable provider prompt caching with stable prefix ordering.',
        expectedMonthlySaving: lineResult.savings.caching,
        implementationDifficulty: 'low',
        technicalRequirements: [
          'Move static system prompts and shared context before variable user input',
          'Monitor actual cache hit ratio against provider TTL',
        ],
        risks: ['Cache misses below assumed hit rate erode savings due to write fees'],
        confidence: 'medium',
        theoreticalOnly: false,
      })
    }

    if (lineResult.savings.batch > 0) {
      optimizationOpportunities.push({
        lever: 'Batch processing',
        workloadLabel: label,
        whatIsInefficient: 'Latency-tolerant jobs are paying real-time inference rates.',
        whyItMatters: 'Batch APIs offer up to 50% off (20% on xAI) across input and output tokens.',
        proposedChange: 'Submit asynchronous workloads through provider Batch APIs (24h window).',
        expectedMonthlySaving: lineResult.savings.batch,
        implementationDifficulty: 'medium',
        technicalRequirements: ['Async job queue, JSONL submission, and completion polling'],
        risks: ['Cannot serve interactive traffic; non-stacking with caching on most providers'],
        confidence: 'high',
        theoreticalOnly: false,
      })
    }

    if (lineResult.savings.routing > 0) {
      optimizationOpportunities.push({
        lever: 'Small-tier routing',
        workloadLabel: label,
        whatIsInefficient: 'Routine requests hit a higher-tier model than required.',
        whyItMatters: 'Blended routing reduces average cost while keeping escalation capacity.',
        proposedChange: `Route the assumed easy share to a compatible small-tier model with fallback.`,
        expectedMonthlySaving: lineResult.savings.routing,
        implementationDifficulty: 'high',
        technicalRequirements: [
          'Classifier/router rule or confidence check',
          'Fallback escalation path and per-route quality telemetry',
        ],
        risks: ['Misrouted hard prompts hurt user experience if escalation threshold is too loose'],
        confidence: 'low',
        theoreticalOnly: false,
      })
    }
  })

  // Explicitly labelled theoretical optimization ideas (never added to calculated savings).
  if (result.totals.currentMonthly > 0) {
    optimizationOpportunities.push({
      lever: 'Prompt & context compression (theoretical — not calculated)',
      workloadLabel: 'All workloads',
      whatIsInefficient: 'Verbose instructions, unfiltered RAG chunks, or duplicate retries.',
      whyItMatters: 'Trimming unused tokens reduces spend proportionally across every provider.',
      proposedChange:
        'Audit p95 prompts, enforce max_tokens limits, and test response/semantic caching.',
      expectedMonthlySaving: 0,
      implementationDifficulty: 'medium',
      technicalRequirements: ['Token-usage logging by prompt template and RAG retriever tuning'],
      risks: ['Over-compression can remove grounding evidence needed for accurate answers'],
      confidence: 'low',
      theoreticalOnly: true,
    })
  }

  const modelComparison = result.lines.flatMap((lineResult, index) => {
    const line = workload[index]
    const label = line ? getWorkloadLabel(line, index) : `Workload ${index + 1}`
    return lineResult.topOptions.map((option) => {
      const model = modelPricing.find((item) => item.modelId === option.modelId)
      const tierInfo = line ? getModelTier(option.modelId, line.taskType) : null
      const limitations: string[] = []
      if (model?.pricingVerified === false) {
        limitations.push('Pricing unverified (excluded by default).')
      }
      if (tierInfo?.sourceStatus === 'todo-verify') {
        limitations.push('Tier placement is qualitative judgment (TODO: verify source).')
      }
      if (model?.lifecycleStatus && model.lifecycleStatus !== 'active') {
        limitations.push(`Lifecycle status: ${model.lifecycleStatus}.`)
      }
      return {
        workloadLabel: label,
        currentModelId: lineResult.currentModelId,
        candidateModelId: option.modelId,
        candidateDisplayName: option.displayName,
        creator: option.creator ?? model?.catalog?.creator ?? model?.provider ?? 'unknown',
        hostingProvider:
          option.hostingProvider ?? model?.catalog?.hostingProvider ?? model?.provider ?? 'unknown',
        tier: option.tier,
        estimatedMonthlyCost: option.estimatedFinalCost,
        contextWindowTokens:
          option.contextWindowTokens ?? model?.catalog?.contextWindowTokens ?? null,
        latencyClass: option.latencyClass ?? model?.catalog?.capabilities.latencyClass ?? null,
        paretoOptimal: Boolean(option.paretoOptimal),
        tradeOff: option.tradeOff,
        limitations,
      }
    })
  })

  const scenarios = simulateCostScenarios(workload, config)

  const avgGrowth =
    workload.reduce((sum, line) => sum + (line.monthlyGrowthRate ?? 0.08), 0) /
    Math.max(1, workload.length)
  const forecast = buildCostForecast({
    currentMonthly: result.totals.currentMonthly,
    optimisedMonthly: result.totals.optimisedMonthly,
    monthlyGrowthRate: options.monthlyGrowthRate ?? avgGrowth,
    monthlyTokenGrowthRate: options.monthlyTokenGrowthRate ?? 0,
  })

  const roadmap: DecisionRoadmapItem[] = []
  if (result.totals.perLever.caching > 0) {
    roadmap.push({
      bucket: 'quick-win',
      order: roadmap.length + 1,
      title: 'Reorder prompts to activate provider prompt caching',
      workloadLabel: 'Eligible cached workloads',
      expectedMonthlyImpact: result.totals.perLever.caching,
      difficulty: 'low',
      dependencies: ['Stable static system prefix'],
      risks: ['Measure hit rate vs TTL before relying on full estimate'],
      confidence: 'medium',
    })
  }
  if (result.totals.perLever.batch > 0) {
    roadmap.push({
      bucket: 'medium-effort',
      order: roadmap.length + 1,
      title: 'Move 24h-tolerant jobs onto provider Batch APIs',
      workloadLabel: 'Batch-eligible workloads',
      expectedMonthlyImpact: result.totals.perLever.batch,
      difficulty: 'medium',
      dependencies: ['Asynchronous queue / webhook handling'],
      risks: ['24h SLA unsuitable for real-time UX'],
      confidence: 'high',
    })
  }
  if (result.totals.perLever.downgrade > 0) {
    roadmap.push({
      bucket: 'medium-effort',
      order: roadmap.length + 1,
      title: 'Run offline eval and switch to recommended models',
      workloadLabel: 'Eligible downgraded workloads',
      expectedMonthlyImpact: result.totals.perLever.downgrade,
      difficulty: 'medium',
      dependencies: ['Golden eval set (100+ representative prompts)'],
      risks: ['Silent quality regression if switched without evaluation'],
      confidence: 'medium',
    })
  }
  if (result.totals.perLever.routing > 0) {
    roadmap.push({
      bucket: 'architectural',
      order: roadmap.length + 1,
      title: 'Implement tiered small-model routing with escalation fallback',
      workloadLabel: 'Routable workloads',
      expectedMonthlyImpact: result.totals.perLever.routing,
      difficulty: 'high',
      dependencies: ['Difficulty classifier', 'Quality telemetry and fallback retries'],
      risks: ['Added operational complexity and tail-latency retries'],
      confidence: 'low',
    })
  }
  if (result.totals.perLever.committedCapacity > 0) {
    roadmap.push({
      bucket: 'architectural',
      order: roadmap.length + 1,
      title: 'Evaluate committed capacity contracts after optimising usage',
      workloadLabel: 'Post-optimisation steady spend',
      expectedMonthlyImpact: result.totals.perLever.committedCapacity,
      difficulty: 'low',
      dependencies: ['30–60 days of post-optimisation usage baseline'],
      risks: ['Assumed 20% discount requires commercial negotiation — not guaranteed'],
      confidence: 'low',
    })
  }

  const overallConfidence: 'high' | 'medium' | 'low' = result.lines.some(
    (line) => line.confidence === 'low',
  )
    ? 'low'
    : result.lines.some((line) => line.confidence === 'medium')
      ? 'medium'
      : 'high'

  const mainCostDrivers: string[] = []
  if (totalMonthlyOutputTokens > 0 && totalMonthlyInputTokens > 0) {
    mainCostDrivers.push(
      `Token volume: ${(totalMonthlyInputTokens / 1_000_000).toFixed(2)}M input / ${(totalMonthlyOutputTokens / 1_000_000).toFixed(2)}M output tokens per month.`,
    )
  }
  if (result.totals.perLever.downgrade > result.totals.currentMonthly * 0.3) {
    mainCostDrivers.push('Unit token pricing of current models accounts for the largest gap.')
  }
  if (result.totals.perLever.caching > 0) {
    mainCostDrivers.push('Un-cached repeated prompt prefixes contribute avoidable input spend.')
  }
  if (result.totals.perLever.batch > 0) {
    mainCostDrivers.push('Async jobs running on real-time endpoints pay up to 2x list rates.')
  }

  const unverifiedModels = modelPricing
    .filter((model) => model.pricingVerified === false)
    .map((model) => `${model.displayName} (${model.provider})`)

  const activeEvidenceModelIds = new Set(
    result.lines.flatMap((line) => [
      line.currentModelId,
      line.recommendedModelId,
      ...line.topOptions.map((opt) => opt.modelId),
    ]),
  )

  const fmtUsd = (value: number) =>
    `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

  // Plain-English step-by-step receipt reconciling exactly from currentMonthly -> optimisedMonthly.
  let running = result.totals.currentMonthly
  const receiptRaw: Array<Omit<SavingsReceiptStep, 'step' | 'remainingBalance'>> = [
    {
      label: 'Switch to better-value models',
      plainExplanation:
        result.totals.perLever.downgrade > 0
          ? 'Move eligible workloads to lower-cost models that still meet your quality tier.'
          : 'You are already on the lowest-cost acceptable model for each line.',
      effortTag: 'Test quality first',
      savingAmount: result.totals.perLever.downgrade,
      isAssumedDiscount: false,
    },
    {
      label: 'Cache repeated prompt prefixes',
      plainExplanation:
        result.totals.perLever.caching > 0
          ? 'Stop paying full price for the same system prompt and docs on every call.'
          : 'No net caching savings (low repeated prefix, unsupported model, or write/storage costs offset hits).',
      effortTag: 'Easy win',
      savingAmount: result.totals.perLever.caching,
      isAssumedDiscount: false,
    },
    {
      label: 'Send non-urgent jobs via Batch API',
      plainExplanation:
        result.totals.perLever.batch > 0
          ? 'Queue traffic that can wait up to 24 hours for up to 50% off.'
          : 'No batchable traffic configured (or provider has no Batch API).',
      effortTag: 'Async 24h jobs',
      savingAmount: result.totals.perLever.batch,
      isAssumedDiscount: false,
    },
    {
      label: 'Route easy requests to a small model',
      plainExplanation:
        result.totals.perLever.routing > 0
          ? 'Handle simple requests on a tiny model and keep the main model for harder turns.'
          : 'Skipped for frontier-only, code/agentic, or already-cheapest lines.',
      effortTag: 'Engineering work',
      savingAmount: result.totals.perLever.routing,
      isAssumedDiscount: false,
    },
    {
      label: `Committed capacity discount (${Math.round(config.committedCapacityDiscount * 100)}% assumed)`,
      plainExplanation:
        'Estimated volume-commitment discount applied last to your remaining spend (requires negotiation).',
      effortTag: 'Contract quote',
      savingAmount: result.totals.perLever.committedCapacity,
      isAssumedDiscount: true,
    },
  ]

  const receipt: SavingsReceiptStep[] = receiptRaw.map((item, idx) => {
    running = roundCents(Math.max(0, running - item.savingAmount))
    return {
      step: idx + 1,
      ...item,
      remainingBalance: running,
    }
  })

  // Research-backed plain-English reality checks calculated directly from this workload.
  const researchChecks: ResearchCheckItem[] = []
  const primaryLine = workload[0]
  const primaryRes = result.lines[0]
  const totalTokens = totalMonthlyInputTokens + totalMonthlyOutputTokens
  const blendedApiPerMillion =
    totalTokens > 0 ? result.totals.currentMonthly / (totalTokens / 1_000_000) : 0

  if (primaryLine && primaryRes) {
    const cacheCheck = analyzeCacheBreakEven(primaryLine, primaryRes.recommendedModelId, config)
    researchChecks.push({
      id: 'cache-breakeven',
      title: 'Is prompt caching worth turning on?',
      status: !cacheCheck.supported
        ? 'skip-for-now'
        : cacheCheck.viableAtActiveHitRate
          ? 'worth-doing'
          : 'watch-out',
      verdictLabel: !cacheCheck.supported
        ? 'Not offered'
        : cacheCheck.viableAtActiveHitRate
          ? 'Worth doing'
          : 'Check hit rate',
      simpleAnswer: !cacheCheck.supported
        ? `${cacheCheck.displayName} does not have a verified caching read rate yet.`
        : cacheCheck.breakEvenHitRate === null
          ? 'At this volume, cache write or hourly storage fees outweigh the read discount.'
          : cacheCheck.breakEvenHitRate === 0
            ? `Yes — no write surcharge, so any repeat traffic saves money${cacheCheck.writeTtlMinutes ? ` (keep warm inside ${cacheCheck.writeTtlMinutes}m TTL)` : ''}.`
            : `Yes if at least ${(cacheCheck.breakEvenHitRate * 100).toFixed(0)}% of repeated prefixes hit cache — below that, write fees erase the saving.`,
      paperName: 'Prompt Cache (MLSys 2024)',
      paperUrl: 'https://arxiv.org/abs/2311.04934',
    })

    const frontierPerReq =
      primaryLine.requestsPerMonth > 0 ? primaryRes.currentCost / primaryLine.requestsPerMonth : 0
    const smallPerReq =
      primaryLine.requestsPerMonth > 0
        ? Math.min(frontierPerReq, primaryRes.finalCost / primaryLine.requestsPerMonth)
        : 0
    const cascadeCheck = analyzeRouterVsCascade({
      monthlyRequests: primaryLine.requestsPerMonth,
      frontierCostPerRequest: frontierPerReq,
      smallCostPerRequest: smallPerReq,
      routerSmallShare: 0.5,
      cascadeEscalationRate: 0.35,
    })
    researchChecks.push({
      id: 'cascade-rule',
      title: 'Should you try a small model first (cascading)?',
      status:
        cascadeCheck.breakEvenEscalationRate !== null && cascadeCheck.breakEvenEscalationRate > 0.6
          ? 'worth-doing'
          : 'watch-out',
      verdictLabel:
        frontierPerReq <= smallPerReq || primaryRes.currentModelId === primaryRes.recommendedModelId
          ? 'Keep simple'
          : 'Set a limit',
      simpleAnswer:
        frontierPerReq <= smallPerReq || primaryLine.requestsPerMonth === 0
          ? 'Already on the cheaper tier, so cascading adds complexity with no upside.'
          : `Only try a small model first if fewer than ${((cascadeCheck.breakEvenEscalationRate ?? 0) * 100).toFixed(0)}% of calls need to escalate — above that, calling the stronger model once is cheaper.`,
      paperName: 'FrugalGPT & RouteLLM',
      paperUrl: 'https://arxiv.org/abs/2305.05176',
    })

    if (primaryLine.taskType === 'chat' || primaryLine.taskType === 'agentic') {
      const pModel = modelPricing.find((m) => m.modelId === primaryRes.recommendedModelId)
      const inRate = pModel?.standard.inputPerMillion ?? 1
      const cRate = pModel?.promptCache?.readPerMillion ?? inRate * 0.1
      const outRate = pModel?.standard.outputPerMillion ?? 2
      const multiCheck = analyzeMultiTurnAndAgenticCost({
        conversationsPerMonth: Math.max(100, Math.round(primaryLine.requestsPerMonth / 10)),
        turns: 10,
        staticPrefixTokens: Math.round(
          primaryLine.averageInputTokens * primaryLine.repeatedPrefixShare,
        ),
        avgUserTokensPerTurn: 180,
        avgAssistantTokensPerTurn: Math.max(50, primaryLine.averageOutputTokens),
        inputPerMillion: inRate,
        cacheReadPerMillion: cRate,
        outputPerMillion: outRate,
      })
      researchChecks.push({
        id: 'multi-turn-growth',
        title: 'Watch out for long chat / agent loops',
        status: multiCheck.quadraticOverheadRatio >= 2 ? 'watch-out' : 'worth-doing',
        verdictLabel: `${multiCheck.quadraticOverheadRatio}× input growth`,
        simpleAnswer: `Over 10 turns, resending chat history multiplies input tokens ${multiCheck.quadraticOverheadRatio}× unless prefix caching is enabled (saves ~${fmtUsd(multiCheck.cachingSavingsMonthlyUsd)}/mo in a 10-turn simulation).`,
        paperName: 'SGLang RadixAttention',
        paperUrl: 'https://arxiv.org/abs/2312.07104',
      })
    }
  }

  const cliffAlerts = detectContextCliffs(workload, config)
  researchChecks.push({
    id: 'context-cliffs',
    title: 'Are you near a long-context price cliff?',
    status: cliffAlerts.length > 0 ? 'watch-out' : 'worth-doing',
    verdictLabel: cliffAlerts.length > 0 ? `${cliffAlerts.length} alert(s)` : 'Clear',
    simpleAnswer:
      cliffAlerts.length > 0
        ? (cliffAlerts[0]?.message ??
          'One or more workloads are close to a long-context rate jump.')
        : 'All workloads sit comfortably below catalog long-context price jump thresholds (e.g. 100K/200K/272K).',
    paperName: 'Provider pricing tiers',
    paperUrl: 'https://developers.openai.com/api/docs/pricing',
  })

  const gatewayCheck = compareGatewayOverhead({
    monthlyTokenSpend: result.totals.optimisedMonthly,
    managedFeePercent: 5.5,
    selfHostedInfraMonthlyUsd: 50,
  })
  researchChecks.push({
    id: 'gateway-choice',
    title: 'Direct API vs. router vs. self-hosted proxy?',
    status:
      gatewayCheck.recommendedArchitecture === 'self-hosted-proxy' ? 'worth-doing' : 'skip-for-now',
    verdictLabel:
      gatewayCheck.recommendedArchitecture === 'self-hosted-proxy'
        ? 'Self-host proxy'
        : 'Use direct APIs',
    simpleAnswer:
      gatewayCheck.recommendedArchitecture === 'self-hosted-proxy'
        ? `At ${fmtUsd(result.totals.optimisedMonthly)}/mo, a $50/mo proxy beats a 5.5% router fee (break-even is ${fmtUsd(gatewayCheck.breakEvenMonthlySpendForSelfHosting ?? 909)}/mo).`
        : `At ${fmtUsd(result.totals.optimisedMonthly)}/mo, calling providers directly avoids extra fees — a $50/mo proxy only beats a 5.5% router fee above ${fmtUsd(gatewayCheck.breakEvenMonthlySpendForSelfHosting ?? 909)}/mo.`,
    paperName: 'FinOps for AI',
    paperUrl: 'https://www.finops.org/',
  })

  const selfHostCheck = analyzeSelfHostingBreakEven({
    gpuCount: 8,
    hourlyRatePerGpuUsd: 3,
    mlopsOverheadFraction: 0.15,
    sustainedTokensPerSecond: 2500,
    utilizationFraction: 0.35,
    monthlyWorkloadTokens: totalTokens,
    blendedApiPerMillionUsd: Math.max(0.05, blendedApiPerMillion),
  })
  researchChecks.push({
    id: 'gpu-self-host',
    title: 'Should you rent dedicated GPUs instead?',
    status: selfHostCheck.selfHostingWinsAtVolume ? 'worth-doing' : 'skip-for-now',
    verdictLabel: selfHostCheck.selfHostingWinsAtVolume ? 'Worth modeling' : 'Skip for now',
    simpleAnswer: selfHostCheck.selfHostingWinsAtVolume
      ? `At ${(totalTokens / 1_000_000_000).toFixed(2)}B tokens/mo, dedicated GPUs could beat API spend if utilization stays above 35%.`
      : `No — you push ${(totalTokens / 1_000_000).toFixed(1)}M tokens/mo, well below the ${((selfHostCheck.breakEvenTokensPerMonth ?? 0) / 1_000_000_000).toFixed(2)}B/mo needed to cover an 8×H100 node ($20,148/mo incl. 15% ops).`,
    paperName: 'Speculative Decoding / vLLM',
    paperUrl: 'https://arxiv.org/abs/2211.17192',
  })

  const ftCheck = analyzeFineTuningPayback({
    upfrontTrainingCostUsd: 6000,
    monthlyTokensMillions: Math.max(0, totalTokens / 1_000_000),
    apiBlendedPerMillionUsd: Math.max(0, blendedApiPerMillion),
    fineTunedBlendedPerMillionUsd: 0.4,
    promptCompressionFraction: 0.35,
    monthlyMaintenanceUsd: 250,
  })
  researchChecks.push({
    id: 'finetune-payback',
    title: 'Should you fine-tune a smaller model?',
    status: ftCheck.viableWithinSixMonths ? 'worth-doing' : 'skip-for-now',
    verdictLabel: ftCheck.viableWithinSixMonths
      ? `${ftCheck.paybackMonths} mo payback`
      : 'Skip for now',
    simpleAnswer: ftCheck.viableWithinSixMonths
      ? `A $6,000 distillation run could pay back in ${ftCheck.paybackMonths} months at current volume (validate output quality first).`
      : `No — at current volume, fine-tuning takes ${ftCheck.paybackMonths === null ? 'indefinitely' : `${ftCheck.paybackMonths} months`} to repay $6,000 upfront; models evolve faster than that.`,
    paperName: 'LLMLingua-2 Distillation',
    paperUrl: 'https://arxiv.org/abs/2403.12968',
  })

  const savingsPct =
    result.totals.currentMonthly > 0
      ? ((result.totals.monthlySavings / result.totals.currentMonthly) * 100).toFixed(0)
      : '0'
  const headlineVerdict = result.alreadyEfficient
    ? `Your stack is already well-tuned (${fmtUsd(result.totals.currentMonthly)}/mo). Focus on tracking volume and price drops rather than forcing a model switch.`
    : `You could cut spend from ${fmtUsd(result.totals.currentMonthly)}/mo to ~${fmtUsd(result.totals.optimisedMonthly)}/mo (-${savingsPct}%, ${fmtUsd(result.totals.annualSavings)}/yr). Start with the easy wins below, and test quality on real prompts before switching.`

  const inputTokenShare =
    totalTokens > 0 ? Math.round((totalMonthlyInputTokens / totalTokens) * 100) : 0
  const inputCostShareNote =
    totalTokens > 0
      ? `Your traffic is ${inputTokenShare}% input tokens (${(totalMonthlyInputTokens / 1_000_000).toFixed(1)}M/mo) and ${100 - inputTokenShare}% output tokens (${(totalMonthlyOutputTokens / 1_000_000).toFixed(1)}M/mo). Biggest line: ${workloadBreakdown[highestCostIdx]?.label ?? 'Workload 1'} (${fmtUsd(workloadBreakdown[highestCostIdx]?.currentCost ?? 0)}/mo).`
      : 'Zero tokens modeled — enter requests above zero to see your split.'

  const simpleNextSteps = [
    ...(roadmap.length > 0
      ? roadmap
          .slice(0, 3)
          .map(
            (item) =>
              `${item.title} (saves ~${fmtUsd(item.expectedMonthlyImpact)}/mo · ${item.difficulty} effort).`,
          )
      : ['Keep your current model setup and check back when request volume grows.']),
  ]

  return {
    catalogVersion: PRICING_CATALOG_VERSION,
    generatedAt,
    pricingSnapshot,
    simpleBreakdown: {
      headlineVerdict,
      inputCostShareNote,
      receipt,
      researchChecks,
      simpleNextSteps,
    },
    executiveSummary: {
      currentMonthlySpend: result.totals.currentMonthly,
      optimisedMonthlySpend: result.totals.optimisedMonthly,
      monthlySavings: result.totals.monthlySavings,
      annualSavings: result.totals.annualSavings,
      workloadsAnalyzed: workload.length,
      biggestOpportunityLabel: biggestLever[0],
      biggestOpportunityAmount: biggestLever[1],
      overallConfidence,
    },
    currentStateAnalysis: {
      totalMonthlyRequests,
      totalMonthlyInputTokens,
      totalMonthlyOutputTokens,
      providerMix,
      highestCostWorkload: {
        label: workloadBreakdown[highestCostIdx]?.label ?? 'Workload 1',
        monthlyCost: workloadBreakdown[highestCostIdx]?.currentCost ?? 0,
      },
      mainCostDrivers,
    },
    workloadBreakdown,
    optimizationOpportunities,
    modelComparison,
    scenarios,
    forecast,
    roadmap,
    assumptionsAndMethodology: [
      `Catalog snapshot version: ${pricingSnapshot.version} (evaluated as of ${pricingSnapshot.asOfDate}).`,
      'Sequential lever order: Downgrade → Prompt Caching → Batch Processing → Small-Tier Routing → Committed Capacity (prevents double-counting).',
      `Default cache hit rate: ${Math.round(config.cacheHitRate * 100)}% (overridable per workload line). Cache misses pay provider write rate instead of standard input where charged.`,
      `Stacking rule: Batch stacks with caching only on Anthropic; all other providers take the cheaper of caching vs batch on repeated prefixes.`,
      `DeepSeek peak/off-peak blend: off-peak × (1 + ${config.peakShare.toFixed(4)}) representing 35/168 UTC weekday peak hours.`,
      `Committed capacity discount: assumed ${Math.round(config.committedCapacityDiscount * 100)}% off post-optimisation spend (not a guaranteed quote).`,
    ],
    pricingEvidence: pricingSnapshot.records.filter((record) =>
      activeEvidenceModelIds.has(record.modelId),
    ),
    confidenceAndLimitations: {
      directlyCalculated: [
        'Monthly/annual totals, cost-per-request, cent-reconciled lever breakdown, and scenario/forecast arithmetic.',
      ],
      officialSearchSummary: [
        'Core 6-provider pricing rates recorded from official documentation URLs via search summaries; owner direct spot-check pending.',
      ],
      userAssumptions: [
        'Request counts, average input/output tokens, repeated-prefix shares, batchable shares, quality requirements, and growth rates.',
      ],
      qualitativeEstimates: [
        'Model quality tier placements and routing easy-request shares; no unverified numerical benchmark scores are claimed.',
      ],
      unverifiedOrExcluded:
        unverifiedModels.length > 0
          ? [
              `Excluded from default recommendations until directly verified: ${unverifiedModels.join(', ')}.`,
            ]
          : ['None.'],
    },
    actionPlan: [
      ...(roadmap.length > 0
        ? roadmap
            .slice(0, 3)
            .map(
              (item) =>
                `Step ${item.order}: ${item.title} (~$${item.expectedMonthlyImpact.toFixed(2)}/mo impact).`,
            )
        : [
            'Current workload is already efficient under active verified pricing; revisit when volume or pricing changes.',
          ]),
      'Instrument actual token counts, cache hit rates, and latency p95 before executing production changes.',
      'Re-run candidate models on an internal evaluation set of 100+ real prompts before migrating traffic.',
    ],
  }
}
