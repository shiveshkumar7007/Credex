import { Pool } from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { consumeRateLimit } from './rate-limit.js'
import { createReportStore } from './reports.js'
import { recordDailyLlmSpend } from './spend.js'

const testDatabaseUrl = process.env.TEST_DATABASE_URL?.trim()
const describeIfPostgres = testDatabaseUrl ? describe : describe.skip

const sampleLine = {
  provider: 'openai' as const,
  modelId: 'gpt-6.2-sol',
  requestsPerMonth: 40_000,
  averageInputTokens: 1_200,
  averageOutputTokens: 350,
  taskType: 'chat' as const,
  qualityRequirement: 'good-enough' as const,
  repeatedPrefixShare: 0.6,
  batchableShare: 0.25,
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

describeIfPostgres('Postgres integration tests (TEST_DATABASE_URL)', () => {
  let pool: Pool

  beforeAll(async () => {
    pool = new Pool({
      connectionString: testDatabaseUrl,
      ssl: testDatabaseUrl?.includes('sslmode=disable') ? false : { rejectUnauthorized: true },
      connectionTimeoutMillis: 5_000,
    })
    await pool.query('SELECT 1')
  })

  afterAll(async () => {
    await pool.end()
  })

  it('enforces atomic fixed-window rate limits against real Postgres', async () => {
    const key = `it-rate-${Date.now()}`
    const t0 = new Date('2026-12-23T12:00:00.000Z')
    try {
      const first = await consumeRateLimit(pool, { key, limit: 2, windowSeconds: 60, now: t0 })
      const second = await consumeRateLimit(pool, { key, limit: 2, windowSeconds: 60, now: t0 })
      const third = await consumeRateLimit(pool, { key, limit: 2, windowSeconds: 60, now: t0 })
      expect(first.allowed).toBe(true)
      expect(second.allowed).toBe(true)
      expect(third.allowed).toBe(false)
      expect(third.retryAfterSeconds).toBeGreaterThan(0)
    } finally {
      await pool.query('DELETE FROM rate_limits WHERE key = $1', [key])
    }
  })

  it('enforces atomic daily LLM spend cap against real Postgres', async () => {
    const day = '2099-12-31'
    try {
      const a = await recordDailyLlmSpend(pool, { day, amountUsd: 1.5, dailyCapUsd: 2 })
      const b = await recordDailyLlmSpend(pool, { day, amountUsd: 0.75, dailyCapUsd: 2 })
      expect(a).toMatchObject({ allowed: true, spendUsd: 1.5, capUsd: 2 })
      expect(b).toMatchObject({ allowed: false, spendUsd: 1.5, capUsd: 2 })
    } finally {
      await pool.query('DELETE FROM llm_spend WHERE day = $1::date', [day])
    }
  })

  it('creates reports, deduplicates leads by (email, report_id, intent), and keeps public reads PII-free', async () => {
    const store = createReportStore(pool)
    let createdId = ''
    try {
      const created = await store.createReport({
        workload: [sampleLine],
        restrictToProviders: [],
      })
      createdId = created.id
      expect(created.result.totals.currentMonthly).toBe(236)

      const lead1 = await store.createLead({
        email: 'Integration@Example.com',
        company: 'Private Co',
        role: 'Engineer',
        spendBand: '1k-5k',
        reportId: created.id,
        intent: 'report',
        website: '',
      })
      const lead2 = await store.createLead({
        email: 'integration@example.com',
        company: 'Private Co',
        role: 'Engineer',
        spendBand: '1k-5k',
        reportId: created.id,
        intent: 'report',
        website: '',
      })
      expect(lead1?.duplicate).toBe(false)
      expect(lead2?.duplicate).toBe(true)
      expect(lead2?.id).toBe(lead1?.id)

      await store.updateLeadEmailStatus(lead1!.id, 'disabled', null)

      const publicReport = await store.getReportById(created.id)
      expect(publicReport).not.toBeNull()
      expect(JSON.stringify(publicReport)).not.toContain('integration@example.com')
      expect(JSON.stringify(publicReport)).not.toContain('Private Co')
    } finally {
      if (createdId) {
        await pool.query('DELETE FROM reports WHERE id = $1', [createdId])
      }
    }
  })
})
