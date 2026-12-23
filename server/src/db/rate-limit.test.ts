import { describe, expect, it } from 'vitest'
import {
  CONSUME_RATE_LIMIT_SQL,
  READ_RATE_LIMIT_SQL,
  consumeRateLimit,
  type SqlQueryExecutor,
} from './rate-limit.js'

function createInMemoryRateLimitExecutor(): SqlQueryExecutor {
  const buckets = new Map<string, { windowStartMs: number; count: number }>()

  return {
    async query(text, values = []) {
      if (text === CONSUME_RATE_LIMIT_SQL) {
        const key = String(values[0])
        const nowMs = Date.parse(String(values[1]))
        const windowSeconds = Number(values[2])
        const limit = Number(values[3])
        const existing = buckets.get(key)

        if (!existing || existing.windowStartMs + windowSeconds * 1000 <= nowMs) {
          const next = { windowStartMs: nowMs, count: 1 }
          buckets.set(key, next)
          return { rows: [{ count: 1, window_start: new Date(nowMs).toISOString() }] }
        }

        if (existing.count >= limit) {
          return { rows: [] }
        }

        existing.count += 1
        return {
          rows: [
            { count: existing.count, window_start: new Date(existing.windowStartMs).toISOString() },
          ],
        }
      }

      if (text === READ_RATE_LIMIT_SQL) {
        const key = String(values[0])
        const existing = buckets.get(key)
        if (!existing) return { rows: [] }
        return {
          rows: [
            { count: existing.count, window_start: new Date(existing.windowStartMs).toISOString() },
          ],
        }
      }

      throw new Error(`Unexpected SQL: ${text}`)
    },
  }
}

describe('consumeRateLimit', () => {
  it('allows requests up to the limit, blocks excess with retryAfterSeconds, and resets after the window', async () => {
    const executor = createInMemoryRateLimitExecutor()
    const t0 = new Date('2026-12-23T10:00:00.000Z')

    const first = await consumeRateLimit(executor, {
      key: 'intake:127.0.0.1',
      limit: 2,
      windowSeconds: 60,
      now: t0,
    })
    const second = await consumeRateLimit(executor, {
      key: 'intake:127.0.0.1',
      limit: 2,
      windowSeconds: 60,
      now: new Date(t0.getTime() + 10_000),
    })
    const blocked = await consumeRateLimit(executor, {
      key: 'intake:127.0.0.1',
      limit: 2,
      windowSeconds: 60,
      now: new Date(t0.getTime() + 20_000),
    })
    const afterWindow = await consumeRateLimit(executor, {
      key: 'intake:127.0.0.1',
      limit: 2,
      windowSeconds: 60,
      now: new Date(t0.getTime() + 61_000),
    })

    expect(first).toEqual({ allowed: true, count: 1, limit: 2, retryAfterSeconds: 0 })
    expect(second).toEqual({ allowed: true, count: 2, limit: 2, retryAfterSeconds: 0 })
    expect(blocked).toEqual({ allowed: false, count: 2, limit: 2, retryAfterSeconds: 40 })
    expect(afterWindow).toEqual({ allowed: true, count: 1, limit: 2, retryAfterSeconds: 0 })
  })
})
