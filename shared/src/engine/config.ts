import type { TaskType } from '../workload.js'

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
}
