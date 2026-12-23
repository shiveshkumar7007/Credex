import { DEFAULT_ENGINE_CONFIG, type EngineConfig } from './config.js'
import { costForModel, rankAcceptableCandidates } from './downgrade.js'
import { getModelPricing } from './current-cost.js'
import type { OptimizationPriority, WorkloadLine } from '../workload.js'

export type ScenarioId =
  'current' | 'cheapest-viable' | 'balanced' | 'quality-first' | 'latency-first' | 'custom'

export interface ScenarioLineOutcome {
  currentModelId: string
  selectedModelId: string
  selectedDisplayName: string
  selectedTier: 'frontier' | 'mid' | 'small'
  monthlyCost: number
  deltaVsCurrent: number
  rationale: string
}

export interface StrategyScenario {
  id: ScenarioId
  label: string
  description: string
  priority: OptimizationPriority
  monthlyCost: number
  annualCost: number
  monthlySavingsVsCurrent: number
  savingsPercentVsCurrent: number
  lines: ScenarioLineOutcome[]
  tradeOffSummary: string
}

function roundCents(value: number): number {
  return Number(value.toFixed(2))
}

function runScenario(
  id: ScenarioId,
  label: string,
  description: string,
  priority: OptimizationPriority,
  tradeOffSummary: string,
  lines: readonly WorkloadLine[],
  config: EngineConfig,
  forceCurrentModel = false,
): StrategyScenario {
  const baselineMonthly = lines.reduce(
    (sum, line) => sum + costForModel(line, line.modelId, config),
    0,
  )

  const lineOutcomes: ScenarioLineOutcome[] = lines.map((line) => {
    const currentCost = costForModel(line, line.modelId, config)
    if (line.requestsPerMonth === 0) {
      const current = getModelPricing(line.modelId)
      return {
        currentModelId: line.modelId,
        selectedModelId: line.modelId,
        selectedDisplayName: current.displayName,
        selectedTier: 'small',
        monthlyCost: 0,
        deltaVsCurrent: 0,
        rationale: 'Zero requests — no spend.',
      }
    }

    if (forceCurrentModel) {
      const current = getModelPricing(line.modelId)
      return {
        currentModelId: line.modelId,
        selectedModelId: line.modelId,
        selectedDisplayName: current.displayName,
        selectedTier: 'mid',
        monthlyCost: roundCents(currentCost),
        deltaVsCurrent: 0,
        rationale:
          'Status-quo baseline at current list rates (no switching, caching, or batching).',
      }
    }

    const scenarioLine: WorkloadLine =
      id === 'quality-first' ? { ...line, qualityRequirement: 'must-stay-frontier' } : line

    const ranked = rankAcceptableCandidates(
      scenarioLine,
      { ...config, optimizationPriority: priority },
      true,
    )
    const chosen = ranked[0]
    if (!chosen) {
      const current = getModelPricing(line.modelId)
      return {
        currentModelId: line.modelId,
        selectedModelId: line.modelId,
        selectedDisplayName: current.displayName,
        selectedTier: 'mid',
        monthlyCost: roundCents(currentCost),
        deltaVsCurrent: 0,
        rationale: 'No compatible alternative matched all constraints; kept current model.',
      }
    }

    return {
      currentModelId: line.modelId,
      selectedModelId: chosen.modelId,
      selectedDisplayName: chosen.displayName,
      selectedTier: chosen.tier,
      monthlyCost: roundCents(chosen.finalCost),
      deltaVsCurrent: roundCents(currentCost - chosen.finalCost),
      rationale: `${chosen.displayName} (${chosen.tier}, latency: ${chosen.latencyClass ?? 'unknown'})${chosen.paretoOptimal ? ' — Pareto-optimal' : ''}.`,
    }
  })

  const monthlyCost = roundCents(lineOutcomes.reduce((sum, line) => sum + line.monthlyCost, 0))
  const baselineRounded = roundCents(baselineMonthly)
  const monthlySavingsVsCurrent = roundCents(baselineRounded - monthlyCost)
  const savingsPercentVsCurrent =
    baselineRounded > 0 ? Number(((monthlySavingsVsCurrent / baselineRounded) * 100).toFixed(1)) : 0

  return {
    id,
    label,
    description,
    priority,
    monthlyCost,
    annualCost: roundCents(monthlyCost * 12),
    monthlySavingsVsCurrent,
    savingsPercentVsCurrent,
    lines: lineOutcomes,
    tradeOffSummary,
  }
}

export function simulateCostScenarios(
  lines: readonly WorkloadLine[],
  baseConfig: EngineConfig = DEFAULT_ENGINE_CONFIG,
  customOverrides?: Partial<EngineConfig>,
): StrategyScenario[] {
  const customConfig: EngineConfig = { ...baseConfig, ...customOverrides }
  return [
    runScenario(
      'current',
      'Current strategy',
      'List-price baseline with no model switch, caching, batching, routing, or committed discount.',
      'balanced',
      'Zero migration effort; highest ongoing unit cost.',
      lines,
      baseConfig,
      true,
    ),
    runScenario(
      'cheapest-viable',
      'Cheapest viable',
      'Minimises final monthly cost across verified candidates meeting task & capability constraints.',
      'lowest-cost',
      'Maximum savings; run an evaluation set on real prompts before switching.',
      lines,
      baseConfig,
    ),
    runScenario(
      'balanced',
      'Balanced',
      'Balances final cost against quality tier, latency class, and operational simplicity.',
      'balanced',
      'Avoids extreme quality or latency trade-offs while capturing core caching/batch savings.',
      lines,
      baseConfig,
    ),
    runScenario(
      'quality-first',
      'Quality-first',
      'Restricts candidate models to the frontier tier with highest quality headroom.',
      'highest-quality',
      'Highest quality margin; may cost more than your current mid-tier baseline.',
      lines,
      baseConfig,
    ),
    runScenario(
      'latency-first',
      'Latency-first',
      'Prefers lowest-latency compatible models before breaking ties by final cost.',
      'lowest-latency',
      'Best interactive responsiveness; may sacrifice cost relative to cheapest viable.',
      lines,
      baseConfig,
    ),
    runScenario(
      'custom',
      'Custom strategy',
      'Uses your active configuration (provider restrictions, cache hit rate, committed discount).',
      customConfig.optimizationPriority ?? 'balanced',
      'Reflects your explicit overrides and constraints.',
      lines,
      customConfig,
    ),
  ]
}
