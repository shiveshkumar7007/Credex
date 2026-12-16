import { expect, it } from 'vitest'
import { modelPricing } from './pricing.js'
import { modelTierPlacements } from './tiers.js'
import type { TaskType } from './workload.js'

const taskTypes: readonly TaskType[] = [
  'chat',
  'classification-extraction',
  'summarisation',
  'code-generation',
  'rag-qa',
  'agentic',
]

it('gives every priced model a sourced tier for every task type', () => {
  for (const model of modelPricing) {
    const placements = modelTierPlacements[model.modelId]
    expect(placements, `missing tier map for ${model.modelId}`).toBeDefined()
    if (!placements) {
      throw new Error(`missing tier map for ${model.modelId}`)
    }

    for (const taskType of taskTypes) {
      const placement = placements[taskType]
      expect(placement, `${model.modelId} missing ${taskType}`).toBeDefined()
      expect(['frontier', 'mid', 'small']).toContain(placement.tier)
      expect(placement.sourceUrl).toMatch(/^https:\/\//)
      expect(placement.checkedOn).toBe('2026-12-16')
      expect(placement.judgmentNote.length).toBeGreaterThan(0)
    }
  }
})
