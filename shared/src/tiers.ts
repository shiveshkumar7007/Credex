import type { ModelId, QualityRequirement, TaskType } from './workload.js'

export type QualityTier = 'frontier' | 'mid' | 'small'

export interface ModelTierPlacement {
  tier: QualityTier
  sourceUrl: string
  checkedOn: string
  judgmentNote: string
}

export type TaskTierMap = Record<TaskType, ModelTierPlacement>

const checkedOn = '2026-12-17'

const taskTypes: readonly TaskType[] = [
  'chat',
  'classification-extraction',
  'summarisation',
  'code-generation',
  'rag-qa',
  'agentic',
]

export const modelTierPlacements: Readonly<Record<ModelId, TaskTierMap>> = {
  'gpt-6.3-astra': createPlacement(
    'frontier',
    'https://developers.openai.com/api/docs/models/gpt-6.3-astra',
    'Flagship model for complex reasoning, agentic coding, and scientific work; frontier across all task types.',
  ),
  'gpt-6.2-sol': createPlacement(
    'mid',
    'https://developers.openai.com/api/docs/models/gpt-6.2-sol',
    'Workhorse model for everyday tasks, general coding, and scaling agents; judgment: mid across tasks.',
  ),
  'gpt-6-luna': createPlacement(
    'small',
    'https://developers.openai.com/api/docs/models/gpt-6-luna',
    'High-volume, latency-sensitive sorting and background work model; small tier.',
  ),
  'gemini-4-carbon': createPlacement(
    'frontier',
    'https://ai.google.dev/gemini-api/docs/models/gemini-4-carbon',
    'Strongest Gemini frontier reasoning model for software engineering and agentic coding; frontier across tasks.',
  ),
  'gemini-4-hydrogen': createPlacement(
    'mid',
    'https://ai.google.dev/gemini-api/docs/models/gemini-4-hydrogen',
    'Fast Gemini 4 model for everyday multimodal and agentic workflows; judgment: mid across task types.',
  ),
  'gemini-2.5-flash-lite': createPlacement(
    'small',
    'https://ai.google.dev/gemini-api/docs/deprecations',
    'Lightweight 2.5 Flash-Lite tier restricted to existing active users; small tier for easy workloads.',
  ),
  'mistral-large-4-0': createTierPlacement(
    'https://docs.mistral.ai/models/mistral-large-4-0',
    {
      chat: 'frontier',
      'classification-extraction': 'frontier',
      summarisation: 'frontier',
      'code-generation': 'mid',
      'rag-qa': 'frontier',
      agentic: 'mid',
    },
    'Mistral flagship generalist model; judgment places code-generation and agentic at mid until direct benchmarks are opened.',
  ),
  'mistral-small-4-0-26-03': createPlacement(
    'mid',
    'https://docs.mistral.ai/models/mistral-small-4-0-26-03',
    'Hybrid MoE instruct, reasoning, and agentic coding model; judgment: mid across tasks.',
  ),
  'ministral-3b-2512': createPlacement(
    'small',
    'https://docs.mistral.ai/models/ministral-3-3b-25-12',
    'Compact 3B edge model for latency-sensitive low-resource workloads; small tier.',
  ),
  'deepseek-v4-pro': createPlacement(
    'frontier',
    'https://api-docs.deepseek.com/news',
    'Heavyweight reasoning and coding escalation model (being phased out toward V4.1-Flash); frontier tier.',
  ),
  'deepseek-flash': createPlacement(
    'mid',
    'https://api-docs.deepseek.com/news',
    'DeepSeek-V4.1-Flash-1214 MoE engine with Terminal-Bench 4.1 and OSWorld V2.1 updates; judgment: mid tier.',
  ),
  'claude-fable-5-2': createPlacement(
    'frontier',
    'https://platform.claude.com/docs/en/models/fable-5-2/overview',
    'Anthropic specialist model for demanding reasoning and long-horizon agentic work; frontier tier.',
  ),
  'claude-opus-5-5': createPlacement(
    'frontier',
    'https://platform.claude.com/docs/en/models/opus-5-5/overview',
    'Anthropic flagship for long-running agentic coding and complex knowledge work; frontier tier.',
  ),
  'claude-sonnet-5-5': createPlacement(
    'mid',
    'https://platform.claude.com/docs/en/models/sonnet-5-5/overview',
    'Anthropic speed/intelligence balance for scoped enterprise and coding tasks; judgment: mid across tasks.',
  ),
  'claude-haiku-5-5': createTierPlacement(
    'https://platform.claude.com/docs/en/models/haiku-5-5/overview',
    {
      chat: 'small',
      'classification-extraction': 'small',
      summarisation: 'mid',
      'code-generation': 'small',
      'rag-qa': 'small',
      agentic: 'small',
    },
    'High-volume routing, extraction, and classification model; judgment: mid for summarisation.',
  ),
  'llama-3.3-70b-versatile': createPlacement(
    'mid',
    'https://console.groq.com/docs/model/llama-3.3-70b-versatile',
    '70B Llama 3.3 model (retired on Groq self-serve Aug 2026); judgment: mid relative to proprietary frontier.',
  ),
  'meta-llama/llama-4-scout-17b-16e-instruct': createPlacement(
    'mid',
    'https://console.groq.com/docs/deprecations',
    '17B active MoE Llama 4 Scout (deprecated on Groq Jul 2026); judgment: mid tier.',
  ),
  'llama-3.1-8b-instant': createPlacement(
    'small',
    'https://console.groq.com/docs/model/llama-3.1-8b-instant',
    'Compact 8B Llama 3.1 low-latency model (retired on Groq self-serve Aug 2026); small tier.',
  ),
  'qwen/qwen3.8-27b': createPlacement(
    'frontier',
    'https://console.groq.com/docs/model/qwen-qwen3.8-27b',
    'Active Groq open-weight preview model with reasoning/thinking effort modes; judgment: top Groq open-weight tier pending direct benchmark check.',
  ),
  'openai/gpt-oss-120b': createPlacement(
    'mid',
    'https://console.groq.com/docs/model/openai-gpt-oss-120b',
    'Active 120B production open-weight MoE replacement for Llama 3.3 70B on Groq; judgment: mid relative to proprietary frontier.',
  ),
  'openai/gpt-oss-20b': createPlacement(
    'small',
    'https://console.groq.com/docs/model/openai-gpt-oss-20b',
    'Active 20B production open-weight MoE replacement for Llama 3.1 8B on Groq; small tier.',
  ),
}

