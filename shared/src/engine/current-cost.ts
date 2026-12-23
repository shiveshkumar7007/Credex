import { DEFAULT_ENGINE_CONFIG, type EngineConfig } from './config.js'
import {
  modelPricing,
  type BatchPrice,
  type ModelPricing,
  type PromptCachePrice,
  type TokenPrice,
} from '../pricing.js'
import { workloadLineSchema, type WorkloadLine } from '../workload.js'

export class UnknownModelError extends Error {
  readonly modelId: string

  constructor(modelId: string) {
    super(`Unknown model: ${modelId}`)
    this.name = 'UnknownModelError'
    this.modelId = modelId
  }
}

export class ProviderModelMismatchError extends Error {
  readonly provider: string
  readonly modelId: string
  readonly expectedProvider: string

  constructor(provider: string, modelId: string, expectedProvider: string) {
    super(
      `Provider/model mismatch: model ${modelId} belongs to ${expectedProvider}, not ${provider}`,
    )
    this.name = 'ProviderModelMismatchError'
    this.provider = provider
    this.modelId = modelId
    this.expectedProvider = expectedProvider
  }
}

export function assertProviderMatchesModel(line: { provider?: unknown; modelId?: unknown }): void {
  if (typeof line.provider !== 'string' || typeof line.modelId !== 'string') {
    return
  }
  const pricing = modelPricing.find((model) => model.modelId === line.modelId)
  if (pricing && pricing.provider !== line.provider) {
    throw new ProviderModelMismatchError(line.provider, line.modelId, pricing.provider)
  }
}

export interface ActiveModelRates {
  standard: TokenPrice
  promptCache: PromptCachePrice | undefined
  batch: BatchPrice | undefined
  usedLongContext: boolean
  promptThresholdTokens: number | undefined
}

export function getModelPricing(modelId: string): ModelPricing {
  const pricing = modelPricing.find((model) => model.modelId === modelId)
  if (!pricing) {
    throw new UnknownModelError(modelId)
  }
  return pricing
}

/**
 * Returns true when a model is verified and eligible to be recommended or targeted
 * by routing under the active lifecycle policy.
 */
export function isModelEligibleForRecommendation(
  model: ModelPricing,
  config: EngineConfig = DEFAULT_ENGINE_CONFIG,
): boolean {
  const effectiveDate = config.asOfDate ?? new Date().toISOString().slice(0, 10)
  if (model.effectiveFrom && model.effectiveFrom > effectiveDate) {
    return false
  }
  if (model.effectiveUntil && model.effectiveUntil < effectiveDate) {
    return false
  }
  if (model.pricingVerified === false && !config.includeUnverified) {
    return false
  }
  if (model.lifecycleStatus === 'deprecated') {
    return false
  }
  if (
    model.lifecycleStatus === 'phasing-out' ||
    model.lifecycleStatus === 'transition-recommended'
  ) {
    return Boolean(config.includePhasingOut)
  }
  return true
}

function applyPeakBlend(
  rates: ActiveModelRates,
  pricing: ModelPricing,
  config: EngineConfig,
): ActiveModelRates {
  if (!pricing.hasPeakOffPeak || config.peakShare === 0) {
    return rates
  }
  const multiplier = 1 + config.peakShare
  return {
    ...rates,
    standard: {
      ...rates.standard,
      inputPerMillion: rates.standard.inputPerMillion * multiplier,
      outputPerMillion: rates.standard.outputPerMillion * multiplier,
    },
    promptCache: rates.promptCache
      ? {
          ...rates.promptCache,
          readPerMillion:
            rates.promptCache.readPerMillion === null
              ? null
              : rates.promptCache.readPerMillion * multiplier,
          writePerMillion:
            rates.promptCache.writePerMillion === null
              ? null
              : rates.promptCache.writePerMillion * multiplier,
        }
      : undefined,
    batch: rates.batch
      ? {
          ...rates.batch,
          inputPerMillion: rates.batch.inputPerMillion * multiplier,
          outputPerMillion: rates.batch.outputPerMillion * multiplier,
        }
      : undefined,
  }
}

