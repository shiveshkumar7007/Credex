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
  it('gives every priced model a specific non-index, non-pricing model or lifecycle URL per task type and flags TODO sources explicitly', () => {
    const todoModels = new Set<string>()
    const expectedTodoModels = new Set([
      'gpt-6.2-sol',
      'gemini-4-hydrogen',
      'mistral-large-4-0',
      'mistral-small-4-0-26-03',
      'deepseek-flash',
      'claude-sonnet-5-5',
      'llama-3.3-70b-versatile',
      'meta-llama/llama-4-scout-17b-16e-instruct',
      'qwen/qwen3.8-27b',
      'openai/gpt-oss-120b',
      'openai/gpt-oss-20b',
      'deepseek-ai/DeepSeek-V4.1-Flash',
      'Qwen/Qwen4-Max',
      'Qwen/Qwen3.5-9B',
      'accounts/fireworks/models/deepseek-v4-1-flash',
      'grok-4.7',
      'grok-4.5',
      'grok-4.3',
      'command-a-03-2025',
      'command-r-08-2024',
      'embed-5-fast',
      'rerank-5-fast',
    ])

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
        expect(['2026-12-17', '2026-12-23']).toContain(placement.checkedOn)
        expect(placement.judgmentNote.length).toBeGreaterThan(0)

        if (placement.sourceStatus === 'todo-verify' || /TODO:/i.test(placement.judgmentNote)) {
          expect(placement.sourceStatus).toBe('todo-verify')
          expect(placement.judgmentNote).toContain('TODO: verify source')
          todoModels.add(model.modelId)
        }
      }
    }

    if (todoModels.size > 0) {
      console.warn(
        `[tiers.test] Flagged ${todoModels.size} models requiring direct tier source verification: ${[...todoModels].join(', ')}`,
      )
    }
    expect(todoModels).toEqual(expectedTodoModels)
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
