import type { ModelId, TaskType } from './workload.js'

export type QualityTier = 'frontier' | 'mid' | 'small'

export interface ModelTierPlacement {
  tier: QualityTier
  sourceUrl: string
  checkedOn: '2026-12-16'
  judgmentNote: string
}

export type TaskTierMap = Record<TaskType, ModelTierPlacement>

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
    'https://developers.openai.com/api/docs/pricing',
    'OpenAI flagship positioning; judgment: frontier for all task types.',
  ),
  'gpt-6.2-sol': createPlacement(
    'mid',
    'https://developers.openai.com/api/docs/pricing',
    'Documented everyday model; judgment: mid rather than frontier or small.',
  ),
  'gpt-6-luna': createPlacement(
    'small',
    'https://developers.openai.com/api/docs/models/gpt-6-luna',
    'Provider describes the model as efficient and high-volume; judgment: small and best for easy workloads.',
  ),
  'gemini-4-carbon': createPlacement(
    'frontier',
    'https://ai.google.dev/gemini-api/docs/models',
    'Google flagship frontier reasoning model; judgment: frontier for all task types.',
  ),
  'gemini-4-hydrogen': createPlacement(
    'mid',
    'https://ai.google.dev/gemini-api/docs/models',
    'Google balanced Gemini 4 tier; judgment: mid across task types.',
  ),
  'gemini-2.5-flash-lite': createPlacement(
    'small',
    'https://ai.google.dev/gemini-api/docs/models',
    'Smallest active Gemini Flash-Lite class; suitable for easy workloads.',
  ),
  'llama-3.3-70b-versatile': createPlacement(
    'mid',
    'https://console.groq.com/docs/models',
    'Largest Llama model in Groq hosted set; mid-tier relative to frontier proprietary models.',
  ),
  'meta-llama/llama-4-scout-17b-16e-instruct': createPlacement(
    'mid',
    'https://console.groq.com/docs/models',
    'MoE Llama 4 Scout hosted on Groq; judgment: mid-tier balanced cost/quality.',
  ),
  'llama-3.1-8b-instant': createPlacement(
    'small',
    'https://console.groq.com/docs/models',
    'Fast 8B Llama model on Groq; small-tier for high-volume easy tasks.',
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
    'Provider calls it the most capable; judgment lowers code and agentic to mid until a direct task benchmark is opened.',
  ),
  'mistral-small-4-0-26-03': createPlacement(
    'mid',
    'https://docs.mistral.ai/models/mistral-small-4-0-26-03',
    'Provider describes a hybrid instruct/reasoning/coding model; judgment: mid across tasks.',
  ),
  'ministral-3b-2512': createPlacement(
    'small',
    'https://docs.mistral.ai/models/ministral-3-3b-25-12',
    'Provider describes edge-focused quality; judgment: small and credible only for easy workloads.',
  ),
  'deepseek-v4-pro': createPlacement(
    'frontier',
    'https://api-docs.deepseek.com/quick_start/pricing',
    'Judgment: strongest selected DeepSeek model; no direct per-task public benchmark was opened.',
  ),
  'deepseek-flash': createPlacement(
    'mid',
    'https://api-docs.deepseek.com/quick_start/pricing',
    'Official pricing exposes Flash as distinct from V4 Pro; judgment: mid rather than frontier.',
  ),
  'claude-fable-5-2': createPlacement(
    'frontier',
    'https://platform.claude.com/docs/en/models/fable-5-2/overview',
    'Provider describes demanding reasoning and long-horizon agentic work; judgment: frontier for all tasks.',
  ),
  'claude-opus-5-5': createPlacement(
    'frontier',
    'https://platform.claude.com/docs/en/models/opus-5-5/overview',
    'Provider describes long-running agentic coding and knowledge work; judgment: frontier for all tasks.',
  ),
  'claude-sonnet-5-5': createPlacement(
    'mid',
    'https://platform.claude.com/docs/en/models/sonnet-5-5/overview',
    'Provider describes a speed/intelligence balance; judgment: mid across tasks.',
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
    'Provider describes high-volume classification, extraction and routing; judgment: mid only for summarisation.',
  ),
}

export function getModelTier(modelId: ModelId, taskType: TaskType): ModelTierPlacement {
  return modelTierPlacements[modelId]?.[taskType] as ModelTierPlacement
}

export function isTierAcceptable(
  modelTier: QualityTier,
  qualityRequirement: 'must-stay-frontier' | 'good-enough' | 'cheapest-that-works',
): boolean {
  if (qualityRequirement === 'must-stay-frontier') {
    return modelTier === 'frontier'
  }
  if (qualityRequirement === 'good-enough') {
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
        checkedOn: '2026-12-16',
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
        checkedOn: '2026-12-16',
        judgmentNote,
      },
    ]),
  ) as TaskTierMap
}
