export interface LeverSavings {
  downgrade: number
  caching: number
  batch: number
  routing: number
  committedCapacity: number
}

export type EngineWarningCode =
  | 'current-below-requirement'
  | 'current-model-deprecated'
  | 'long-context-applied'
  | 'large-savings'

export interface EngineWarning {
  code: EngineWarningCode
  message: string
}

export interface ModelOption {
  modelId: string
  displayName: string
  estimatedFinalCost: number
  tier: 'frontier' | 'mid' | 'small'
  tradeOff: string
}

export interface EngineLineResult {
  currentModelId: string
  recommendedModelId: string
  currentCost: number
  finalCost: number
  optimisationSavings: number
  meterlineSavings: number
  annualSavings: number
  savings: LeverSavings
  reason: string
  warnings: EngineWarning[]
  topOptions: ModelOption[]
}

export interface EngineResult {
  lines: EngineLineResult[]
  totals: {
    currentMonthly: number
    optimisedMonthly: number
    monthlySavings: number
    optimisationSavings: number
    meterlineSavings: number
    annualSavings: number
    perLever: LeverSavings
  }
  highSavings: boolean
  lowSavings: boolean
  alreadyEfficient: boolean
}
