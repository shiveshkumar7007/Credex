import { intakeResponseSchema, modelPricing, type IntakeResponse } from '@credex/shared'
import { consumeRateLimit, type SqlQueryExecutor } from '../db/rate-limit.js'
import {
  DEFAULT_DAILY_LLM_SPEND_CAP_USD,
  recordDailyLlmSpend,
  type SpendQueryExecutor,
} from '../db/spend.js'

export const DEFAULT_INTAKE_MODEL = 'gpt-4o-mini'
export const DEFAULT_INTAKE_RATE_LIMIT_PER_HOUR = 10
export const DEFAULT_INTAKE_WINDOW_SECONDS = 3600
export const DEFAULT_INTAKE_RESERVED_COST_USD = 0.02
export const DEFAULT_INTAKE_TIMEOUT_MS = 10_000

const CATALOG_SUMMARY = modelPricing
  .filter((model) => model.lifecycleStatus === 'active' && model.pricingVerified !== false)
  .map((model) => `${model.provider}:${model.modelId} (${model.displayName})`)
  .join(', ')

export const INTAKE_SYSTEM_PROMPT = [
  'You extract structured LLM API workload lines from a plain-English description.',
  'Return strictly valid JSON with keys: "lines" (array of 1 to 20 workload objects) and "notes" (array of short strings explaining any assumptions or ambiguities).',
  'Do NOT calculate costs, savings, discounts, or token prices. Output workload parameters only.',
  'Each workload object must contain exact keys:',
  '- provider: one of "openai", "anthropic", "google", "mistral", "deepseek", "groq"',
  '- modelId: an exact modelId matching the provider from this active catalog list:',
  CATALOG_SUMMARY,
  '- requestsPerMonth: integer >= 0',
  '- averageInputTokens: integer >= 0',
  '- averageOutputTokens: integer >= 0',
  '- taskType: one of "chat", "classification-extraction", "summarisation", "code-generation", "rag-qa", "agentic"',
  '- qualityRequirement: one of "must-stay-frontier", "good-enough", "cheapest-that-works"',
  '- repeatedPrefixShare: number between 0 and 1',
  '- batchableShare: number between 0 and 1',
  '- inferred: object with boolean flags for every field above (provider, modelId, requestsPerMonth, averageInputTokens, averageOutputTokens, taskType, qualityRequirement, repeatedPrefixShare, batchableShare).',
  'Whenever a value is NOT explicitly stated by the user, mark its corresponding inferred boolean true and note the assumption in "notes". If a provider or model is ambiguous, choose the closest active catalog entry and set inferred.provider / inferred.modelId to true.',
].join('\n')

export type IntakeFailureReason =
  | 'ai-disabled'
  | 'rate-limited'
  | 'spend-cap-reached'
  | 'timeout'
  | 'invalid-output'
  | 'upstream-error'

export type IntakeOutcome =
  | { ok: true; data: IntakeResponse }
  | {
      ok: false
      status: number
      reason: IntakeFailureReason
      message: string
      retryAfterSeconds?: number
    }

export interface IntakeServiceOptions {
  aiEnabled?: boolean | undefined
  apiKey?: string | undefined
  model?: string | undefined
  dailyCapUsd?: number | undefined
  reservedCostUsd?: number | undefined
  rateLimitPerHour?: number | undefined
  timeoutMs?: number | undefined
  fetchImpl?: typeof fetch | undefined
  spendExecutor?: SpendQueryExecutor | undefined
  rateLimitExecutor?: SqlQueryExecutor | undefined
  now?: (() => Date) | undefined
}

function getTodayUtcDate(now: Date): string {
  return now.toISOString().slice(0, 10)
}

