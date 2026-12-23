import { modelPricing } from '@credex/shared'
import type {
  ModelLifecycleStatus,
  ModelPricing,
  Provider,
  QualityRequirement,
  TaskType,
  WorkloadLine,
} from '@credex/shared'

export interface DraftWorkloadLine {
  id: string
  provider: Provider
  modelId: string
  requestsPerMonth: string
  averageInputTokens: string
  averageOutputTokens: string
  taskType: TaskType
  qualityRequirement: QualityRequirement
  repeatedPrefixPercent: string
  batchablePercent: string
  inferred?: WorkloadLine['inferred'] | undefined
}

export const PROVIDER_OPTIONS: ReadonlyArray<{ value: Provider; label: string }> = [
  { value: 'openai', label: 'OpenAI' },
  { value: 'anthropic', label: 'Anthropic' },
  { value: 'google', label: 'Google Gemini' },
  { value: 'mistral', label: 'Mistral AI' },
  { value: 'deepseek', label: 'DeepSeek' },
  { value: 'groq', label: 'Groq (Hosted Open-Weight)' },
]

export const TASK_TYPE_OPTIONS: ReadonlyArray<{
  value: TaskType
  label: string
  hint: string
}> = [
  { value: 'chat', label: 'Chat / support assistant', hint: '20% easy-request routing default' },
  {
    value: 'classification-extraction',
    label: 'Classification & extraction',
    hint: '30% easy-request routing default',
  },
  { value: 'summarisation', label: 'Summarisation', hint: '10% easy-request routing default' },
  { value: 'rag-qa', label: 'RAG Q&A', hint: '20% easy-request routing default' },
  {
    value: 'code-generation',
    label: 'Code generation',
    hint: 'Requires mid tier or higher; routing off by default',
  },
  {
    value: 'agentic',
    label: 'Agentic workflows',
    hint: 'Requires mid tier or higher; routing off by default',
  },
]

export const QUALITY_REQUIREMENT_OPTIONS: ReadonlyArray<{
  value: QualityRequirement
  label: string
  hint: string
}> = [
  {
    value: 'good-enough',
    label: 'Good enough is fine',
    hint: 'Allows mid-tier or frontier models',
  },
  {
    value: 'must-stay-frontier',
    label: 'Must stay frontier',
    hint: 'Frontier models only; disables small-tier routing',
  },
  {
    value: 'cheapest-that-works',
    label: 'Cheapest that works',
    hint: 'Small tier or better (min mid for code & agentic)',
  },
]

export function getModelsForProvider(provider: Provider): ModelPricing[] {
  return modelPricing.filter((model) => model.provider === provider)
}

export function getDefaultModelForProvider(provider: Provider): string {
  const models = getModelsForProvider(provider)
  const activeVerified = models.find(
    (model) => model.lifecycleStatus === 'active' && model.pricingVerified !== false,
  )
  const activeAny = models.find((model) => model.lifecycleStatus === 'active')
  return activeVerified?.modelId ?? activeAny?.modelId ?? models[0]?.modelId ?? ''
}

export function getModelOptionLabel(model: ModelPricing): string {
  const tags: string[] = []
  if (model.lifecycleStatus === 'deprecated') {
    tags.push('Deprecated')
  } else if (model.lifecycleStatus === 'phasing-out') {
    tags.push('Phasing out')
  } else if (model.lifecycleStatus === 'transition-recommended') {
    tags.push('Transition recommended')
  }
  if (model.pricingVerified === false) {
    tags.push('Unverified rate')
  }
  return tags.length > 0 ? `${model.displayName} [${tags.join(', ')}]` : model.displayName
}

export function getLifecycleBadgeLabel(status: ModelLifecycleStatus): string | null {
  if (status === 'deprecated') return 'Deprecated model'
  if (status === 'phasing-out') return 'Phasing out'
  if (status === 'transition-recommended') return 'Transition recommended'
  return null
}

let lineCounter = 0
export function nextLineId(): string {
  lineCounter += 1
  return `line-${lineCounter}`
}

export function createDefaultDraftLine(provider: Provider = 'openai'): DraftWorkloadLine {
  const modelId = provider === 'openai' ? 'gpt-6.2-sol' : getDefaultModelForProvider(provider)
  return {
    id: nextLineId(),
    provider,
    modelId,
    requestsPerMonth: '40000',
    averageInputTokens: '1200',
    averageOutputTokens: '350',
    taskType: 'chat',
    qualityRequirement: 'good-enough',
    repeatedPrefixPercent: '60',
    batchablePercent: '25',
  }
}

export const EXAMPLE_WORKLOAD: readonly WorkloadLine[] = [
  {
    provider: 'openai',
    modelId: 'gpt-6.2-sol',
    requestsPerMonth: 40_000,
    averageInputTokens: 1_200,
    averageOutputTokens: 350,
    taskType: 'chat',
    qualityRequirement: 'good-enough',
    repeatedPrefixShare: 0.6,
    batchableShare: 0.25,
    inferred: {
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
  },
  {
    provider: 'openai',
    modelId: 'gpt-6.2-sol',
    requestsPerMonth: 200_000,
    averageInputTokens: 500,
    averageOutputTokens: 100,
    taskType: 'classification-extraction',
    qualityRequirement: 'cheapest-that-works',
    repeatedPrefixShare: 0.1,
    batchableShare: 1,
    inferred: {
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
  },
]

export function workloadLineToDraft(line: WorkloadLine): DraftWorkloadLine {
  return {
    id: nextLineId(),
    provider: line.provider,
    modelId: line.modelId,
    requestsPerMonth: String(line.requestsPerMonth),
    averageInputTokens: String(line.averageInputTokens),
    averageOutputTokens: String(line.averageOutputTokens),
    taskType: line.taskType,
    qualityRequirement: line.qualityRequirement,
    repeatedPrefixPercent: String(Math.round(line.repeatedPrefixShare * 10000) / 100),
    batchablePercent: String(Math.round(line.batchableShare * 10000) / 100),
    inferred: { ...line.inferred },
  }
}
