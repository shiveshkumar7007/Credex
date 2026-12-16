import { describe, expect, it } from 'vitest'
import { modelPricing } from './pricing.js'
import { getModelTier, isTierAcceptable, modelTierPlacements } from './tiers.js'
import type { TaskType } from './workload.js'

const taskTypes: readonly TaskType[] = [
  'chat',
  'classification-extraction',
  'summarisation',
  'code-generation',
  'rag-qa',
  'agentic',
]

describe('model tiers', () => {
  it('gives every priced model a specific non-index, non-pricing model or lifecycle URL per task type', () => {
    for (const model of modelPricing) {
      const placements = modelTierPlacements[model.modelId]
      expect(placements, `missing tier map for ${model.modelId}`).toBeDefined()
      if (!placements) {
        throw new Error(`missing tier map for ${model.modelId}`)
      }

      for (const taskType of taskTypes) {
        const placement = getModelTier(model.modelId, taskType)
        expect(['frontier', 'mid', 'small']).toContain(placement.tier)
        const parsedUrl = new URL(placement.sourceUrl)
        expect(parsedUrl.protocol).toBe('https:')
        const trimmedPath = parsedUrl.pathname.replace(/\/+$/, '')
        expect(trimmedPath.length).toBeGreaterThan(1)
        expect(trimmedPath).not.toMatch(/\/models$/)
        expect(trimmedPath).not.toMatch(/\/pricing$/)
        expect(placement.checkedOn).toBe('2026-12-17')
        expect(placement.judgmentNote.length).toBeGreaterThan(0)
      }
    }
  })

  it('throws a clear error when a tier placement is missing', () => {
    expect(() => getModelTier('non-existent-model', 'chat')).toThrow(
      'Missing tier placement for model: non-existent-model',
    )
  })

  it('requires at least mid tier for code-generation and agentic even on cheapest-that-works', () => {
    expect(isTierAcceptable('small', 'cheapest-that-works', 'chat')).toBe(true)
    expect(isTierAcceptable('small', 'cheapest-that-works', 'code-generation')).toBe(false)
    expect(isTierAcceptable('small', 'cheapest-that-works', 'agentic')).toBe(false)
    expect(isTierAcceptable('mid', 'cheapest-that-works', 'code-generation')).toBe(true)
    expect(isTierAcceptable('mid', 'good-enough', 'chat')).toBe(true)
    expect(isTierAcceptable('mid', 'must-stay-frontier', 'chat')).toBe(false)
  })
})
