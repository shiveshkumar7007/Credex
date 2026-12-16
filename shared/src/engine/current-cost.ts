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

export function resolveActiveModelRates(
  pricing: ModelPricing,
  averageInputTokens: number,
): ActiveModelRates {
  const longContext = pricing.longContext
  if (longContext && averageInputTokens > longContext.promptThresholdTokens) {
    return {
      standard: longContext.standard,
      promptCache: longContext.promptCache ?? pricing.promptCache,
      batch: longContext.batch ?? pricing.batch,
      usedLongContext: true,
      promptThresholdTokens: longContext.promptThresholdTokens,
    }
  }

  return {
    standard: pricing.standard,
    promptCache: pricing.promptCache,
    batch: pricing.batch,
    usedLongContext: false,
    promptThresholdTokens: undefined,
  }
}

export function calculateCurrentCost(line: WorkloadLine): number {
  assertProviderMatchesModel(line)
  const parsedLine = workloadLineSchema.parse(line)
  const pricing = getModelPricing(parsedLine.modelId)
  const rates = resolveActiveModelRates(pricing, parsedLine.averageInputTokens)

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
