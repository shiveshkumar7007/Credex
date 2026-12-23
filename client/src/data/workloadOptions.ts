import { modelPricing } from '@credex/shared'
import type {
  DataResidencyRequirement,
  ModelLifecycleStatus,
  ModelPricing,
  OptimizationPriority,
  Provider,
  QualityRequirement,
  TaskType,
  WorkloadCategory,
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
  // Optional advanced workload intelligence fields
  name?: string | undefined
  purpose?: string | undefined
  category?: WorkloadCategory | '' | undefined
  cacheHitRatePercent?: string | undefined
  maxLatencyMs?: string | undefined
  requiredContextTokens?: string | undefined
  requiresStructuredOutput?: boolean | undefined
  requiresFunctionCalling?: boolean | undefined
  requiresReasoning?: boolean | undefined
  requiresStreaming?: boolean | undefined
  requiresMultimodal?: boolean | undefined
  dataResidency?: DataResidencyRequirement | undefined
  monthlyGrowthPercent?: string | undefined
}

export const PROVIDER_OPTIONS: ReadonlyArray<{ value: Provider; label: string }> = [
  { value: 'openai', label: 'OpenAI' },
  { value: 'anthropic', label: 'Anthropic' },
  { value: 'google', label: 'Google Gemini' },
  { value: 'mistral', label: 'Mistral AI' },
  { value: 'deepseek', label: 'DeepSeek' },
  { value: 'groq', label: 'Groq (Hosted Open-Weight)' },
  { value: 'together', label: 'Together AI (Multi-Host)' },
  { value: 'fireworks', label: 'Fireworks AI (Multi-Host)' },
  { value: 'xai', label: 'xAI (Grok)' },
  { value: 'cohere', label: 'Cohere (Command / Embed / Rerank)' },
]

export const WORKLOAD_CATEGORY_OPTIONS: ReadonlyArray<{ value: WorkloadCategory; label: string }> =
  [
    { value: 'general-chat', label: 'General chat' },
    { value: 'customer-support', label: 'Customer support' },
    { value: 'classification', label: 'Classification' },
    { value: 'information-extraction', label: 'Information extraction' },
    { value: 'summarization', label: 'Summarization' },
    { value: 'code-generation', label: 'Code generation' },
    { value: 'code-review', label: 'Code review' },
    { value: 'rag', label: 'Retrieval-augmented generation (RAG)' },
    { value: 'document-processing', label: 'Document processing' },
    { value: 'embeddings', label: 'Embeddings' },
    { value: 'reranking', label: 'Reranking' },
    { value: 'agentic-workflows', label: 'Agentic workflows' },
    { value: 'tool-using-agents', label: 'Tool-using agents' },
    { value: 'multimodal', label: 'Multimodal workloads' },
    { value: 'batch-processing', label: 'Batch processing' },
  ]

export const DATA_RESIDENCY_OPTIONS: ReadonlyArray<{
  value: DataResidencyRequirement
  label: string
}> = [
  { value: 'any', label: 'No regional restriction (global)' },
  { value: 'us-only', label: 'US-only data residency' },
  { value: 'eu-only', label: 'EU-only data residency' },
]

export const OPTIMIZATION_PRIORITY_OPTIONS: ReadonlyArray<{
  value: OptimizationPriority
  label: string
}> = [
  { value: 'lowest-cost', label: 'Lowest cost' },
  { value: 'balanced', label: 'Balanced (cost, quality & latency)' },
  { value: 'highest-quality', label: 'Highest quality' },
  { value: 'lowest-latency', label: 'Lowest latency' },
  { value: 'data-residency', label: 'Data residency match' },
  { value: 'operational-simplicity', label: 'Operational simplicity' },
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

export const WORKLOAD_TEMPLATES: ReadonlyArray<{
  id: string
  label: string
  lines: readonly WorkloadLine[]
}> = [
  {
    id: 'code-agentic',
    label: 'Template: Code & Agentic',
    lines: [
      {
        provider: 'anthropic',
        modelId: 'claude-opus-5-5',
        requestsPerMonth: 15_000,
        averageInputTokens: 8_000,
        averageOutputTokens: 1_200,
        taskType: 'code-generation',
        qualityRequirement: 'must-stay-frontier',
        repeatedPrefixShare: 0.7,
        batchableShare: 0,
        name: 'PR code review agent',
        category: 'code-review',
        requiresFunctionCalling: true,
        requiresReasoning: true,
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
    ],
  },
  {
    id: 'long-rag',
    label: 'Template: Long-Context RAG',
    lines: [
      {
        provider: 'anthropic',
        modelId: 'claude-haiku-5-5',
        requestsPerMonth: 25_000,
        averageInputTokens: 90_000,
        averageOutputTokens: 400,
        taskType: 'rag-qa',
        qualityRequirement: 'cheapest-that-works',
        repeatedPrefixShare: 0.5,
        batchableShare: 0.2,
        name: 'Contract QA (near 100K cliff)',
        category: 'rag',
        requiredContextTokens: 100_000,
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
    ],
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
    ...(line.name !== undefined ? { name: line.name } : {}),
    ...(line.purpose !== undefined ? { purpose: line.purpose } : {}),
    ...(line.category !== undefined ? { category: line.category } : {}),
    ...(line.cacheHitRateOverride !== undefined
      ? { cacheHitRatePercent: String(Math.round(line.cacheHitRateOverride * 10000) / 100) }
      : {}),
    ...(line.maxLatencyMs !== undefined ? { maxLatencyMs: String(line.maxLatencyMs) } : {}),
    ...(line.requiredContextTokens !== undefined
      ? { requiredContextTokens: String(line.requiredContextTokens) }
      : {}),
    ...(line.requiresStructuredOutput !== undefined
      ? { requiresStructuredOutput: line.requiresStructuredOutput }
      : {}),
    ...(line.requiresFunctionCalling !== undefined
      ? { requiresFunctionCalling: line.requiresFunctionCalling }
      : {}),
    ...(line.requiresReasoning !== undefined ? { requiresReasoning: line.requiresReasoning } : {}),
    ...(line.requiresStreaming !== undefined ? { requiresStreaming: line.requiresStreaming } : {}),
    ...(line.requiresMultimodal !== undefined
      ? { requiresMultimodal: line.requiresMultimodal }
      : {}),
    ...(line.dataResidency !== undefined ? { dataResidency: line.dataResidency } : {}),
    ...(line.monthlyGrowthRate !== undefined
      ? { monthlyGrowthPercent: String(Math.round(line.monthlyGrowthRate * 10000) / 100) }
      : {}),
  }
}
