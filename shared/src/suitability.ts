import type { LatencyClass, ModelPricing } from './pricing.js'
import type { QualityTier } from './tiers.js'
import type { OptimizationPriority, WorkloadLine } from './workload.js'

export type EvidenceSourceKind =
  | 'provider-reported'
  | 'independent-benchmark'
  | 'user-eval'
  | 'internal-test'
  | 'qualitative-judgment'

export interface BenchmarkEvidenceRecord {
  modelId: string
  benchmarkName: string
  versionOrDate: string
  score: number | null
  unit: string | null
  sourceKind: EvidenceSourceKind
  sourceUrl: string | null
  methodology: string
  limitations: string
}

/**
 * Intentionally empty of fabricated numerical scores. Only real sourced
 * benchmarks or user-provided evaluation results may be added here.
 */
export const benchmarkEvidenceRegistry: readonly BenchmarkEvidenceRecord[] = []

export const LATENCY_CLASS_MS_UPPER_BOUND: Readonly<Record<LatencyClass, number>> = {
  'ultra-low': 600,
  low: 1_500,
  medium: 4_000,
  high: 12_000,
}

export const LATENCY_CLASS_RANK: Readonly<Record<LatencyClass, number>> = {
  'ultra-low': 4,
  low: 3,
  medium: 2,
  high: 1,
}

export const COMPLEXITY_RANK: Readonly<Record<'low' | 'medium' | 'high', number>> = {
  low: 3,
  medium: 2,
  high: 1,
}

export const TIER_SCORE_RANK: Readonly<Record<QualityTier, number>> = {
  frontier: 3,
  mid: 2,
  small: 1,
}

export interface CompatibilityCheckResult {
  compatible: boolean
  reasons: string[]
  unknowns: string[]
}

export function checkModelCapabilityCompatibility(
  model: ModelPricing,
  line: WorkloadLine,
): CompatibilityCheckResult {
  const reasons: string[] = []
  const unknowns: string[] = []
  const caps = model.catalog?.capabilities

  // Specialist embedding/reranking models must never match generative workloads and vice versa.
  const wantsEmbedding = line.category === 'embeddings'
  const wantsReranking = line.category === 'reranking'
  const isEmbeddingModel = Boolean(caps?.embedding)
  const isRerankingModel = Boolean(caps?.reranking)

  if (wantsEmbedding && !isEmbeddingModel) {
    reasons.push('Model does not support embeddings.')
  } else if (!wantsEmbedding && isEmbeddingModel) {
    reasons.push('Embedding-only model cannot serve generative requests.')
  }

  if (wantsReranking && !isRerankingModel) {
    reasons.push('Model does not support reranking.')
  } else if (!wantsReranking && isRerankingModel) {
    reasons.push('Reranking-only model cannot serve generative requests.')
  }

  const requiredContext = Math.max(
    line.requiredContextTokens ?? 0,
    line.averageInputTokens + line.averageOutputTokens,
  )
  if (
    model.catalog?.contextWindowTokens !== null &&
    model.catalog?.contextWindowTokens !== undefined
  ) {
    if (requiredContext > model.catalog.contextWindowTokens) {
      reasons.push(
        `Context window (${model.catalog.contextWindowTokens.toLocaleString('en-US')}) is smaller than required ${requiredContext.toLocaleString('en-US')} tokens.`,
      )
    }
  } else if (line.requiredContextTokens && line.requiredContextTokens > 0) {
    unknowns.push('Context window size is unknown for this deployment.')
  }

  if (caps) {
    if (line.requiresStructuredOutput) {
      if (caps.structuredOutput === false) {
        reasons.push('Structured output is not supported.')
      } else if (caps.structuredOutput === null) {
        unknowns.push('Structured output support is unverified.')
      }
    }
    if (line.requiresFunctionCalling) {
      if (caps.functionCalling === false) {
        reasons.push('Function/tool calling is not supported.')
      } else if (caps.functionCalling === null) {
        unknowns.push('Function/tool calling support is unverified.')
      }
    }
    if (line.requiresReasoning) {
      if (caps.reasoning === false) {
        reasons.push('Dedicated reasoning capability is not supported.')
      } else if (caps.reasoning === null) {
        unknowns.push('Reasoning support is unverified.')
      }
    }
    if (line.requiresStreaming) {
      if (caps.streaming === false) {
        reasons.push('Streaming responses are not supported.')
      } else if (caps.streaming === null) {
        unknowns.push('Streaming support is unverified.')
      }
    }
    if (line.requiresMultimodal || line.category === 'multimodal') {
      if (caps.multimodal === false) {
        reasons.push('Multimodal input is not supported.')
      } else if (caps.multimodal === null) {
        unknowns.push('Multimodal support is unverified.')
      }
    }
    if (line.dataResidency && line.dataResidency !== 'any') {
      if (!caps.dataResidency.includes(line.dataResidency)) {
        reasons.push(`Data residency requirement "${line.dataResidency}" is not supported.`)
      }
    }
    if (line.maxLatencyMs !== undefined && caps.latencyClass !== null) {
      const estimatedUpper = LATENCY_CLASS_MS_UPPER_BOUND[caps.latencyClass]
      if (estimatedUpper > line.maxLatencyMs) {
        unknowns.push(
          `Typical ${caps.latencyClass} latency class may exceed ${line.maxLatencyMs}ms target; benchmark directly.`,
        )
      }
    }
  }

  return {
    compatible: reasons.length === 0,
    reasons,
    unknowns,
  }
}

