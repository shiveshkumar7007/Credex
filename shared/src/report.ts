import { z } from 'zod'
import { modelIdSchema, providerSchema, workloadLineSchema } from './workload.js'

export const workloadLinesSchema = z.array(workloadLineSchema).min(1).max(20)

export const qualityTierSchema = z.enum(['frontier', 'mid', 'small'])

export const leverSavingsSchema = z
  .object({
    downgrade: z.number().min(0),
    caching: z.number().min(0),
    batch: z.number().min(0),
    routing: z.number().min(0),
    committedCapacity: z.number().min(0),
  })
  .strict()

export const modelOptionSchema = z
  .object({
    modelId: modelIdSchema,
    displayName: z.string().trim().min(1).max(128),
    estimatedFinalCost: z.number().min(0),
    tier: qualityTierSchema,
    tradeOff: z.string().trim().min(1).max(256),
    creator: z.string().trim().min(1).max(64).optional(),
    hostingProvider: z.string().trim().min(1).max(64).optional(),
    latencyClass: z.enum(['ultra-low', 'low', 'medium', 'high']).nullable().optional(),
    contextWindowTokens: z.number().int().min(0).nullable().optional(),
    paretoOptimal: z.boolean().optional(),
  })
  .strict()

export const engineWarningCodeSchema = z.enum([
  'current-below-requirement',
  'current-model-deprecated',
  'long-context-applied',
  'large-savings',
])

export const engineWarningSchema = z
  .object({
    code: engineWarningCodeSchema,
    message: z.string().trim().min(1).max(512),
  })
  .strict()

export const engineLineResultSchema = z
  .object({
    currentModelId: modelIdSchema,
    recommendedModelId: modelIdSchema,
    currentCost: z.number().min(0),
    finalCost: z.number().min(0),
    optimisationSavings: z.number().min(0),
    meterlineSavings: z.number().min(0),
    annualSavings: z.number().min(0),
    savings: leverSavingsSchema,
    reason: z.string().trim().min(1).max(512),
    warnings: z.array(engineWarningSchema),
    topOptions: z.array(modelOptionSchema).max(3),
    costPerRequest: z.number().min(0).optional(),
    costPerThousandRequests: z.number().min(0).optional(),
    confidence: z.enum(['low', 'medium', 'high']).optional(),
    missingInputs: z.array(z.string().trim().min(1).max(512)).optional(),
  })
  .strict()

export const engineResultSchema = z
  .object({
    lines: z.array(engineLineResultSchema).min(1).max(20),
    totals: z
      .object({
        currentMonthly: z.number().min(0),
        optimisedMonthly: z.number().min(0),
        monthlySavings: z.number().min(0),
        optimisationSavings: z.number().min(0),
        meterlineSavings: z.number().min(0),
        annualSavings: z.number().min(0),
        perLever: leverSavingsSchema,
      })
      .strict(),
    highSavings: z.boolean(),
    lowSavings: z.boolean(),
    alreadyEfficient: z.boolean(),
  })
  .strict()

export const reportIdSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_-]{12,64}$/)

export const reportRecordSchema = z
  .object({
    id: reportIdSchema,
    workload: workloadLinesSchema,
    result: engineResultSchema,
    createdAt: z.coerce.date(),
  })
  .strict()

export const spendBandSchema = z.enum(['under-1k', '1k-5k', '5k-25k', '25k-100k', 'over-100k'])

export const leadIntentSchema = z.enum(['report', 'price-alert'])

export const leadInputSchema = z
  .object({
    email: z.string().trim().email().max(320),
    company: z.string().trim().min(1).max(160).nullable().optional().default(null),
    role: z.string().trim().min(1).max(120).nullable().optional().default(null),
    spendBand: spendBandSchema.nullable().optional().default(null),
    reportId: reportIdSchema,
    intent: leadIntentSchema.default('report'),
    // Honeypot field — real users leave it empty; bots fill it.
    website: z.string().max(200).optional().default(''),
  })
  .strict()

export const leadRecordSchema = z
  .object({
    id: reportIdSchema,
    email: z.string().trim().email().max(320),
    company: z.string().trim().min(1).max(160).nullable(),
    role: z.string().trim().min(1).max(120).nullable(),
    spendBand: spendBandSchema.nullable(),
    reportId: reportIdSchema,
    intent: leadIntentSchema,
    emailStatus: z.enum(['pending', 'sent', 'disabled', 'failed', 'skipped']),
    emailSentAt: z.coerce.date().nullable(),
    createdAt: z.coerce.date(),
  })
  .strict()

export const llmSpendInputSchema = z
  .object({
    day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    amountUsd: z.number().positive().finite(),
    dailyCapUsd: z.number().positive().finite().default(5),
  })
  .strict()

export const rateLimitRecordSchema = z
  .object({
    key: z.string().trim().min(1).max(256),
    windowStart: z.coerce.date(),
    count: z.number().int().min(0),
  })
  .strict()

export const createReportRequestSchema = z
  .object({
    workload: workloadLinesSchema,
    restrictToProviders: z.array(providerSchema).max(10).default([]),
  })
  .strict()

export const createReportResponseSchema = z
  .object({
    id: reportIdSchema,
    url: z.string().trim().min(1).max(256),
    sharePath: z.string().trim().min(1).max(128),
    result: engineResultSchema,
  })
  .strict()

export const publicReportResponseSchema = z
  .object({
    id: reportIdSchema,
    workload: workloadLinesSchema,
    result: engineResultSchema,
    createdAt: z.string().datetime(),
  })
  .strict()

export const emailDeliveryStatusSchema = z.enum(['sent', 'disabled', 'failed', 'skipped'])

export const createLeadResponseSchema = z
  .object({
    leadId: reportIdSchema,
    saved: z.literal(true),
    duplicate: z.boolean().optional(),
    emailSent: z.boolean(),
    emailStatus: emailDeliveryStatusSchema,
  })
  .strict()

export type SpendBand = z.infer<typeof spendBandSchema>
export type LeadIntent = z.infer<typeof leadIntentSchema>
export type ReportRecord = z.infer<typeof reportRecordSchema>
export type LeadInput = z.infer<typeof leadInputSchema>
export type LeadRecord = z.infer<typeof leadRecordSchema>
export type LlmSpendInput = z.infer<typeof llmSpendInputSchema>
export type RateLimitRecord = z.infer<typeof rateLimitRecordSchema>
export type CreateReportRequest = z.infer<typeof createReportRequestSchema>
export type CreateReportResponse = z.infer<typeof createReportResponseSchema>
export type PublicReportResponse = z.infer<typeof publicReportResponseSchema>
export type EmailDeliveryStatus = z.infer<typeof emailDeliveryStatusSchema>
export type CreateLeadResponse = z.infer<typeof createLeadResponseSchema>
