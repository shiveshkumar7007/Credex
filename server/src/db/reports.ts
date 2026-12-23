import {
  DEFAULT_ENGINE_CONFIG,
  calculateEngine,
  createReportRequestSchema,
  engineResultSchema,
  leadInputSchema,
  reportIdSchema,
  workloadLinesSchema,
  type CreateReportRequest,
  type EmailDeliveryStatus,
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
  INSERT INTO leads (id, email, company, role, spend_band, report_id, intent, email_status)
  VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending')
  ON CONFLICT (email, report_id, intent) DO NOTHING
  RETURNING id, created_at::text AS created_at
`.trim()

export const SELECT_EXISTING_LEAD_SQL = `
  SELECT id
  FROM leads
  WHERE email = $1 AND report_id = $2 AND intent = $3
  LIMIT 1
`.trim()

export const UPDATE_LEAD_EMAIL_STATUS_SQL = `
  UPDATE leads
  SET email_status = $2, email_sent_at = $3::timestamptz
  WHERE id = $1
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
  createLead: (input: LeadInput) => Promise<{ id: string; duplicate: boolean } | null>
  updateLeadEmailStatus: (
    leadId: string,
    status: EmailDeliveryStatus,
    sentAt: Date | null,
  ) => Promise<void>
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
      const normalizedEmail = parsed.email.toLowerCase()
      const existingReport = await executor.query(SELECT_REPORT_BY_ID_SQL, [parsed.reportId])
      if (!existingReport.rows[0]) {
        return null
      }

      const leadId = reportIdSchema.parse(generateId())
      const inserted = await executor.query(INSERT_LEAD_SQL, [
        leadId,
        normalizedEmail,
        parsed.company ?? null,
        parsed.role ?? null,
        parsed.spendBand ?? null,
        parsed.reportId,
        parsed.intent,
      ])

      const insertedRow = inserted.rows[0] as { id?: string } | undefined
      if (insertedRow?.id) {
        return { id: String(insertedRow.id), duplicate: false }
      }

      const existingLead = await executor.query(SELECT_EXISTING_LEAD_SQL, [
        normalizedEmail,
        parsed.reportId,
        parsed.intent,
      ])
      const foundId = existingLead.rows[0] as { id?: string } | undefined
      return { id: foundId?.id ? String(foundId.id) : leadId, duplicate: true }
    },

    async updateLeadEmailStatus(leadId, status, sentAt) {
      await executor.query(UPDATE_LEAD_EMAIL_STATUS_SQL, [
        leadId,
        status,
        sentAt ? sentAt.toISOString() : null,
      ])
    },
  }
}