export interface ParetoComparable {
  modelId: string
  finalCost: number
  tier: QualityTier
  latencyClass: LatencyClass | null
}

/**
 * Marks candidates that are NOT dominated on (finalCost, qualityTier, latencyClass).
 * Option A dominates Option B iff A is at least as good on all three dimensions
 * and strictly better on at least one.
 */
export function computeParetoFrontierIds(candidates: readonly ParetoComparable[]): Set<string> {
  const frontier = new Set<string>()
  for (const candidate of candidates) {
    const cTier = TIER_SCORE_RANK[candidate.tier]
    const cLatency = candidate.latencyClass ? LATENCY_CLASS_RANK[candidate.latencyClass] : 1
    let dominated = false

    for (const other of candidates) {
      if (other.modelId === candidate.modelId) continue
      const oTier = TIER_SCORE_RANK[other.tier]
      const oLatency = other.latencyClass ? LATENCY_CLASS_RANK[other.latencyClass] : 1

      const atLeastAsGood =
        other.finalCost <= candidate.finalCost + 1e-9 && oTier >= cTier && oLatency >= cLatency
      const strictlyBetter =
        other.finalCost < candidate.finalCost - 1e-9 || oTier > cTier || oLatency > cLatency

      if (atLeastAsGood && strictlyBetter) {
        dominated = true
        break
      }
    }

    if (!dominated) {
      frontier.add(candidate.modelId)
    }
  }
  return frontier
}

export interface ExplainableDimensions {
  costScore: number
  qualityScore: number
  latencyScore: number
  simplicityScore: number
  residencyMatch: boolean
  paretoOptimal: boolean
  evidenceKind: EvidenceSourceKind
  confidence: 'high' | 'medium' | 'low'
}

export function buildCandidateComparisonSort(priority: OptimizationPriority) {
  return (
    left: {
      modelId: string
      finalCost: number
      tier: QualityTier
      lifecycleStatus: string
      latencyClass: LatencyClass | null
      operationalComplexity: 'low' | 'medium' | 'high'
      residencyMatch: boolean
    },
    right: {
      modelId: string
      finalCost: number
      tier: QualityTier
      lifecycleStatus: string
      latencyClass: LatencyClass | null
      operationalComplexity: 'low' | 'medium' | 'high'
      residencyMatch: boolean
    },
  ): number => {
    const lLat = left.latencyClass ? LATENCY_CLASS_RANK[left.latencyClass] : 1
    const rLat = right.latencyClass ? LATENCY_CLASS_RANK[right.latencyClass] : 1
    const lTier = TIER_SCORE_RANK[left.tier]
    const rTier = TIER_SCORE_RANK[right.tier]
    const lSimple = COMPLEXITY_RANK[left.operationalComplexity]
    const rSimple = COMPLEXITY_RANK[right.operationalComplexity]

    if (priority === 'highest-quality') {
      if (rTier !== lTier) return rTier - lTier
    } else if (priority === 'lowest-latency') {
      if (rLat !== lLat) return rLat - lLat
    } else if (priority === 'data-residency') {
      if (left.residencyMatch !== right.residencyMatch) return left.residencyMatch ? -1 : 1
    } else if (priority === 'operational-simplicity') {
      if (rSimple !== lSimple) return rSimple - lSimple
    } else if (priority === 'balanced') {
      // Explicit deterministic tie-aware ordering: prefer active, then Pareto-friendly cost/tier balance.
      const lRatio = (left.finalCost + 1) / (lTier * 0.6 + lLat * 0.25 + lSimple * 0.15)
      const rRatio = (right.finalCost + 1) / (rTier * 0.6 + rLat * 0.25 + rSimple * 0.15)
      if (Math.abs(lRatio - rRatio) > 1e-9) return lRatio - rRatio
    }

    const costDiff = left.finalCost - right.finalCost
    if (Math.abs(costDiff) > 1e-12) {
      return costDiff
    }
    return 0
  }
}

export function getBenchmarkEvidenceForModel(modelId: string): BenchmarkEvidenceRecord[] {
  return benchmarkEvidenceRegistry.filter((record) => record.modelId === modelId)
}

export function getMissingWorkloadInputs(line: WorkloadLine): string[] {
  const missing: string[] = []
  if (line.inferred.requestsPerMonth) {
    missing.push('Actual monthly request volume (currently inferred).')
  }
  if (line.inferred.averageInputTokens || line.inferred.averageOutputTokens) {
    missing.push('Measured average input/output tokens from production logs.')
  }
  if (line.repeatedPrefixShare > 0 && line.cacheHitRateOverride === undefined) {
    missing.push(
      'Measured cache hit rate (using 80% assumption — actual hit rate may be lower if traffic is sporadic beyond provider TTL).',
    )
  }
  if (line.maxLatencyMs === undefined && line.batchableShare < 1) {
    missing.push('Maximum acceptable latency (ms) to confirm real-time vs batch routing.')
  }
  if (line.requiredContextTokens === undefined && line.averageInputTokens > 16_000) {
    missing.push('Peak context-window requirement (p99 prompt length, not just average).')
  }
  if (line.monthlyGrowthRate === undefined) {
    missing.push('Expected monthly traffic growth rate for 3/6/12-month forecasting.')
  }
  if (line.dataResidency === undefined) {
    missing.push('Data residency constraint (US-only / EU-only endpoints may carry premiums).')
  }
  return missing
}
