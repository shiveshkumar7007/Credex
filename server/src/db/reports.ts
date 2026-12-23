import {
  DEFAULT_ENGINE_CONFIG,
  calculateEngine,
  createReportRequestSchema,
  engineResultSchema,
  leadInputSchema,
  reportIdSchema,
  workloadLinesSchema,
  type CreateReportRequest,
  type EngineResult,
  type LeadInput,
  type PublicReportResponse,
} from '@credex/shared'
import { nanoid } from 'nanoid'
import type { SqlQueryExecutor } from './rate-limit.js'

export const INSERT_REPORT_SQL = `
  INSERT INTO reports (id, workload, result)
  VALUES ($1, $2::jsonb, $3::jsonb)
  RETURNING id, workload, result, created_at::text AS created_at
`.trim()

export const SELECT_REPORT_BY_ID_SQL = `
  SELECT id, workload, result, created_at::text AS created_at
  FROM reports
  WHERE id = $1
`.trim()

export const INSERT_LEAD_SQL = `
  INSERT INTO leads (id, email, company, role, spend_band, report_id)
  VALUES ($1, $2, $3, $4, $5, $6)
  RETURNING id, created_at::text AS created_at
`.trim()

export interface StoredReportRow {
  id: string
  workload: unknown
  result: unknown
  created_at: string | Date
}

export interface ReportStore {
  createReport: (input: CreateReportRequest) => Promise<{
    id: string
    sharePath: string
    result: EngineResult
  }>
  getReportById: (id: string) => Promise<PublicReportResponse | null>
  createLead: (input: LeadInput) => Promise<{ id: string } | null>
}

function toIsoTimestamp(value: string | Date): string {
  if (value instanceof Date) {
    return value.toISOString()
  }
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString()
}

export function createReportStore(
  executor: SqlQueryExecutor,
  generateId: () => string = () => nanoid(21),
): ReportStore {
  return {
    async createReport(input) {
      const parsed = createReportRequestSchema.parse(input)
      // Always recompute deterministically on the server; never trust client totals.
      const result = calculateEngine(parsed.workload, {
        ...DEFAULT_ENGINE_CONFIG,
        restrictToProviders: parsed.restrictToProviders,
      })
      const id = reportIdSchema.parse(generateId())

      await executor.query(INSERT_REPORT_SQL, [
        id,
        JSON.stringify(parsed.workload),
        JSON.stringify(result),
      ])

      return {
        id,
        sharePath: `/r/${id}`,
        result,
      }
    },

    async getReportById(rawId) {
      const parsedId = reportIdSchema.safeParse(rawId)
      if (!parsedId.success) {
        return null
      }

      const queryResult = await executor.query(SELECT_REPORT_BY_ID_SQL, [parsedId.data])
      const row = queryResult.rows[0] as StoredReportRow | undefined
      if (!row) {
        return null
      }

      const workload = workloadLinesSchema.parse(row.workload)
      const result = engineResultSchema.parse(row.result)
      return {
        id: reportIdSchema.parse(row.id),
        workload,
        result,
        createdAt: toIsoTimestamp(row.created_at),
      }
    },

    async createLead(input) {
      const parsed = leadInputSchema.parse(input)
      const existing = await executor.query(SELECT_REPORT_BY_ID_SQL, [parsed.reportId])
      if (!existing.rows[0]) {
        return null
      }

      const leadId = reportIdSchema.parse(generateId())
      await executor.query(INSERT_LEAD_SQL, [
        leadId,
        parsed.email,
        parsed.company,
        parsed.role,
        parsed.spendBand,
        parsed.reportId,
      ])

      return { id: leadId }
    },
  }
}
