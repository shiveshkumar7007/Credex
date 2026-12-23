import type { OptimizationPriority, Provider, TaskType } from '../workload.js'

export interface EngineConfig {
  /**
   * Share of repeated-prefix input tokens assumed to hit the warm cache
   * within provider TTL (default 0.80 = 80%).
   */
  cacheHitRate: number
  /**
   * Flat discount applied last to remaining list-price spend for committed
   * capacity contracts (default 0.20 = 20%).
   */
  committedCapacityDiscount: number
  /**
   * Share of requests assumed simple enough to route to a small-tier model
   * per task type. Defaults are conservative; code-generation and agentic
   * default to 0 (skipped) unless explicitly configured by the caller.
   */
  easyRequestShareByTask: Record<TaskType, number>
  /**
   * Optional provider allow-list. An empty array allows all priced providers.
   * When non-empty, only models from allowed providers (plus the current
   * model if acceptable) are considered for recommendation, routing, and top options.
   */
  restrictToProviders: Provider[]
  /**
   * Fraction of UTC hours falling in DeepSeek's peak pricing window
   * (01:00-04:00 and 06:00-10:00 UTC Monday-Friday = 7h * 5 / 168h = 35/168).
   * Used to compute blended rates: offPeak * (1 + peakShare).
   */
  peakShare: number
  /**
   * Assumed hours per month an explicit prompt cache stays warm on providers
   * that bill per-hour storage (`cacheStoragePerMillionPerHour`), defaulting
   * to 720 (30 days * 24 hours) for one continuously stored repeated prefix.
   */
  cacheStorageHoursPerMonth: number
  /**
   * Whether models marked `phasing-out` or `transition-recommended` may be
   * recommended or targeted by routing (default false).
   */
  includePhasingOut: boolean
  /**
   * Optional ISO date (`YYYY-MM-DD`) used to evaluate future-dated
   * `scheduledChanges` in pricing.ts. Defaults to the current UTC date.
   */
  asOfDate?: string
  /**
   * Allow unverified / search-summary-only models (`pricingVerified: false`)
   * in exploratory comparisons. Defaults to false so recommendations only
   * draw from verified catalog entries.
   */
  includeUnverified?: boolean
  /**
   * Recommendation ranking priority (defaults to `lowest-cost` to preserve
   * baseline cost-minimization order; scenarios pass other priorities).
   */
  optimizationPriority?: OptimizationPriority
}

export const DEFAULT_ENGINE_CONFIG: EngineConfig = {
  cacheHitRate: 0.8,
  committedCapacityDiscount: 0.2,
  easyRequestShareByTask: {
    chat: 0.2,
    'classification-extraction': 0.3,
    summarisation: 0.1,
    'code-generation': 0,
    'rag-qa': 0.2,
    agentic: 0,
  },
  restrictToProviders: [],
  peakShare: 35 / 168,
  cacheStorageHoursPerMonth: 720,
  includePhasingOut: false,
  includeUnverified: false,
  optimizationPriority: 'lowest-cost',
}
