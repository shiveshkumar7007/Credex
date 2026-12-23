import type { ModelId, QualityRequirement, TaskType } from './workload.js'

export type QualityTier = 'frontier' | 'mid' | 'small'

export type TierSourceStatus = 'search-grounded' | 'todo-verify'

export interface ModelTierPlacement {
  tier: QualityTier
  sourceUrl: string
  sourceStatus: TierSourceStatus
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
    'TODO: verify source — page not opened directly; judgment places mid workhorse relative to GPT-6.3 Astra and GPT-6 Luna.',
    'todo-verify',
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
    'TODO: verify source — page not opened directly; judgment places mid relative to Gemini 4 Carbon and Flash-Lite.',
    'todo-verify',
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
    'TODO: verify source — Mistral flagship generalist; judgment places code-generation and agentic at mid without direct opened benchmarks.',
    'todo-verify',
  ),
  'mistral-small-4-0-26-03': createPlacement(
    'mid',
    'https://docs.mistral.ai/models/mistral-small-4-0-26-03',
    'TODO: verify source — page not opened directly; hybrid MoE instruct/reasoning model placed at mid by judgment.',
    'todo-verify',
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
    'TODO: verify source — DeepSeek-V4.1-Flash MoE update (phasing-out target for V4 Pro); judgment places at mid without opened benchmark page.',
    'todo-verify',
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
    'TODO: verify source — page not opened directly; Anthropic speed/intelligence balance placed at mid by judgment.',
    'todo-verify',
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
    'TODO: verify source — 70B Llama 3.3 (retired on Groq self-serve Aug 2026); judgment places mid relative to proprietary frontier.',
    'todo-verify',
  ),
  'meta-llama/llama-4-scout-17b-16e-instruct': createPlacement(
    'mid',
    'https://console.groq.com/docs/deprecations',
    'TODO: verify source — 17B active MoE Llama 4 Scout (deprecated on Groq Jul 2026); judgment: mid tier.',
    'todo-verify',
  ),
  'llama-3.1-8b-instant': createPlacement(
    'small',
    'https://console.groq.com/docs/model/llama-3.1-8b-instant',
    'Compact 8B Llama 3.1 low-latency model (retired on Groq self-serve Aug 2026); small tier.',
  ),
  'qwen/qwen3.8-27b': createPlacement(
    'frontier',
    'https://console.groq.com/docs/model/qwen-qwen3.8-27b',
    'TODO: verify source — active Groq preview model page not opened directly; judgment places top Groq open-weight tier.',
    'todo-verify',
  ),
  'openai/gpt-oss-120b': createPlacement(
    'mid',
    'https://console.groq.com/docs/model/openai-gpt-oss-120b',
    'TODO: verify source — active 120B MoE replacement for Llama 3.3 70B; page not opened directly, judgment: mid.',
    'todo-verify',
  ),
  'openai/gpt-oss-20b': createPlacement(
    'small',
    'https://console.groq.com/docs/model/openai-gpt-oss-20b',
    'TODO: verify source — active 20B MoE replacement for Llama 3.1 8B; page not opened directly, small tier.',
    'todo-verify',
  ),
  'deepseek-ai/DeepSeek-V4.1-Flash': createPlacement(
    'mid',
    'https://docs.together.ai/docs/serverless-models',
    'TODO: verify source — Together AI serverless deployment of DeepSeek-V4.1-Flash; page not opened directly, judgment places at mid matching direct endpoint.',
    'todo-verify',
    '2026-12-23',
  ),
  'Qwen/Qwen4-Max': createPlacement(
    'frontier',
    'https://docs.together.ai/docs/serverless-models',
    'TODO: verify source — Together AI serverless deployment of Qwen 4 Max; page not opened directly, judgment places at frontier.',
    'todo-verify',
    '2026-12-23',
  ),
  'Qwen/Qwen3.5-9B': createPlacement(
    'small',
    'https://docs.together.ai/docs/serverless-models',
    'TODO: verify source — Together AI serverless deployment of Qwen 3.5 9B; page not opened directly, judgment places at small.',
    'todo-verify',
    '2026-12-23',
  ),
  'accounts/fireworks/models/deepseek-v4-1-flash': createPlacement(
    'mid',
    'https://api-docs.deepseek.com/news',
    'TODO: verify source — Fireworks AI serverless deployment of DeepSeek-V4.1-Flash; cites upstream DeepSeek model news pending direct Fireworks model-card verification.',
    'todo-verify',
    '2026-12-23',
  ),
  'grok-4.7': createPlacement(
    'frontier',
    'https://docs.x.ai/docs/models/grok-4.7',
    'TODO: verify source — xAI Grok 4.7 flagship; page not opened directly, judgment places at frontier.',
    'todo-verify',
    '2026-12-23',
  ),
  'grok-4.5': createPlacement(
    'mid',
    'https://docs.x.ai/docs/models/grok-4.5',
    'TODO: verify source — xAI Grok 4.5; page not opened directly, judgment places at mid.',
    'todo-verify',
    '2026-12-23',
  ),
  'grok-4.3': createPlacement(
    'mid',
    'https://docs.x.ai/docs/models/grok-4.3',
    'TODO: verify source — xAI Grok 4.3; page not opened directly, judgment places at mid.',
    'todo-verify',
    '2026-12-23',
  ),
  'command-a-03-2025': createPlacement(
    'frontier',
    'https://cohere.com/command',
    'TODO: verify source — Cohere Command A flagship; page not opened directly, judgment places at frontier.',
    'todo-verify',
    '2026-12-23',
  ),
  'command-r-08-2024': createPlacement(
    'small',
    'https://cohere.com/command',
    'TODO: verify source — Cohere Command R (08-2024); page not opened directly, judgment places at small.',
    'todo-verify',
    '2026-12-23',
  ),
  'embed-5-fast': createPlacement(
    'small',
    'https://cohere.com/embed',
    'TODO: verify source — Specialist embedding model (non-generative); excluded from generative task recommendations via capability filter.',
    'todo-verify',
    '2026-12-23',
  ),
  'rerank-5-fast': createPlacement(
    'small',
    'https://cohere.com/rerank',
    'TODO: verify source — Specialist reranking model (non-generative); excluded from generative task recommendations via capability filter.',
    'todo-verify',
    '2026-12-23',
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

function createPlacement(
  tier: QualityTier,
  sourceUrl: string,
  judgmentNote: string,
  sourceStatus: TierSourceStatus = 'search-grounded',
  overrideCheckedOn: string = checkedOn,
): TaskTierMap {
  return Object.fromEntries(
    taskTypes.map((taskType) => [
      taskType,
      {
        tier,
        sourceUrl,
        sourceStatus,
        checkedOn: overrideCheckedOn,
        judgmentNote,
      },
    ]),
  ) as TaskTierMap
}

function createTierPlacement(
  sourceUrl: string,
  tiers: Record<TaskType, QualityTier>,
  judgmentNote: string,
  sourceStatus: TierSourceStatus = 'search-grounded',
): TaskTierMap {
  return Object.fromEntries(
    taskTypes.map((taskType) => [
      taskType,
      {
        tier: tiers[taskType],
        sourceUrl,
        sourceStatus,
        checkedOn,
        judgmentNote,
      },
    ]),
  ) as TaskTierMap
}
