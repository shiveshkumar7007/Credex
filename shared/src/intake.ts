import { z } from 'zod'
import { modelPricing } from './pricing.js'
import {
  providerSchema,
  qualityRequirementSchema,
  taskTypeSchema,
  type Provider,
  type QualityRequirement,
  type TaskType,
  type WorkloadLine,
} from './workload.js'

export const intakeRequestSchema = z
  .object({
    text: z.string().trim().min(10).max(1000),
  })
  .strict()

export const intakeLlmLineSchema = z
  .object({
    modelHint: z.string().trim().min(1).max(128).nullable(),
    requestsPerMonth: z.number().int().min(0).max(1_000_000_000).nullable(),
    averageInputTokens: z.number().int().min(0).max(10_000_000).nullable(),
    averageOutputTokens: z.number().int().min(0).max(10_000_000).nullable(),
    taskType: taskTypeSchema.nullable(),
    qualityRequirement: qualityRequirementSchema.nullable(),
    repeatedPrefixShare: z.number().min(0).max(1).nullable(),
    batchableShare: z.number().min(0).max(1).nullable(),
  })
  .strict()

export const intakeLlmOutputSchema = z
  .object({
    lines: z.array(intakeLlmLineSchema).min(1).max(20),
    assumptions: z.array(z.string().trim().min(1).max(240)).max(20),
    confidence: z.enum(['low', 'medium', 'high']),
  })
  .strict()

export const intakeMappedLineSchema = z
  .object({
    provider: providerSchema.nullable(),
    modelId: z.string().trim().min(1).max(128).nullable(),
    modelHint: z.string().trim().min(1).max(128).nullable(),
    requestsPerMonth: z.number().int().min(0).max(1_000_000_000),
    averageInputTokens: z.number().int().min(0).max(10_000_000),
    averageOutputTokens: z.number().int().min(0).max(10_000_000),
    taskType: taskTypeSchema,
    qualityRequirement: qualityRequirementSchema,
    repeatedPrefixShare: z.number().min(0).max(1),
    batchableShare: z.number().min(0).max(1),
    inferred: z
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
      .strict(),
  })
  .strict()

export const intakeFailureReasonSchema = z.enum([
  'ai-disabled',
  'invalid-input',
  'rate-limited',
  'spend-cap-reached',
  'request-cap-reached',
  'timeout',
  'upstream-error',
  'invalid-json',
  'schema-mismatch',
])

export const intakeSuccessResponseSchema = z
  .object({
    ok: z.literal(true),
    lines: z.array(intakeMappedLineSchema).min(1).max(20),
    assumptions: z.array(z.string().trim().min(1).max(240)).max(20),
    confidence: z.enum(['low', 'medium', 'high']),
    modelUsed: z.string().trim().min(1).max(128),
  })
  .strict()

export const intakeErrorResponseSchema = z
  .object({
    ok: z.literal(false),
    reason: intakeFailureReasonSchema,
    message: z.string().trim().min(1).max(512),
  })
  .strict()

export interface ModelAliasMatch {
  provider: Provider
  modelId: string
  exact: boolean
}

interface AliasRule {
  pattern: RegExp
  provider: Provider
  modelId: string
  exact?: boolean
}

/**
 * Deterministic model-hint alias table. Maps informal user descriptions
 * (e.g. "GPT-4-class", "Claude Sonnet", "Gemini Flash") to active verified
 * catalog models without letting the LLM pick prices or IDs blindly.
 */
const MODEL_ALIAS_RULES: readonly AliasRule[] = [
  {
    pattern: /^gpt[-_\s]?6\.3[-_\s]?astra$/i,
    provider: 'openai',
    modelId: 'gpt-6.3-astra',
    exact: true,
  },
  {
    pattern: /^gpt[-_\s]?6\.2[-_\s]?sol$/i,
    provider: 'openai',
    modelId: 'gpt-6.2-sol',
    exact: true,
  },
  { pattern: /^gpt[-_\s]?6[-_\s]?luna$/i, provider: 'openai', modelId: 'gpt-6-luna', exact: true },
  { pattern: /\bgpt[-_\s]?4o[-_\s]?mini\b/i, provider: 'openai', modelId: 'gpt-6-luna' },
  {
    pattern: /\bgpt[-_\s]?4([-_\s]?class|o|\b)|\bopenai\s+flagship\b/i,
    provider: 'openai',
    modelId: 'gpt-6.2-sol',
  },
  {
    pattern: /\bclaude\s+fable|\bclaude\s+opus\b/i,
    provider: 'anthropic',
    modelId: 'claude-fable-5-2',
  },
  { pattern: /\bclaude\s+sonnet\b/i, provider: 'anthropic', modelId: 'claude-sonnet-5-5' },
  { pattern: /\bclaude\s+haiku\b/i, provider: 'anthropic', modelId: 'claude-haiku-5-5' },
  {
    pattern: /\bgemini\s+(4\s+)?carbon|\bgemini\s+pro\b/i,
    provider: 'google',
    modelId: 'gemini-4-carbon',
  },
  {
    pattern: /\bgemini\s+(4\s+)?hydrogen|\bgemini\s+flash\b/i,
    provider: 'google',
    modelId: 'gemini-4-hydrogen',
  },
  { pattern: /\bmistral\s+large\b/i, provider: 'mistral', modelId: 'mistral-large-4-0' },
  { pattern: /\bmistral\s+small\b/i, provider: 'mistral', modelId: 'mistral-small-4-0-26-03' },
  { pattern: /\bministral\b/i, provider: 'mistral', modelId: 'ministral-3b-2512' },
  { pattern: /\bdeepseek\b/i, provider: 'deepseek', modelId: 'deepseek-flash' },
]

