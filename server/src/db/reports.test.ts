import { describe, expect, it } from 'vitest'
import {
  INSERT_LEAD_SQL,
  INSERT_REPORT_SQL,
  SELECT_REPORT_BY_ID_SQL,
  createReportStore,
} from './reports.js'
import type { SqlQueryExecutor } from './rate-limit.js'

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
  const leads: Array<{ id: string; email: string; reportId: string }> = []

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
        const id = String(values[0])
        const row = reports.get(id)
        return { rows: row ? [row] : [] }
      }

      if (text === INSERT_LEAD_SQL) {
        leads.push({
          id: String(values[0]),
          email: String(values[1]),
          reportId: String(values[5]),
        })
        return {
          rows: [{ id: String(values[0]), created_at: '2026-12-23T10:01:00.000Z' }],
        }
      }

      throw new Error(`Unexpected SQL: ${text}`)
    },
  }

  return { executor, reports, leads }
}

describe('createReportStore', () => {
  it('recomputes report totals deterministically and never exposes lead emails on public read', async () => {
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

    expect(created.id).toBe('report_id_000000001')
    expect(created.sharePath).toBe('/r/report_id_000000001')
    expect(created.result.totals.currentMonthly).toBe(236)

    const lead = await store.createLead({
      email: 'alice@example.com',
      company: 'Acme',
      role: 'CTO',
      spendBand: '5k-25k',
      reportId: created.id,
    })
    expect(lead).toEqual({ id: 'report_id_000000002' })
    expect(leads).toHaveLength(1)

    const publicReport = await store.getReportById(created.id)
    expect(publicReport).not.toBeNull()
    expect(JSON.stringify(publicReport)).not.toContain('alice@example.com')
    expect(Object.keys(publicReport ?? {}).sort()).toEqual([
      'createdAt',
      'id',
      'result',
      'workload',
    ])
  })

  it('returns null for missing or malformed report IDs and rejects leads referencing unknown reports', async () => {
    const { executor } = createInMemoryReportExecutor()
    const store = createReportStore(executor)

    expect(await store.getReportById('bad')).toBeNull()
    expect(await store.getReportById('missing_report_id_123')).toBeNull()

    const orphanLead = await store.createLead({
      email: 'bob@example.com',
      company: null,
      role: null,
      spendBand: null,
      reportId: 'missing_report_id_123',
    })
    expect(orphanLead).toBeNull()
  })
})