function applyScheduledChanges(
  rates: ActiveModelRates,
  pricing: ModelPricing,
  config: EngineConfig,
): ActiveModelRates {
  if (!pricing.scheduledChanges || pricing.scheduledChanges.length === 0 || !rates.promptCache) {
    return rates
  }
  const effectiveDate = config.asOfDate ?? new Date().toISOString().slice(0, 10)
  let promptCache = rates.promptCache

  for (const change of pricing.scheduledChanges) {
    if (change.effectiveOn <= effectiveDate && promptCache.writePerMillion === null) {
      promptCache = {
        ...promptCache,
        writePerMillion: rates.standard.inputPerMillion * change.promptCacheWriteMultiplier,
        writeTtlMinutes: change.writeTtlMinutes ?? promptCache.writeTtlMinutes,
      }
    }
  }

  return promptCache === rates.promptCache ? rates : { ...rates, promptCache }
}

function applyRegionalMultiplier(
  rates: ActiveModelRates,
  pricing: ModelPricing,
  dataResidency?: WorkloadLine['dataResidency'],
): ActiveModelRates {
  if (!dataResidency || dataResidency === 'any' || !pricing.catalog?.regionalMultipliers) {
    return rates
  }
  const match = pricing.catalog.regionalMultipliers.find((item) => item.region === dataResidency)
  if (!match || match.multiplier === 1) {
    return rates
  }
  const m = match.multiplier
  return {
    ...rates,
    standard: {
      ...rates.standard,
      inputPerMillion: rates.standard.inputPerMillion * m,
      outputPerMillion: rates.standard.outputPerMillion * m,
    },
    promptCache: rates.promptCache
      ? {
          ...rates.promptCache,
          readPerMillion:
            rates.promptCache.readPerMillion === null ? null : rates.promptCache.readPerMillion * m,
          writePerMillion:
            rates.promptCache.writePerMillion === null
              ? null
              : rates.promptCache.writePerMillion * m,
        }
      : undefined,
    batch: rates.batch
      ? {
          ...rates.batch,
          inputPerMillion: rates.batch.inputPerMillion * m,
          outputPerMillion: rates.batch.outputPerMillion * m,
        }
      : undefined,
  }
}

export function resolveActiveModelRates(
  pricing: ModelPricing,
  averageInputTokens: number,
  config: EngineConfig = DEFAULT_ENGINE_CONFIG,
  dataResidency?: WorkloadLine['dataResidency'],
): ActiveModelRates {
  const longContext = pricing.longContext
  const baseRates: ActiveModelRates =
    longContext && averageInputTokens > longContext.promptThresholdTokens
      ? {
          standard: longContext.standard,
          promptCache: longContext.promptCache ?? pricing.promptCache,
          batch: longContext.batch ?? pricing.batch,
          usedLongContext: true,
          promptThresholdTokens: longContext.promptThresholdTokens,
        }
      : {
          standard: pricing.standard,
          promptCache: pricing.promptCache,
          batch: pricing.batch,
          usedLongContext: false,
          promptThresholdTokens: undefined,
        }

  const withSchedule = applyScheduledChanges(baseRates, pricing, config)
  const withPeak = applyPeakBlend(withSchedule, pricing, config)
  return applyRegionalMultiplier(withPeak, pricing, dataResidency)
}

export function calculateCurrentCost(
  line: WorkloadLine,
  config: EngineConfig = DEFAULT_ENGINE_CONFIG,
): number {
  assertProviderMatchesModel(line)
  const parsedLine = workloadLineSchema.parse(line)
  const pricing = getModelPricing(parsedLine.modelId)
  const rates = resolveActiveModelRates(
    pricing,
    parsedLine.averageInputTokens,
    config,
    parsedLine.dataResidency,
  )

  const inputCost =
    parsedLine.requestsPerMonth *
    parsedLine.averageInputTokens *
    (rates.standard.inputPerMillion / 1_000_000)
  const outputCost =
    parsedLine.requestsPerMonth *
    parsedLine.averageOutputTokens *
    (rates.standard.outputPerMillion / 1_000_000)

  return inputCost + outputCost
}
