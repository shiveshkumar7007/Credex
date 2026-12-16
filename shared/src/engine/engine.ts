import { calculateBatchLever } from './batch.js'
import { calculateCachingLever } from './caching.js'
import { DEFAULT_ENGINE_CONFIG, type EngineConfig } from './config.js'
import { costForModel, downgradeLine } from './downgrade.js'
import { calculateRoutingLever } from './routing.js'
import type { EngineLineResult, EngineResult, LeverSavings } from './types.js'
import { modelPricing } from '../pricing.js'
import { getModelTier } from '../tiers.js'
import { workloadLineSchema, type WorkloadLine } from '../workload.js'

export function calculateEngine(
  lines: WorkloadLine[],
  config: EngineConfig = DEFAULT_ENGINE_CONFIG,
): EngineResult {
  if (!Array.isArray(lines)) {
    throw new Error('Workload lines must be an array')
  }

  const results = lines.map((line) => calculateEngineLine(line, config))
  const perLever: LeverSavings = results.reduce(
    (total, line) => ({
      downgrade: total.downgrade + line.savings.downgrade,
      caching: total.caching + line.savings.caching,
      batch: total.batch + line.savings.batch,
      routing: total.routing + line.savings.routing,
      committedCapacity: total.committedCapacity + line.savings.committedCapacity,
    }),
    { downgrade: 0, caching: 0, batch: 0, routing: 0, committedCapacity: 0 },
  )

  const currentMonthly = results.reduce((total, line) => total + line.currentCost, 0)
  const monthlySavings = results.reduce(
    (total, line) => total + line.currentCost - line.finalCost,
    0,
  )
  const optimisedMonthly = Math.max(0, currentMonthly - monthlySavings)

  return {
    lines: results,
    totals: {
      currentMonthly: roundMoney(currentMonthly),
      optimisedMonthly: roundMoney(optimisedMonthly),
      monthlySavings: roundMoney(monthlySavings),
      annualSavings: roundMoney(monthlySavings * 12),
      perLever: roundLever(perLever),
    },
    highSavings: monthlySavings > 1000,
    lowSavings: monthlySavings < 50,
  }
}

function calculateEngineLine(line: WorkloadLine, config: EngineConfig): EngineLineResult {
  const parsed = workloadLineSchema.parse(line)
  const currentCost = costForModel(parsed, parsed.modelId)

  if (parsed.requestsPerMonth === 0) {
    return {
      currentModelId: parsed.modelId,
      recommendedModelId: parsed.modelId,
      currentCost: 0,
      finalCost: 0,
      annualSavings: 0,
      savings: zeroLeverSavings(),
      reason: 'Zero requests means this workload has no model cost or savings.',
      topOptions: [],
    }
  }

  const downgrade = downgradeLine(parsed)
  const caching = calculateCachingLever(
    parsed,
    downgrade.recommendedModelId,
    downgrade.costAfterDowngrade,
    config,
  )
  const batch = calculateBatchLever(
    parsed,
    downgrade.recommendedModelId,
    caching.costAfterCaching,
    config,
  )
  const routing = calculateRoutingLever(
    parsed,
    downgrade.recommendedModelId,
    batch.costAfterBatch,
    config,
  )

  const committedCapacity = Math.max(0, routing.costAfterRouting * config.committedCapacityDiscount)
  const roundedCommitted = Number(committedCapacity.toFixed(10))

  const savings: LeverSavings = roundLever({
    downgrade: downgrade.savings,
    caching: caching.savings,
    batch: batch.savings,
    routing: routing.savings,
    committedCapacity: roundedCommitted,
  })

  const sumOfSavings = Object.values(savings).reduce((sum, value) => sum + value, 0)
  const reconciledFinal = Number(Math.max(0, currentCost - sumOfSavings).toFixed(10))
  const reconciledSavings = roundLever({
    downgrade: savings.downgrade,
    caching: savings.caching,
    batch: savings.batch,
    routing: savings.routing,
    committedCapacity: savings.committedCapacity,
  })

  const topOptions = getTopOptions(parsed, config)
  const recommended = modelPricing.find((model) => model.modelId === downgrade.recommendedModelId)
  const reason = recommended
    ? `${recommended.displayName} is the cheapest option meeting the ${parsed.qualityRequirement} requirement for ${parsed.taskType}.`
    : 'No suitable model was found.'

  return {
    currentModelId: parsed.modelId,
    recommendedModelId: downgrade.recommendedModelId,
    currentCost: roundMoney(currentCost),
    finalCost: roundMoney(reconciledFinal),
    annualSavings: roundMoney((currentCost - reconciledFinal) * 12),
    savings: reconciledSavings,
    reason,
    topOptions,
  }
}

function getTopOptions(line: WorkloadLine, config: EngineConfig) {
  return modelPricing
    .map((model) => {
      const standardCost = costForModel(line, model.modelId)
      const caching = calculateCachingLever(line, model.modelId, standardCost, config)
      const batch = calculateBatchLever(line, model.modelId, caching.costAfterCaching, config)
      const routing = calculateRoutingLever(line, model.modelId, batch.costAfterBatch, config)
      const committed = routing.costAfterRouting * config.committedCapacityDiscount
      const finalCost = Math.max(0, routing.costAfterRouting - committed)
      const tier = getModelTier(model.modelId, line.taskType).tier

      return {
        modelId: model.modelId,
        displayName: model.displayName,
        estimatedFinalCost: roundMoney(finalCost),
        tier,
        tradeOff:
          tier === 'frontier'
            ? 'Highest quality margin, usually highest cost.'
            : tier === 'mid'
              ? 'Balanced quality and cost; may need an evaluation.'
              : 'Lowest cost; validate difficult or agentic requests.',
      }
    })
    .sort((left, right) => left.estimatedFinalCost - right.estimatedFinalCost)
    .slice(0, 3)
}

function roundMoney(value: number): number {
  return Number(value.toFixed(2))
}

function roundLever(savings: LeverSavings): LeverSavings {
  return {
    downgrade: Number(savings.downgrade.toFixed(10)),
    caching: Number(savings.caching.toFixed(10)),
    batch: Number(savings.batch.toFixed(10)),
    routing: Number(savings.routing.toFixed(10)),
    committedCapacity: Number(savings.committedCapacity.toFixed(10)),
  }
}

function zeroLeverSavings(): LeverSavings {
  return {
    downgrade: 0,
    caching: 0,
    batch: 0,
    routing: 0,
    committedCapacity: 0,
  }
}

export { calculateCurrentCost } from './current-cost.js'
