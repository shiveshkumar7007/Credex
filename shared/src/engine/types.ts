export interface LeverSavings {
  downgrade: number
  caching: number
  batch: number
  routing: number
  committedCapacity: number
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
  annualSavings: number
  savings: LeverSavings
  reason: string
  topOptions: ModelOption[]
}

export interface EngineResult {
  lines: EngineLineResult[]
  totals: {
    currentMonthly: number
    optimisedMonthly: number
    monthlySavings: number
    annualSavings: number
    perLever: LeverSavings
  }
  highSavings: boolean
  lowSavings: boolean
}
