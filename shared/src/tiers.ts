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
    'https://developers.openai.com/api/docs/models',
    'OpenAI flagship frontier model on model comparison docs and Arena leaderboard; frontier across all task types.',
  ),
  'gpt-6.2-sol': createPlacement(
    'mid',
    'https://developers.openai.com/api/docs/models',
    'Documented everyday-workhorse model delivering ~90-95% of Astra capability; judgment: mid across tasks.',
  ),
  'gpt-6-luna': createPlacement(
    'small',
    'https://developers.openai.com/api/docs/models/gpt-6-luna',
    'Provider describes it as an efficient, high-volume model for sorting and simple workflows; small tier.',
  ),
  'gemini-4-carbon': createPlacement(
    'frontier',
    'https://ai.google.dev/gemini-api/docs/models',
    'Google flagship frontier reasoning model on Gemini docs and Arena leaderboard; frontier across tasks.',
  ),
  'gemini-4-hydrogen': createPlacement(
    'mid',
    'https://ai.google.dev/gemini-api/docs/models',
    'Google balanced Gemini 4 model for everyday coding and agents; judgment: mid across task types.',
  ),
  'gemini-2.5-flash-lite': createPlacement(
    'small',
    'https://ai.google.dev/gemini-api/docs/models',
    'Lightweight legacy/transitional Gemini Flash-Lite tier; small tier suitable for easy workloads.',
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
    'Mistral flagship model; judgment places code-generation and agentic at mid until a direct public benchmark is opened.',
  ),
  'mistral-small-4-0-26-03': createPlacement(
    'mid',
    'https://docs.mistral.ai/models/mistral-small-4-0-26-03',
    'Hybrid instruct/reasoning/coding model on Mistral model docs; judgment: mid across tasks.',
  ),
  'ministral-3b-2512': createPlacement(
    'small',
    'https://docs.mistral.ai/models/ministral-3-3b-25-12',
    'Edge-focused 3B model on Mistral model docs; small tier credible for easy workloads.',
  ),
  'deepseek-v4-pro': createPlacement(
    'frontier',
    'https://api-docs.deepseek.com',
    'DeepSeek flagship model with reported DeepSWE/Terminal-Bench evaluations and Arena presence; frontier tier.',
  ),
  'deepseek-flash': createPlacement(
    'mid',
    'https://api-docs.deepseek.com',
    'DeepSeek V4.1 Flash high-throughput MoE engine; judgment: mid tier rather than frontier.',
  ),
  'claude-fable-5-2': createPlacement(
    'frontier',
    'https://platform.claude.com/docs/en/models/fable-5-2/overview',
    'Anthropic top reasoning/long-horizon agentic model on model docs and Arena Coding/Work indexes; frontier.',
  ),
  'claude-opus-5-5': createPlacement(
    'frontier',
    'https://platform.claude.com/docs/en/models/opus-5-5/overview',
    'Anthropic long-running agentic coding/knowledge model on model docs and Arena Coding leaderboard; frontier.',
  ),
  'claude-sonnet-5-5': createPlacement(
    'mid',
    'https://platform.claude.com/docs/en/models/sonnet-5-5/overview',
    'Anthropic speed/intelligence balanced model on model overview docs; judgment: mid across tasks.',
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
    'High-volume routing/classification/extraction model on Anthropic docs; judgment: mid for summarisation.',
  ),
  'llama-3.3-70b-versatile': createPlacement(
    'mid',
    'https://console.groq.com/docs/models',
    'Groq-hosted 70B Llama 3.3 benchmarked on Arena open-model tracks; judgment: mid relative to proprietary frontier.',
  ),
  'meta-llama/llama-4-scout-17b-16e-instruct': createPlacement(
    'mid',
    'https://console.groq.com/docs/models',
    'Groq-hosted Llama 4 Scout MoE model; judgment: mid tier balanced cost/quality.',
  ),
  'llama-3.1-8b-instant': createPlacement(
    'small',
    'https://console.groq.com/docs/models',
    'Groq-hosted 8B Llama 3.1 model for low-latency bulk processing; small tier.',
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
