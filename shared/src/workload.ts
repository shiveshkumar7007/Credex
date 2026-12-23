import { z } from 'zod'
import { modelPricing } from './pricing.js'

export const providerSchema = z.enum([
  'openai',
  'anthropic',
  'google',
  'mistral',
  'deepseek',
  'groq',
  'together',
  'fireworks',
  'xai',
  'cohere',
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

export const workloadCategorySchema = z.enum([
  'general-chat',
  'customer-support',
  'classification',
  'information-extraction',
  'summarization',
  'code-generation',
  'code-review',
  'rag',
  'document-processing',
  'embeddings',
  'reranking',
  'agentic-workflows',
  'tool-using-agents',
  'multimodal',
  'batch-processing',
])

export const qualityRequirementSchema = z.enum([
  'must-stay-frontier',
  'good-enough',
  'cheapest-that-works',
])

export const dataResidencyRequirementSchema = z.enum(['any', 'us-only', 'eu-only'])

export const reliabilityTierSchema = z.enum(['standard', 'high', 'mission-critical'])

export const optimizationPrioritySchema = z.enum([
  'balanced',
  'lowest-cost',
  'highest-quality',
  'lowest-latency',
  'data-residency',
  'operational-simplicity',
])

export const tokenDistributionSchema = z
  .object({
    inputP50: z.number().int().min(0).max(10_000_000).optional(),
    inputP95: z.number().int().min(0).max(10_000_000).optional(),
    outputP50: z.number().int().min(0).max(10_000_000).optional(),
    outputP95: z.number().int().min(0).max(10_000_000).optional(),
  })
  .strict()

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
    // Optional advanced workload intelligence fields (backwards compatible)
    name: z.string().trim().min(1).max(120).optional(),
    purpose: z.string().trim().min(1).max(300).optional(),
    category: workloadCategorySchema.optional(),
    tokenDistribution: tokenDistributionSchema.optional(),
    cacheHitRateOverride: z.number().min(0).max(1).optional(),
    maxLatencyMs: z.number().int().min(50).max(600_000).optional(),
    maxCostPerRequestUsd: z.number().min(0).max(1000).optional(),
    requiredContextTokens: z.number().int().min(0).max(10_000_000).optional(),
    requiresStructuredOutput: z.boolean().optional(),
    requiresFunctionCalling: z.boolean().optional(),
    requiresReasoning: z.boolean().optional(),
    requiresStreaming: z.boolean().optional(),
    requiresMultimodal: z.boolean().optional(),
    dataResidency: dataResidencyRequirementSchema.optional(),
    reliabilityTier: reliabilityTierSchema.optional(),
    peakToAverageRatio: z.number().min(1).max(100).optional(),
    monthlyGrowthRate: z.number().min(-0.9).max(5).optional(),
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
export type WorkloadCategory = z.infer<typeof workloadCategorySchema>
export type QualityRequirement = z.infer<typeof qualityRequirementSchema>
export type DataResidencyRequirement = z.infer<typeof dataResidencyRequirementSchema>
export type ReliabilityTier = z.infer<typeof reliabilityTierSchema>
export type OptimizationPriority = z.infer<typeof optimizationPrioritySchema>
export type TokenDistribution = z.infer<typeof tokenDistributionSchema>
export type WorkloadLine = z.infer<typeof workloadLineSchema>

export const WORKLOAD_CATEGORY_TO_TASK_TYPE: Readonly<Record<WorkloadCategory, TaskType>> = {
  'general-chat': 'chat',
  'customer-support': 'chat',
  classification: 'classification-extraction',
  'information-extraction': 'classification-extraction',
  summarization: 'summarisation',
  'code-generation': 'code-generation',
  'code-review': 'code-generation',
  rag: 'rag-qa',
  'document-processing': 'summarisation',
  embeddings: 'classification-extraction',
  reranking: 'classification-extraction',
  'agentic-workflows': 'agentic',
  'tool-using-agents': 'agentic',
  multimodal: 'chat',
  'batch-processing': 'classification-extraction',
}
