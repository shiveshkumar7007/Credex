import type { EngineResult, WorkloadLine } from '@credex/shared'
import {
  date,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core'

export const reports = pgTable('reports', {
  id: text('id').primaryKey(),
  workload: jsonb('workload').$type<WorkloadLine[]>().notNull(),
  result: jsonb('result').$type<EngineResult>().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})

export const leads = pgTable(
  'leads',
  {
    id: text('id').primaryKey(),
    email: text('email').notNull(),
    company: text('company'),
    role: text('role'),
    spendBand: text('spend_band'),
    reportId: text('report_id')
      .notNull()
      .references(() => reports.id, { onDelete: 'cascade' }),
    intent: text('intent').notNull().default('report'),
    emailStatus: text('email_status').notNull().default('pending'),
    emailSentAt: timestamp('email_sent_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('leads_email_report_intent_idx').on(table.email, table.reportId, table.intent),
  ],
)

export const llmSpend = pgTable('llm_spend', {
  day: date('day', { mode: 'string' }).primaryKey(),
  spendUsd: numeric('spend_usd', { precision: 12, scale: 6 }).notNull().default('0'),
})

export const rateLimits = pgTable('rate_limits', {
  key: text('key').primaryKey(),
  windowStart: timestamp('window_start', { withTimezone: true }).notNull(),
  count: integer('count').notNull().default(0),
})

export const schema = {
  reports,
  leads,
  llmSpend,
  rateLimits,
}
