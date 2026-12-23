import { DEFAULT_ENGINE_CONFIG, type EngineConfig } from './engine/config.js'
import { buildCostForecast, type CostForecastResult } from './engine/forecast.js'
import { simulateCostScenarios, type StrategyScenario } from './engine/scenarios.js'
import type { EngineResult } from './engine/types.js'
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

export interface DecisionReport {
  catalogVersion: string
  generatedAt: string
  pricingSnapshot: PricingSnapshot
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

  return {
    catalogVersion: PRICING_CATALOG_VERSION,
    generatedAt,
    pricingSnapshot,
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
