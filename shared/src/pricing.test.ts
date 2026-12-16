import { expect, it } from 'vitest'
import { hostedLlamaTodoModels, modelPricing } from './pricing.js'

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
      expect(model.batch.discountFraction).toBeLessThanOrEqual(1)
    }
    if (model.longContext?.batch) {
      expect(model.longContext.batch.discountFraction).toBeLessThanOrEqual(1)
    }
  }
})

it('covers all six providers while keeping Groq prices explicitly unverified', () => {
  const coveredProviders = new Set([
    ...modelPricing.map((model) => model.provider),
    ...hostedLlamaTodoModels.map((model) => model.provider),
  ])

  expect(coveredProviders).toEqual(
    new Set(['openai', 'anthropic', 'google', 'mistral', 'deepseek', 'groq']),
  )

  for (const model of hostedLlamaTodoModels) {
    expect(model.pricingStatus).toBe('TODO: verify')
    expect(model.sourceUrl).toMatch(/^https:\/\//)
  }
})
