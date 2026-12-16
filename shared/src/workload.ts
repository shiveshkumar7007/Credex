import { z } from 'zod'
import { modelPricing } from './pricing.js'

export const providerSchema = z.enum([
  'openai',
  'anthropic',
  'google',
  'mistral',
  'deepseek',
  'groq',
])

export const modelIdSchema = z.string().trim().min(1).max(128)

export const taskTypeSchema = z.enum([
  'chat',
  'classification-extraction',
  'summarisation',
  'code-generation',
  'rag-qa',
  'agentic',
])

export const qualityRequirementSchema = z.enum([
  'must-stay-frontier',
  'good-enough',
  'cheapest-that-works',
])

const inferenceFlagsSchema = z
  .object({
    provider: z.boolean(),
    modelId: z.boolean(),
    requestsPerMonth: z.boolean(),
    averageInputTokens: z.boolean(),
    averageOutputTokens: z.boolean(),
    taskType: z.boolean(),
    qualityRequirement: z.boolean(),
    repeatedPrefixShare: z.boolean(),
    batchableShare: z.boolean(),
  })
  .strict()

export const workloadLineSchema = z
  .object({
    provider: providerSchema,
    modelId: modelIdSchema,
    requestsPerMonth: z.number().int().min(0).max(1_000_000_000),
    averageInputTokens: z.number().int().min(0).max(10_000_000),
    averageOutputTokens: z.number().int().min(0).max(10_000_000),
    taskType: taskTypeSchema,
    qualityRequirement: qualityRequirementSchema,
    repeatedPrefixShare: z.number().min(0).max(1),
    batchableShare: z.number().min(0).max(1),
    inferred: inferenceFlagsSchema,
  })
  .strict()
  .superRefine((line, context) => {
    const knownModel = modelPricing.find((model) => model.modelId === line.modelId)
    if (knownModel && knownModel.provider !== line.provider) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['provider'],
        message: `Model ${line.modelId} belongs to ${knownModel.provider}, not ${line.provider}`,
      })
    }
  })

export type Provider = z.infer<typeof providerSchema>
export type ModelId = z.infer<typeof modelIdSchema>
export type TaskType = z.infer<typeof taskTypeSchema>
export type QualityRequirement = z.infer<typeof qualityRequirementSchema>
export type WorkloadLine = z.infer<typeof workloadLineSchema>
