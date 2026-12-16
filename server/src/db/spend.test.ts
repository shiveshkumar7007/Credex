import { describe, expect, it } from 'vitest'
import {
  DEFAULT_DAILY_LLM_SPEND_CAP_USD,
  READ_DAILY_SPEND_SQL,
  RECORD_DAILY_SPEND_SQL,
  recordDailyLlmSpend,
  type SpendQueryExecutor,
} from './spend.js'

function createInMemorySpendExecutor(): {
  executor: SpendQueryExecutor
  totalsByDay: Map<string, number>
  queries: string[]
} {
  const totalsByDay = new Map<string, number>()
  const queries: string[] = []

  const executor: SpendQueryExecutor = {
    async query(text, values = []) {
      queries.push(text)

      if (text === RECORD_DAILY_SPEND_SQL) {
        const amountUsd = Number(values[0])
        const day = String(values[1])
        const capUsd = Number(values[2])
        const current = totalsByDay.get(day) ?? 0
        const next = Number((current + amountUsd).toFixed(6))

        if (next > capUsd) {
          return { rows: [] }
        }

        totalsByDay.set(day, next)
        return {
          rows: [{ day, spend_usd: next.toFixed(6) }],
        }
      }

      if (text === READ_DAILY_SPEND_SQL) {
        const day = String(values[0])
        const current = totalsByDay.get(day)
        if (current === undefined) {
          return { rows: [] }
        }
        return {
          rows: [{ spend_usd: current.toFixed(6) }],
        }
      }

      throw new Error(`Unexpected SQL query: ${text}`)
    },
  }

  return { executor, totalsByDay, queries }
}

describe('recordDailyLlmSpend', () => {
  it('uses an atomic INSERT ON CONFLICT DO UPDATE statement and accumulates spend up to the cap', async () => {
    const { executor, totalsByDay, queries } = createInMemorySpendExecutor()

    const first = await recordDailyLlmSpend(executor, {
      day: '2026-12-16',
      amountUsd: 2.25,
    })
    const second = await recordDailyLlmSpend(executor, {
      day: '2026-12-16',
      amountUsd: 2.75,
    })

    expect(first).toEqual({
      allowed: true,
      day: '2026-12-16',
      spendUsd: 2.25,
      capUsd: DEFAULT_DAILY_LLM_SPEND_CAP_USD,
    })
    expect(second).toEqual({
      allowed: true,
      day: '2026-12-16',
      spendUsd: 5,
      capUsd: DEFAULT_DAILY_LLM_SPEND_CAP_USD,
    })
    expect(totalsByDay.get('2026-12-16')).toBe(5)
    expect(queries[0]).toContain('ON CONFLICT (day) DO UPDATE')
    expect(queries[0]).toContain('SET spend_usd = llm_spend.spend_usd + $1::numeric')
  })

  it('refuses further charges once the daily cap is reached without mutating stored spend', async () => {
    const { executor, totalsByDay } = createInMemorySpendExecutor()

    await recordDailyLlmSpend(executor, {
      day: '2026-12-16',
      amountUsd: 4.5,
    })

    const refused = await recordDailyLlmSpend(executor, {
      day: '2026-12-16',
      amountUsd: 0.51,
    })

    expect(refused).toEqual({
      allowed: false,
      day: '2026-12-16',
      spendUsd: 4.5,
      capUsd: 5,
    })
    expect(totalsByDay.get('2026-12-16')).toBe(4.5)
  })

  it('refuses a single charge above the daily cap and rejects invalid input', async () => {
    const { executor, totalsByDay } = createInMemorySpendExecutor()

    const refused = await recordDailyLlmSpend(executor, {
      day: '2026-12-16',
      amountUsd: 5.01,
    })

    expect(refused).toEqual({
      allowed: false,
      day: '2026-12-16',
      spendUsd: 0,
      capUsd: 5,
    })
    expect(totalsByDay.size).toBe(0)

    await expect(
      recordDailyLlmSpend(executor, {
        day: '2026/12/16',
        amountUsd: 1,
      }),
    ).rejects.toThrow()
    await expect(
      recordDailyLlmSpend(executor, {
        day: '2026-12-16',
        amountUsd: 0,
      }),
    ).rejects.toThrow()
  })
})
