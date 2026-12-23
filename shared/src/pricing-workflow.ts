import { z } from 'zod'
import type { ModelPricing, PricedProvider } from './pricing.js'

export const proposedPriceEntrySchema = z
  .object({
    provider: z.string().trim().min(1).max(64),
    modelId: z.string().trim().min(1).max(128),
    displayName: z.string().trim().min(1).max(128).optional(),
    inputPerMillion: z.number().finite().min(0),
    outputPerMillion: z.number().finite().min(0),
    cacheReadPerMillion: z.number().finite().min(0).nullable().optional(),
    cacheWritePerMillion: z.number().finite().min(0).nullable().optional(),
    batchDiscountFraction: z.number().finite().min(0).max(1).nullable().optional(),
    lifecycleStatus: z
      .enum(['active', 'transition-recommended', 'phasing-out', 'deprecated'])
      .optional(),
    sourceUrl: z.string().url().startsWith('https://'),
    checkedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    extractionConfidence: z.enum(['high', 'medium', 'low']),
    notes: z.string().trim().max(500).optional(),
  })
  .strict()

export type ProposedPriceEntry = z.infer<typeof proposedPriceEntrySchema>

export type PricingDiffKind =
  'new-model' | 'price-changed' | 'lifecycle-changed' | 'missing-in-source'

export interface PricingDiffItem {
  kind: PricingDiffKind
  provider: string
  modelId: string
  field: string
  previousValue: string | number | null
  proposedValue: string | number | null
  percentChange: number | null
  unusualChange: boolean
  reviewStatus: 'ready-for-review' | 'hold-low-confidence' | 'hold-unusual-change'
  reason: string
  sourceUrl?: string
  checkedOn?: string
}

export interface PricingRefreshProposal {
  proposedAt: string
  sourceCount: number
  autoPublishAllowed: false
  requiresHumanReview: boolean
  items: PricingDiffItem[]
  summary: {
    newModels: number
    priceChanges: number
    lifecycleChanges: number
    missingFromSource: number
    heldCount: number
  }
}

const UNUSUAL_CHANGE_THRESHOLD = 0.3

function computePercentChange(prev: number, next: number): number | null {
  if (prev === 0) {
    return next === 0 ? 0 : null
  }
  return Number((((next - prev) / prev) * 100).toFixed(2))
}

function resolveReviewStatus(
  confidence: 'high' | 'medium' | 'low',
  unusual: boolean,
): PricingDiffItem['reviewStatus'] {
  if (confidence === 'low') return 'hold-low-confidence'
  if (unusual) return 'hold-unusual-change'
  return 'ready-for-review'
}

/**
 * Compares validated proposed pricing entries against the active catalog without
 * mutating or auto-publishing any record. Unusual swings (>30%) and low-confidence
 * extractions are explicitly held for manual review.
 */
