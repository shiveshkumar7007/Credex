import { describe, expect, it } from 'vitest'
import type { SqlQueryExecutor } from './rate-limit.js'
import {
  INSERT_LEAD_SQL,
  INSERT_REPORT_SQL,
  SELECT_EXISTING_LEAD_SQL,
  SELECT_REPORT_BY_ID_SQL,
  UPDATE_LEAD_EMAIL_STATUS_SQL,
  createReportStore,
} from './reports.js'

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

function createInMemoryReportExecutor() {
  const reports = new Map<
    string,
    { id: string; workload: unknown; result: unknown; created_at: string }
  >()
  const leads = new Map<
    string,
    { id: string; email: string; reportId: string; intent: string; emailStatus: string }
  >()

  const executor: SqlQueryExecutor = {
    async query(text, values = []) {
      if (text === INSERT_REPORT_SQL) {
        const id = String(values[0])
        const workload = JSON.parse(String(values[1]))
        const result = JSON.parse(String(values[2]))
        const row = {
          id,
          workload,
          result,
          created_at: '2026-12-23T10:00:00.000Z',
        }
        reports.set(id, row)
        return { rows: [row] }
      }

      if (text === SELECT_REPORT_BY_ID_SQL) {
        const row = reports.get(String(values[0]))
        return { rows: row ? [row] : [] }
      }

      if (text === INSERT_LEAD_SQL) {
        const id = String(values[0])
        const email = String(values[1])
        const reportId = String(values[5])
        const intent = String(values[6])
        const uniqueKey = `${email}|${reportId}|${intent}`
        if (leads.has(uniqueKey)) {
          return { rows: [] }
        }
        leads.set(uniqueKey, { id, email, reportId, intent, emailStatus: 'pending' })
        return { rows: [{ id, created_at: '2026-12-23T10:01:00.000Z' }] }
      }

      if (text === SELECT_EXISTING_LEAD_SQL) {
        const uniqueKey = `${String(values[0])}|${String(values[1])}|${String(values[2])}`
        const found = leads.get(uniqueKey)
        return { rows: found ? [{ id: found.id }] : [] }
      }

      if (text === UPDATE_LEAD_EMAIL_STATUS_SQL) {
        const targetId = String(values[0])
        const status = String(values[1])
        for (const lead of leads.values()) {
          if (lead.id === targetId) {
            lead.emailStatus = status
          }
        }
        return { rows: [] }
      }

      throw new Error(`Unexpected SQL: ${text}`)
    },
  }

  return { executor, reports, leads }
}

describe('createReportStore', () => {
  it('recomputes report totals deterministically, deduplicates leads, tracks email status, and keeps public read PII-free', async () => {
    const { executor, leads } = createInMemoryReportExecutor()
    let counter = 0
    const store = createReportStore(executor, () => {
      counter += 1
      return `report_id_00000000${counter}`
    })

    const created = await store.createReport({
      workload: [sampleLine],
      restrictToProviders: [],
    })
    expect(created.result.totals.currentMonthly).toBe(236)

    const firstLead = await store.createLead({
      email: 'Alice@Example.com',
      company: 'Acme',
      role: 'CTO',
      spendBand: '5k-25k',
      reportId: created.id,
      intent: 'report',
      website: '',
    })
    expect(firstLead).toEqual({ id: 'report_id_000000002', duplicate: false })

    const dupLead = await store.createLead({
      email: 'alice@example.com',
      company: 'Acme',
      role: 'CTO',
      spendBand: '5k-25k',
      reportId: created.id,
      intent: 'report',
      website: '',
    })
    expect(dupLead).toEqual({ id: 'report_id_000000002', duplicate: true })
    expect(leads.size).toBe(1)

    await store.updateLeadEmailStatus('report_id_000000002', 'failed', null)
    expect(Array.from(leads.values())[0]?.emailStatus).toBe('failed')

    const publicReport = await store.getReportById(created.id)
    expect(JSON.stringify(publicReport)).not.toContain('alice@example.com')
    expect(JSON.stringify(publicReport)).not.toContain('Acme')
  })

  it('returns null for missing or malformed report IDs and orphan leads', async () => {
    const { executor } = createInMemoryReportExecutor()
    const store = createReportStore(executor)

    expect(await store.getReportById('bad')).toBeNull()
    expect(await store.getReportById('missing_report_id_123')).toBeNull()
    expect(
      await store.createLead({
        email: 'bob@example.com',
        company: null,
        role: null,
        spendBand: null,
        reportId: 'missing_report_id_123',
        intent: 'report',
        website: '',
      }),
    ).toBeNull()
  })
})
