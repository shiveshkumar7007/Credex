import { modelPricing, workloadLineSchema, workloadLinesSchema } from '@credex/shared'
import type { WorkloadLine } from '@credex/shared'
import type { DraftWorkloadLine } from '../data/workloadOptions'

export type DraftFieldName =
  | 'provider'
  | 'modelId'
  | 'requestsPerMonth'
  | 'averageInputTokens'
  | 'averageOutputTokens'
  | 'taskType'
  | 'qualityRequirement'
  | 'repeatedPrefixPercent'
  | 'batchablePercent'

export type DraftLineErrors = Partial<Record<DraftFieldName, string>>

export interface ValidationOutcome {
  validLines: WorkloadLine[] | null
  lineErrors: Record<string, DraftLineErrors>
  formError: string | null
}

function parseNumberInput(raw: string): number {
  const trimmed = raw.trim()
  if (trimmed.length === 0) {
    return Number.NaN
  }
  return Number(trimmed)
}

function mapSchemaFieldToDraftField(field: string | undefined): DraftFieldName {
  switch (field) {
    case 'provider':
    case 'modelId':
    case 'requestsPerMonth':
    case 'averageInputTokens':
    case 'averageOutputTokens':
    case 'taskType':
    case 'qualityRequirement':
      return field
    case 'repeatedPrefixShare':
      return 'repeatedPrefixPercent'
    case 'batchableShare':
      return 'batchablePercent'
    default:
      return 'modelId'
  }
}

function humanizeIssueMessage(field: DraftFieldName, message: string): string {
  if (field === 'requestsPerMonth') {
    if (/>= ?0|greater than or equal to 0/i.test(message)) {
      return 'Requests per month must be at least 0.'
    }
    if (/<= ?1000000000/i.test(message)) {
      return 'Requests per month must be 1,000,000,000 or fewer.'
    }
    if (/expected int/i.test(message)) {
      return 'Requests per month must be a whole number.'
    }
    if (/NaN|expected number/i.test(message)) {
      return 'Enter a whole number of monthly requests (0 or more).'
    }
  }
  if (field === 'averageInputTokens' || field === 'averageOutputTokens') {
    if (/>= ?0|greater than or equal to 0/i.test(message)) {
      return 'Token count must be at least 0.'
    }
    if (/<= ?10000000/i.test(message)) {
      return 'Token count must be 10,000,000 or fewer.'
    }
    if (/expected int/i.test(message)) {
      return 'Token counts must be whole numbers.'
    }
    if (/NaN|expected number/i.test(message)) {
      return 'Enter a whole number of tokens (0 or more).'
    }
  }
  if (field === 'repeatedPrefixPercent' || field === 'batchablePercent') {
    if (/NaN|expected number|>= ?0|<= ?1|greater|less/i.test(message)) {
      return 'Enter a percentage between 0% and 100%.'
    }
  }
  return message
}

export function validateDraftLines(drafts: readonly DraftWorkloadLine[]): ValidationOutcome {
  const lineErrors: Record<string, DraftLineErrors> = {}
  const builtLines: WorkloadLine[] = []

  if (drafts.length === 0 || drafts.length > 20) {
    return {
      validLines: null,
      lineErrors,
      formError: 'Enter between 1 and 20 workload lines.',
    }
  }

  let hasErrors = false

  for (const draft of drafts) {
    const errors: DraftLineErrors = {}
    const requestsPerMonth = parseNumberInput(draft.requestsPerMonth)
    const averageInputTokens = parseNumberInput(draft.averageInputTokens)
    const averageOutputTokens = parseNumberInput(draft.averageOutputTokens)
    const repeatedPrefixPct = parseNumberInput(draft.repeatedPrefixPercent)
    const batchablePct = parseNumberInput(draft.batchablePercent)

    const knownModel = modelPricing.find((m) => m.modelId === draft.modelId)
    if (!knownModel) {
      errors.modelId = 'Select a model from the catalog.'
    }

    const cacheHitOverrideRaw = draft.cacheHitRatePercent?.trim()
    const maxLatencyRaw = draft.maxLatencyMs?.trim()
    const requiredContextRaw = draft.requiredContextTokens?.trim()
    const monthlyGrowthRaw = draft.monthlyGrowthPercent?.trim()

    const candidate = {
      provider: draft.provider,
      modelId: draft.modelId,
      requestsPerMonth,
      averageInputTokens,
      averageOutputTokens,
      taskType: draft.taskType,
      qualityRequirement: draft.qualityRequirement,
      repeatedPrefixShare: Number.isFinite(repeatedPrefixPct)
        ? repeatedPrefixPct / 100
        : Number.NaN,
      batchableShare: Number.isFinite(batchablePct) ? batchablePct / 100 : Number.NaN,
      inferred: draft.inferred ?? {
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
      ...(draft.name?.trim() ? { name: draft.name.trim() } : {}),
      ...(draft.purpose?.trim() ? { purpose: draft.purpose.trim() } : {}),
      ...(draft.category ? { category: draft.category } : {}),
      ...(cacheHitOverrideRaw ? { cacheHitRateOverride: Number(cacheHitOverrideRaw) / 100 } : {}),
      ...(maxLatencyRaw ? { maxLatencyMs: Number(maxLatencyRaw) } : {}),
      ...(requiredContextRaw ? { requiredContextTokens: Number(requiredContextRaw) } : {}),
      ...(draft.requiresStructuredOutput ? { requiresStructuredOutput: true } : {}),
      ...(draft.requiresFunctionCalling ? { requiresFunctionCalling: true } : {}),
      ...(draft.requiresReasoning ? { requiresReasoning: true } : {}),
      ...(draft.requiresStreaming ? { requiresStreaming: true } : {}),
      ...(draft.requiresMultimodal ? { requiresMultimodal: true } : {}),
      ...(draft.dataResidency && draft.dataResidency !== 'any'
        ? { dataResidency: draft.dataResidency }
        : {}),
      ...(monthlyGrowthRaw ? { monthlyGrowthRate: Number(monthlyGrowthRaw) / 100 } : {}),
    }

    const parsed = workloadLineSchema.safeParse(candidate)
    if (!parsed.success) {
      hasErrors = true
      for (const issue of parsed.error.issues) {
        const field = mapSchemaFieldToDraftField(
          typeof issue.path[0] === 'string' ? issue.path[0] : undefined,
        )
        if (!errors[field]) {
          errors[field] = humanizeIssueMessage(field, issue.message)
        }
      }
      lineErrors[draft.id] = errors
    } else if (errors.modelId) {
      hasErrors = true
      lineErrors[draft.id] = errors
    } else {
      builtLines.push(parsed.data)
    }
  }

  if (hasErrors) {
    return {
      validLines: null,
      lineErrors,
      formError: 'Fix the highlighted fields before calculating.',
    }
  }

  const allParsed = workloadLinesSchema.safeParse(builtLines)
  if (!allParsed.success) {
    return {
      validLines: null,
      lineErrors,
      formError: 'Workload must contain 1 to 20 valid lines.',
    }
  }

  return {
    validLines: allParsed.data,
    lineErrors,
    formError: null,
  }
}