export function diffPricingCatalog(
  currentCatalog: readonly ModelPricing[],
  rawProposed: readonly unknown[],
  options: {
    checkedProviders?: readonly PricedProvider[]
    proposedAt?: string
  } = {},
): PricingRefreshProposal {
  const proposed = rawProposed.map((entry) => proposedPriceEntrySchema.parse(entry))
  const currentByKey = new Map(
    currentCatalog.map((model) => [`${model.provider}:${model.modelId}`, model]),
  )
  const proposedKeys = new Set<string>()
  const items: PricingDiffItem[] = []

  for (const entry of proposed) {
    const key = `${entry.provider}:${entry.modelId}`
    proposedKeys.add(key)
    const existing = currentByKey.get(key)

    if (!existing) {
      items.push({
        kind: 'new-model',
        provider: entry.provider,
        modelId: entry.modelId,
        field: 'standard',
        previousValue: null,
        proposedValue: `$${entry.inputPerMillion}/$${entry.outputPerMillion}`,
        percentChange: null,
        unusualChange: false,
        reviewStatus: resolveReviewStatus(entry.extractionConfidence, false),
        reason:
          entry.extractionConfidence === 'low'
            ? 'New model held due to low extraction confidence.'
            : 'New model candidate awaiting human verification before publication.',
        sourceUrl: entry.sourceUrl,
        checkedOn: entry.checkedOn,
      })
      continue
    }

    const checks: Array<{
      field: string
      prev: number | null
      next: number | null
    }> = [
      {
        field: 'standard.inputPerMillion',
        prev: existing.standard.inputPerMillion,
        next: entry.inputPerMillion,
      },
      {
        field: 'standard.outputPerMillion',
        prev: existing.standard.outputPerMillion,
        next: entry.outputPerMillion,
      },
      {
        field: 'promptCache.readPerMillion',
        prev: existing.promptCache?.readPerMillion ?? null,
        next: entry.cacheReadPerMillion ?? null,
      },
      {
        field: 'promptCache.writePerMillion',
        prev: existing.promptCache?.writePerMillion ?? null,
        next: entry.cacheWritePerMillion ?? null,
      },
      {
        field: 'batch.discountFraction',
        prev: existing.batch?.discountFraction ?? null,
        next: entry.batchDiscountFraction ?? null,
      },
    ]

    for (const check of checks) {
      if (check.next === undefined || check.prev === check.next) continue
      const prevNum = check.prev
      const nextNum = check.next
      if (prevNum !== null && nextNum !== null && Math.abs(prevNum - nextNum) < 1e-9) {
        continue
      }
      const pct =
        prevNum !== null && nextNum !== null ? computePercentChange(prevNum, nextNum) : null
      const unusual =
        prevNum !== null && nextNum !== null && prevNum > 0
          ? Math.abs(nextNum - prevNum) / prevNum > UNUSUAL_CHANGE_THRESHOLD
          : prevNum === null && nextNum !== null && nextNum > 0
      items.push({
        kind: 'price-changed',
        provider: entry.provider,
        modelId: entry.modelId,
        field: check.field,
        previousValue: prevNum,
        proposedValue: nextNum,
        percentChange: pct,
        unusualChange: unusual,
        reviewStatus: resolveReviewStatus(entry.extractionConfidence, unusual),
        reason: unusual
          ? `Price change exceeds ${UNUSUAL_CHANGE_THRESHOLD * 100}% threshold; manual review required.`
          : entry.extractionConfidence === 'low'
            ? 'Low extraction confidence; manual review required.'
            : 'Verified change candidate ready for owner approval.',
        sourceUrl: entry.sourceUrl,
        checkedOn: entry.checkedOn,
      })
    }

    if (entry.lifecycleStatus && entry.lifecycleStatus !== existing.lifecycleStatus) {
      items.push({
        kind: 'lifecycle-changed',
        provider: entry.provider,
        modelId: entry.modelId,
        field: 'lifecycleStatus',
        previousValue: existing.lifecycleStatus,
        proposedValue: entry.lifecycleStatus,
        percentChange: null,
        unusualChange: entry.lifecycleStatus === 'deprecated',
        reviewStatus: resolveReviewStatus(
          entry.extractionConfidence,
          entry.lifecycleStatus === 'deprecated',
        ),
        reason: `Lifecycle change from ${existing.lifecycleStatus} to ${entry.lifecycleStatus}.`,
        sourceUrl: entry.sourceUrl,
        checkedOn: entry.checkedOn,
      })
    }
  }

  if (options.checkedProviders && options.checkedProviders.length > 0) {
    const checkedSet = new Set<string>(options.checkedProviders)
    for (const model of currentCatalog) {
      const key = `${model.provider}:${model.modelId}`
      if (checkedSet.has(model.provider) && !proposedKeys.has(key)) {
        items.push({
          kind: 'missing-in-source',
          provider: model.provider,
          modelId: model.modelId,
          field: 'lifecycleStatus',
          previousValue: model.lifecycleStatus,
          proposedValue: null,
          percentChange: null,
          unusualChange: model.lifecycleStatus === 'active',
          reviewStatus: 'hold-unusual-change',
          reason:
            'Previously catalogued model absent from proposed source snapshot; verify whether retired or renamed.',
        })
      }
    }
  }

  return {
    proposedAt: options.proposedAt ?? new Date().toISOString(),
    sourceCount: proposed.length,
    autoPublishAllowed: false,
    requiresHumanReview: items.length > 0,
    items,
    summary: {
      newModels: items.filter((item) => item.kind === 'new-model').length,
      priceChanges: items.filter((item) => item.kind === 'price-changed').length,
      lifecycleChanges: items.filter((item) => item.kind === 'lifecycle-changed').length,
      missingFromSource: items.filter((item) => item.kind === 'missing-in-source').length,
      heldCount: items.filter((item) => item.reviewStatus !== 'ready-for-review').length,
    },
  }
}