export function resolveModelHint(hint: string | null): ModelAliasMatch | null {
  if (!hint) return null
  const normalized = hint.trim().toLowerCase()
  if (!normalized) return null

  const direct = modelPricing.find(
    (model) =>
      model.lifecycleStatus === 'active' &&
      model.pricingVerified !== false &&
      (model.modelId.toLowerCase() === normalized ||
        model.displayName.toLowerCase() === normalized),
  )
  if (direct) {
    return { provider: direct.provider, modelId: direct.modelId, exact: true }
  }

  for (const rule of MODEL_ALIAS_RULES) {
    if (rule.pattern.test(normalized)) {
      const target = modelPricing.find(
        (model) =>
          model.provider === rule.provider &&
          model.modelId === rule.modelId &&
          model.lifecycleStatus === 'active' &&
          model.pricingVerified !== false,
      )
      if (target) {
        return {
          provider: target.provider,
          modelId: target.modelId,
          exact: Boolean(rule.exact),
        }
      }
    }
  }

  return null
}

const DEFAULT_TASK_TOKENS: Record<
  TaskType,
  { input: number; output: number; prefix: number; batch: number }
> = {
  chat: { input: 1000, output: 300, prefix: 0.4, batch: 0 },
  'classification-extraction': { input: 500, output: 100, prefix: 0.1, batch: 0.5 },
  summarisation: { input: 2000, output: 300, prefix: 0.1, batch: 0.3 },
  'code-generation': { input: 1500, output: 500, prefix: 0.2, batch: 0 },
  'rag-qa': { input: 2500, output: 350, prefix: 0.5, batch: 0 },
  agentic: { input: 3000, output: 600, prefix: 0.3, batch: 0 },
}

export function mapIntakeOutputToLines(output: IntakeLlmOutput): {
  lines: IntakeMappedLine[]
  assumptions: string[]
} {
  const assumptions = [...output.assumptions]

  const lines: IntakeMappedLine[] = output.lines.map((line, index) => {
    const resolved = resolveModelHint(line.modelHint)
    const taskType: TaskType = line.taskType ?? 'chat'
    const qualityRequirement: QualityRequirement = line.qualityRequirement ?? 'good-enough'
    const defaults = DEFAULT_TASK_TOKENS[taskType]

    if (line.modelHint && !resolved) {
      assumptions.push(
        `Line ${index + 1}: could not match model hint "${line.modelHint}" to an active verified catalog model; please choose a provider and model.`,
      )
    } else if (resolved && !resolved.exact && line.modelHint) {
      assumptions.push(
        `Line ${index + 1}: mapped "${line.modelHint}" to catalog model ${resolved.modelId} (marked inferred).`,
      )
    }

    return {
      provider: resolved?.provider ?? null,
      modelId: resolved?.modelId ?? null,
      modelHint: line.modelHint,
      requestsPerMonth: line.requestsPerMonth ?? 10_000,
      averageInputTokens: line.averageInputTokens ?? defaults.input,
      averageOutputTokens: line.averageOutputTokens ?? defaults.output,
      taskType,
      qualityRequirement,
      repeatedPrefixShare: line.repeatedPrefixShare ?? defaults.prefix,
      batchableShare: line.batchableShare ?? defaults.batch,
      inferred: {
        provider: !resolved?.exact,
        modelId: !resolved?.exact,
        requestsPerMonth: line.requestsPerMonth === null,
        averageInputTokens: line.averageInputTokens === null,
        averageOutputTokens: line.averageOutputTokens === null,
        taskType: line.taskType === null,
        qualityRequirement: line.qualityRequirement === null,
        repeatedPrefixShare: line.repeatedPrefixShare === null,
        batchableShare: line.batchableShare === null,
      },
    }
  })

  return { lines, assumptions: assumptions.slice(0, 20) }
}

export function isResolvedWorkloadLine(
  line: IntakeMappedLine,
): line is IntakeMappedLine & WorkloadLine {
  return line.provider !== null && line.modelId !== null
}

export type IntakeRequest = z.infer<typeof intakeRequestSchema>
export type IntakeLlmLine = z.infer<typeof intakeLlmLineSchema>
export type IntakeLlmOutput = z.infer<typeof intakeLlmOutputSchema>
export type IntakeMappedLine = z.infer<typeof intakeMappedLineSchema>
export type IntakeFailureReason = z.infer<typeof intakeFailureReasonSchema>
export type IntakeSuccessResponse = z.infer<typeof intakeSuccessResponseSchema>
export type IntakeErrorResponse = z.infer<typeof intakeErrorResponseSchema>