export function getModelTier(modelId: ModelId, taskType: TaskType): ModelTierPlacement {
  const placements = modelTierPlacements[modelId]
  if (!placements) {
    throw new Error(`Missing tier placement for model: ${modelId}`)
  }

  const placement = placements[taskType]
  if (!placement) {
    throw new Error(`Missing tier placement for model ${modelId} on task ${taskType}`)
  }

  return placement
}

export function isTierAcceptable(
  modelTier: QualityTier,
  qualityRequirement: QualityRequirement,
  taskType?: TaskType,
): boolean {
  if (qualityRequirement === 'must-stay-frontier') {
    return modelTier === 'frontier'
  }
  if (qualityRequirement === 'good-enough') {
    return modelTier === 'frontier' || modelTier === 'mid'
  }
  if (taskType === 'code-generation' || taskType === 'agentic') {
    return modelTier === 'frontier' || modelTier === 'mid'
  }
  return modelTier === 'frontier' || modelTier === 'mid' || modelTier === 'small'
}

function createPlacement(tier: QualityTier, sourceUrl: string, judgmentNote: string): TaskTierMap {
  return Object.fromEntries(
    taskTypes.map((taskType) => [
      taskType,
      {
        tier,
        sourceUrl,
        checkedOn,
        judgmentNote,
      },
    ]),
  ) as TaskTierMap
}

function createTierPlacement(
  sourceUrl: string,
  tiers: Record<TaskType, QualityTier>,
  judgmentNote: string,
): TaskTierMap {
  return Object.fromEntries(
    taskTypes.map((taskType) => [
      taskType,
      {
        tier: tiers[taskType],
        sourceUrl,
        checkedOn,
        judgmentNote,
      },
    ]),
  ) as TaskTierMap
}
