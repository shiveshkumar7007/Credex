import { z } from 'zod'

export const evalSampleSchema = z
  .object({
    id: z.string().trim().min(1).max(64),
    prompt: z.string().trim().min(1).max(4000),
    expectedJsonSchemaKeys: z.array(z.string().trim().min(1)).max(50).optional(),
  })
  .strict()

export const evalRunRequestSchema = z
  .object({
    userConsent: z.literal(true),
    candidateModelIds: z.array(z.string().trim().min(1).max(128)).min(1).max(4),
    samples: z.array(evalSampleSchema).min(1).max(10),
  })
  .strict()

export interface EvalSampleResult {
  sampleId: string
  modelId: string
  latencyMs: number
  inputTokens: number
  outputTokens: number
  estimatedCostUsd: number
  structuredOutputValid: boolean | null
  outputPreview: string
  humanQualityRating: number | null
}

export interface EvalRunResult {
  executed: boolean
  disclaimer: string
  results: EvalSampleResult[]
}

export interface SampleEvaluationClient {
  runSample: (input: { modelId: string; prompt: string }) => Promise<{
    latencyMs: number
    inputTokens: number
    outputTokens: number
    estimatedCostUsd: number
    text: string
  }>
}

function checkExpectedJsonKeys(text: string, keys?: readonly string[]): boolean | null {
  if (!keys || keys.length === 0) return null
  try {
    const parsed: unknown = JSON.parse(text)
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return false
    }
    return keys.every((key) => Object.prototype.hasOwnProperty.call(parsed, key))
  } catch {
    return false
  }
}

/**
 * Consent-gated optional sample evaluation workflow.
 * Never sends user data without explicit `userConsent: true` and an explicitly
 * configured `SampleEvaluationClient`.
 */
export async function runSampleEvaluation(
  rawRequest: unknown,
  client: SampleEvaluationClient | null,
): Promise<EvalRunResult> {
  const parsed = evalRunRequestSchema.safeParse(rawRequest)
  if (!parsed.success) {
    return {
      executed: false,
      disclaimer:
        'Sample evaluation requires explicit user consent (userConsent: true), 1–4 candidate models, and 1–10 sample prompts.',
      results: [],
    }
  }
  if (!client) {
    return {
      executed: false,
      disclaimer:
        'Live sample evaluation is disabled on this server (no approved provider client configured). Recommendations remain estimated, not measured.',
      results: [],
    }
  }

  const results: EvalSampleResult[] = []
  for (const modelId of parsed.data.candidateModelIds) {
    for (const sample of parsed.data.samples) {
      const response = await client.runSample({ modelId, prompt: sample.prompt })
      results.push({
        sampleId: sample.id,
        modelId,
        latencyMs: response.latencyMs,
        inputTokens: response.inputTokens,
        outputTokens: response.outputTokens,
        estimatedCostUsd: response.estimatedCostUsd,
        structuredOutputValid: checkExpectedJsonKeys(response.text, sample.expectedJsonSchemaKeys),
        outputPreview: response.text.slice(0, 400),
        humanQualityRating: null,
      })
    }
  }

  return {
    executed: true,
    disclaimer:
      'Small sample evaluation only — not a statistically representative benchmark. Always review human quality ratings on representative production traffic before migrating.',
    results,
  }
}

export type EvalSample = z.infer<typeof evalSampleSchema>
export type EvalRunRequest = z.infer<typeof evalRunRequestSchema>