export function createIntakeService(options: IntakeServiceOptions = {}) {
  const fetchImpl = options.fetchImpl ?? fetch
  const nowFn = options.now ?? (() => new Date())
  const rateLimitPerHour = options.rateLimitPerHour ?? DEFAULT_INTAKE_RATE_LIMIT_PER_HOUR
  const reservedCostUsd = options.reservedCostUsd ?? DEFAULT_INTAKE_RESERVED_COST_USD
  const dailyCapUsd = options.dailyCapUsd ?? DEFAULT_DAILY_LLM_SPEND_CAP_USD
  const timeoutMs = options.timeoutMs ?? DEFAULT_INTAKE_TIMEOUT_MS

  return {
    async extractWorkload(input: {
      description: string
      clientIp: string
    }): Promise<IntakeOutcome> {
      const enabled = options.aiEnabled ?? process.env.AI_ENABLED?.trim().toLowerCase() === 'true'
      const apiKey = (options.apiKey ?? process.env.OPENAI_API_KEY)?.trim()
      const model =
        (options.model ?? process.env.OPENAI_INTAKE_MODEL)?.trim() || DEFAULT_INTAKE_MODEL

      if (!enabled || !apiKey) {
        return {
          ok: false,
          status: 503,
          reason: 'ai-disabled',
          message:
            'Plain-English AI intake is currently disabled on this server. Enter your workloads manually below.',
        }
      }

      const now = nowFn()

      if (options.rateLimitExecutor) {
        const limitResult = await consumeRateLimit(options.rateLimitExecutor, {
          key: `intake:${input.clientIp}`,
          limit: rateLimitPerHour,
          windowSeconds: DEFAULT_INTAKE_WINDOW_SECONDS,
          now,
        })
        if (!limitResult.allowed) {
          return {
            ok: false,
            status: 429,
            reason: 'rate-limited',
            message:
              'Too many AI intake requests. Please try again later or enter workloads manually.',
            retryAfterSeconds: limitResult.retryAfterSeconds,
          }
        }
      }

      if (options.spendExecutor) {
        const spendResult = await recordDailyLlmSpend(options.spendExecutor, {
          day: getTodayUtcDate(now),
          amountUsd: reservedCostUsd,
          dailyCapUsd,
        })
        if (!spendResult.allowed) {
          return {
            ok: false,
            status: 429,
            reason: 'spend-cap-reached',
            message:
              'The daily AI intake budget cap has been reached. Please enter your workloads manually below.',
          }
        }
      }

      let response: Response
      try {
        response = await fetchImpl('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model,
            temperature: 0,
            response_format: { type: 'json_object' },
            messages: [
              { role: 'system', content: INTAKE_SYSTEM_PROMPT },
              { role: 'user', content: input.description },
            ],
          }),
          signal: AbortSignal.timeout(timeoutMs),
        })
      } catch (error: unknown) {
        const isTimeout =
          error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')
        return {
          ok: false,
          status: 504,
          reason: isTimeout ? 'timeout' : 'upstream-error',
          message: isTimeout
            ? 'AI intake timed out. Please enter your workloads manually below.'
            : 'AI intake could not reach the upstream model provider. Please use manual entry.',
        }
      }

      if (!response.ok) {
        console.error(`OpenAI intake request failed with status ${response.status}.`)
        return {
          ok: false,
          status: 502,
          reason: 'upstream-error',
          message:
            'AI intake returned an upstream error. Please enter your workloads manually below.',
        }
      }

      try {
        const body = (await response.json()) as {
          choices?: Array<{ message?: { content?: string } }>
        }
        const rawContent = body.choices?.[0]?.message?.content
        if (typeof rawContent !== 'string' || !rawContent.trim()) {
          throw new Error('Missing completion content')
        }
        const parsedJson = JSON.parse(rawContent) as { lines?: unknown; notes?: unknown }
        const validated = intakeResponseSchema.parse({
          lines: parsedJson.lines,
          notes: Array.isArray(parsedJson.notes) ? parsedJson.notes : [],
          modelUsed: model,
        })
        return { ok: true, data: validated }
      } catch {
        return {
          ok: false,
          status: 502,
          reason: 'invalid-output',
          message:
            'AI intake returned an invalid workload schema. Please enter your workloads manually below.',
        }
      }
    },
  }
}
