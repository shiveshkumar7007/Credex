import { describe, expect, it } from 'vitest'
import { calculateEngine } from './engine/engine.js'
import { modelPricing } from './pricing.js'
import type { WorkloadLine } from './workload.js'

const sources = modelPricing.flatMap((model) => {
  const modelSources = [model.standard.source]

  if (model.promptCache) {
    modelSources.push(model.promptCache.source)
  }
  if (model.batch) {
    modelSources.push(model.batch.source)
  }
  if (model.longContext) {
    modelSources.push(model.longContext.standard.source)
    if (model.longContext.promptCache) {
      modelSources.push(model.longContext.promptCache.source)
    }
    if (model.longContext.batch) {
      modelSources.push(model.longContext.batch.source)
    }
  }

  return modelSources
})

const prices = modelPricing.flatMap((model) => {
  const modelPrices = [model.standard.inputPerMillion, model.standard.outputPerMillion]

  if (model.promptCache) {
    if (model.promptCache.writePerMillion !== null) {
      modelPrices.push(model.promptCache.writePerMillion)
    }
    if (model.promptCache.readPerMillion !== null) {
      modelPrices.push(model.promptCache.readPerMillion)
    }
    if (
      model.promptCache.cacheStoragePerMillionPerHour !== undefined &&
      model.promptCache.cacheStoragePerMillionPerHour !== null
    ) {
      modelPrices.push(model.promptCache.cacheStoragePerMillionPerHour)
    }
  }
  if (model.batch) {
    modelPrices.push(
      model.batch.inputPerMillion,
      model.batch.outputPerMillion,
      model.batch.discountFraction,
    )
  }
  if (model.longContext) {
    modelPrices.push(
      model.longContext.standard.inputPerMillion,
      model.longContext.standard.outputPerMillion,
    )
    if (model.longContext.promptCache) {
      if (model.longContext.promptCache.writePerMillion !== null) {
        modelPrices.push(model.longContext.promptCache.writePerMillion)
      }
      if (model.longContext.promptCache.readPerMillion !== null) {
        modelPrices.push(model.longContext.promptCache.readPerMillion)
      }
    }
    if (model.longContext.batch) {
      modelPrices.push(
        model.longContext.batch.inputPerMillion,
        model.longContext.batch.outputPerMillion,
        model.longContext.batch.discountFraction,
      )
    }
  }

  return modelPrices
})

describe('pricing catalog', () => {
  it('has valid HTTPS source URLs and ISO checked dates for every pricing entry', () => {
    expect(sources.length).toBeGreaterThan(0)

    for (const source of sources) {
      expect(source.sourceUrls.length).toBeGreaterThan(0)
      for (const url of source.sourceUrls) {
        const parsedUrl = new URL(url)
        expect(parsedUrl.protocol).toBe('https:')
      }
      expect(source.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(Number.isNaN(Date.parse(source.checkedOn))).toBe(false)
    }
  })

  it('has only finite, non-negative token rates and discount fractions', () => {
    expect(prices.length).toBeGreaterThan(0)

    for (const price of prices) {
      expect(Number.isFinite(price)).toBe(true)
      expect(price).toBeGreaterThanOrEqual(0)
    }

    for (const model of modelPricing) {
      if (model.batch) {
        expect(model.batch.discountFraction).toBeGreaterThanOrEqual(0)
        expect(model.batch.discountFraction).toBeLessThanOrEqual(1)
      }
      if (model.longContext?.batch) {
        expect(model.longContext.batch.discountFraction).toBeGreaterThanOrEqual(0)
        expect(model.longContext.batch.discountFraction).toBeLessThanOrEqual(1)
      }
    }
  })

  it('covers all six required providers plus expanded multi-host/specialist providers', () => {
    const coveredProviders = new Set(modelPricing.map((model) => model.provider))
    expect(coveredProviders).toEqual(
      new Set([
        'openai',
        'anthropic',
        'google',
        'mistral',
        'deepseek',
        'groq',
        'together',
        'fireworks',
        'xai',
        'cohere',
      ]),
    )

    const groqLine: WorkloadLine = {
      provider: 'groq',
      modelId: 'llama-3.3-70b-versatile',
      requestsPerMonth: 100_000,
      averageInputTokens: 1_000,
      averageOutputTokens: 500,
      taskType: 'chat',
      qualityRequirement: 'good-enough',
      repeatedPrefixShare: 0,
      batchableShare: 0,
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
    }

    const result = calculateEngine([groqLine])
    // 100k * 1000 * $0.59/1M + 100k * 500 * $0.79/1M = $59.00 + $39.50 = $98.50
    expect(result.totals.currentMonthly).toBe(98.5)
  })

  it('declares explicit lifecycle status and sourced deprecation evidence for non-active models', () => {
    const validStatuses = new Set(['active', 'transition-recommended', 'phasing-out', 'deprecated'])

    for (const model of modelPricing) {
      expect(validStatuses.has(model.lifecycleStatus)).toBe(true)
      if (model.lifecycleStatus !== 'active') {
        expect(model.deprecationNote?.trim().length ?? 0).toBeGreaterThan(10)
        expect(model.deprecationSource).toBeDefined()
        expect(model.deprecationSource?.sourceUrls.length ?? 0).toBeGreaterThan(0)
        for (const url of model.deprecationSource?.sourceUrls ?? []) {
          expect(new URL(url).protocol).toBe('https:')
        }
        expect(model.deprecationSource?.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      }
    }

    const byId = new Map(modelPricing.map((model) => [model.modelId, model]))
    expect(byId.get('gemini-2.5-flash-lite')?.lifecycleStatus).toBe('transition-recommended')
    expect(byId.get('deepseek-v4-pro')?.lifecycleStatus).toBe('phasing-out')
    expect(byId.get('llama-3.3-70b-versatile')?.lifecycleStatus).toBe('deprecated')
    expect(byId.get('meta-llama/llama-4-scout-17b-16e-instruct')?.lifecycleStatus).toBe(
      'deprecated',
    )
    expect(byId.get('llama-3.1-8b-instant')?.lifecycleStatus).toBe('deprecated')
    expect(byId.get('qwen/qwen3.8-27b')?.lifecycleStatus).toBe('active')
    expect(byId.get('qwen/qwen3.8-27b')?.pricingVerified).toBe(false)
    expect(byId.get('openai/gpt-oss-120b')?.lifecycleStatus).toBe('active')
    expect(byId.get('openai/gpt-oss-120b')?.pricingVerified).toBe(false)
    expect(byId.get('openai/gpt-oss-20b')?.lifecycleStatus).toBe('active')
    expect(byId.get('openai/gpt-oss-20b')?.pricingVerified).toBe(false)
  })
})
