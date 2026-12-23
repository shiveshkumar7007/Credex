import { describe, expect, it, vi } from 'vitest'
import { createIntakeService } from './intake.js'
import { CONSUME_RATE_LIMIT_SQL, READ_RATE_LIMIT_SQL } from '../db/rate-limit.js'
import { READ_DAILY_SPEND_SQL, RECORD_DAILY_SPEND_SQL } from '../db/spend.js'

const validLine = {
  provider: 'openai',
  modelId: 'gpt-6.2-sol',
  requestsPerMonth: 40_000,
  averageInputTokens: 1_200,
  averageOutputTokens: 350,
  taskType: 'chat',
  qualityRequirement: 'good-enough',
  repeatedPrefixShare: 0.6,
  batchableShare: 0.1,
  inferred: {
    provider: false,
    modelId: true,
    requestsPerMonth: false,
    averageInputTokens: true,
    averageOutputTokens: true,
    taskType: false,
    qualityRequirement: true,
    repeatedPrefixShare: true,
    batchableShare: true,
  },
}

describe('createIntakeService', () => {
  it('returns ai-disabled cleanly when AI_ENABLED is false or API key is missing', async () => {
    const disabled = createIntakeService({ aiEnabled: false, apiKey: 'sk-test' })
    const result = await disabled.extractWorkload({
      description: 'Support chatbot handling 40k messages a month on GPT',
      clientIp: '127.0.0.1',
    })
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.status).toBe(503)
      expect(result.reason).toBe('ai-disabled')
    }
  })

  it('validates structured LLM output and preserves inferred flags', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => {
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  lines: [validLine],
                  notes: ['Assumed average token counts from typical support chat turns.'],
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    })

    const service = createIntakeService({
      aiEnabled: true,
      apiKey: 'sk-test',
      fetchImpl: fetchMock,
    })

    const outcome = await service.extractWorkload({
      description: 'Support chatbot handling 40k chats a month on OpenAI.',
      clientIp: '127.0.0.1',
    })

    expect(outcome.ok).toBe(true)
    if (outcome.ok) {
      expect(outcome.data.lines).toHaveLength(1)
      expect(outcome.data.lines[0]?.inferred.averageInputTokens).toBe(true)
      expect(outcome.data.notes).toHaveLength(1)
    }
  })

  it('enforces per-IP rate limit and daily spend cap before calling OpenAI', async () => {
    const fetchMock = vi.fn<typeof fetch>()
    let count = 0
    const rateLimitExecutor = {
      async query(text: string) {
        if (text === CONSUME_RATE_LIMIT_SQL) {
          count += 1
          if (count > 1) return { rows: [] }
          return { rows: [{ count, window_start: '2026-12-23T10:00:00.000Z' }] }
        }
        if (text === READ_RATE_LIMIT_SQL) {
          return { rows: [{ count: 1, window_start: '2026-12-23T10:00:00.000Z' }] }
        }
        throw new Error(`Unexpected SQL: ${text}`)
      },
    }

    const spendExecutor = {
      async query(text: string) {
        if (text === RECORD_DAILY_SPEND_SQL) {
          return { rows: [] }
        }
        if (text === READ_DAILY_SPEND_SQL) {
          return { rows: [{ spend_usd: '5.000000' }] }
        }
        throw new Error(`Unexpected SQL: ${text}`)
      },
    }

    const service = createIntakeService({
      aiEnabled: true,
      apiKey: 'sk-test',
      rateLimitPerHour: 1,
      rateLimitExecutor,
      spendExecutor,
      fetchImpl: fetchMock,
      now: () => new Date('2026-12-23T10:00:10.000Z'),
    })

    const capped = await service.extractWorkload({
      description: 'Nightly ticket tagging job on 200k support tickets.',
      clientIp: '10.0.0.5',
    })
    expect(capped.ok).toBe(false)
    if (!capped.ok) {
      expect(capped.status).toBe(429)
      expect(capped.reason).toBe('spend-cap-reached')
    }

    const limited = await service.extractWorkload({
      description: 'Nightly ticket tagging job on 200k support tickets.',
      clientIp: '10.0.0.5',
    })
    expect(limited.ok).toBe(false)
    if (!limited.ok) {
      expect(limited.status).toBe(429)
      expect(limited.reason).toBe('rate-limited')
    }
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('falls back cleanly with invalid-output when the model returns invalid JSON schema', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => {
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify({ lines: [{ provider: 'openai' }] }) } }],
        }),
        { status: 200 },
      )
    })

    const service = createIntakeService({
      aiEnabled: true,
      apiKey: 'sk-test',
      fetchImpl: fetchMock,
    })

    const outcome = await service.extractWorkload({
      description: 'Classifying 10k invoices a day with Claude.',
      clientIp: '127.0.0.1',
    })
    expect(outcome.ok).toBe(false)
    if (!outcome.ok) {
      expect(outcome.status).toBe(502)
      expect(outcome.reason).toBe('invalid-output')
    }
  })
})
