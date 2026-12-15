import { expect, it } from 'vitest'
import { modelPricing } from './pricing.js'

const sources = modelPricing.flatMap((model) => {
  const modelSources = [model.standard.source, model.promptCache.source, model.batch.source]

  if (model.longContext) {
    modelSources.push(
      model.longContext.standard.source,
      model.longContext.promptCache.source,
      model.longContext.batch.source,
    )
  }

  return modelSources
})

const prices = modelPricing.flatMap((model) => {
  const modelPrices = [
    model.standard.inputPerMillion,
    model.standard.outputPerMillion,
    model.promptCache.writePerMillion,
    model.promptCache.readPerMillion,
    model.batch.inputPerMillion,
    model.batch.outputPerMillion,
    model.batch.discountFraction,
  ]

  if (model.longContext) {
    modelPrices.push(
      model.longContext.standard.inputPerMillion,
      model.longContext.standard.outputPerMillion,
      model.longContext.promptCache.writePerMillion,
      model.longContext.promptCache.readPerMillion,
      model.longContext.batch.inputPerMillion,
      model.longContext.batch.outputPerMillion,
      model.longContext.batch.discountFraction,
    )
  }

  return modelPrices
})

it('has an HTTPS source URL and checked date for every pricing entry', () => {
  expect(sources.length).toBeGreaterThan(0)

  for (const source of sources) {
    expect(source.sourceUrl).toMatch(/^https:\/\//)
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
    expect(model.batch.discountFraction).toBeLessThanOrEqual(1)
    if (model.longContext) {
      expect(model.longContext.batch.discountFraction).toBeLessThanOrEqual(1)
    }
  }
})
