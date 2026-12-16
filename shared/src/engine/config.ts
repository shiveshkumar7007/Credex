import type { TaskType } from '../workload.js'

export interface EngineConfig {
  cacheHitRate: number
  committedCapacityDiscount: number
  easyRequestShareByTask: Record<TaskType, number>
}

export const DEFAULT_ENGINE_CONFIG: EngineConfig = {
  cacheHitRate: 0.8,
  committedCapacityDiscount: 0.2,
  easyRequestShareByTask: {
    chat: 0.2,
    'classification-extraction': 0.3,
    summarisation: 0.1,
    'code-generation': 0.05,
    'rag-qa': 0.2,
    agentic: 0.05,
  },
}
