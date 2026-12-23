import {
  existingModelMetadata,
  expandedModelPricing,
  type ModelCatalogMetadata,
} from './catalog-extensions.js'
import type { Provider } from './workload.js'

export const PRICING_CATALOG_VERSION = '2026-12-23.v2'

export type PricedProvider = Extract<
  Provider,
  | 'openai'
  | 'anthropic'
  | 'google'
  | 'mistral'
  | 'deepseek'
  | 'groq'
  | 'together'
  | 'fireworks'
  | 'xai'
  | 'cohere'
>

export interface PriceSource {
  sourceUrls: string[]
  checkedOn: string
}

export interface TokenPrice {
  inputPerMillion: number
  outputPerMillion: number
  source: PriceSource
}

export interface PromptCachePrice {
  writePerMillion: number | null
  readPerMillion: number | null
  writeTtlMinutes: number | null
  cacheStoragePerMillionPerHour?: number | null
  source: PriceSource
}

export interface BatchPrice extends TokenPrice {
  discountFraction: number
}

export interface LongContextPrice {
  promptThresholdTokens: number
  standard: TokenPrice
  promptCache?: PromptCachePrice
  batch?: BatchPrice
}

export type ModelLifecycleStatus =
  'active' | 'transition-recommended' | 'phasing-out' | 'deprecated'

export interface ScheduledPriceChange {
  effectiveOn: string
  promptCacheWriteMultiplier: number
  writeTtlMinutes: number | null
  sourceUrl: string
  note: string
}

export interface ModelPricing {
  provider: PricedProvider
  modelId: string
  displayName: string
  /**
   * Anthropic Message Batches stack with prompt caching per
   * https://platform.claude.com/docs/en/build-with-claude/prompt-caching.
   * OpenAI (https://developers.openai.com/api/docs/guides/batch),
   * Google (https://ai.google.dev/gemini-api/docs/pricing),
   * Mistral (https://docs.mistral.ai/getting-started/models),
   * Groq (https://console.groq.com/docs/batch), and DeepSeek do not stack batch and cache discounts.
   */
  stacksBatchWithCaching: boolean
  hasPeakOffPeak?: boolean
  lifecycleStatus: ModelLifecycleStatus
  pricingVerified?: boolean
  deprecationNote?: string
  deprecationSource?: PriceSource
  pricingNote?: string
  effectiveFrom?: string
  effectiveUntil?: string
  retirementDate?: string
  catalog?: ModelCatalogMetadata
  scheduledChanges?: ScheduledPriceChange[]
  standard: TokenPrice
  promptCache?: PromptCachePrice
  batch?: BatchPrice
  longContext?: LongContextPrice
}

const checkedOn = '2026-12-17'

const openAiPricingUrl = 'https://developers.openai.com/api/docs/pricing'
const openAiCacheUrl = 'https://developers.openai.com/api/docs/guides/prompt-caching'
const openAiBatchUrl = 'https://developers.openai.com/api/docs/guides/batch'
const anthropicPricingUrl = 'https://platform.claude.com/docs/en/about-claude/pricing'
const anthropicCacheUrl = 'https://platform.claude.com/docs/en/build-with-claude/prompt-caching'
const anthropicBatchUrl = 'https://platform.claude.com/docs/en/build-with-claude/batch-processing'
const googlePricingUrl = 'https://ai.google.dev/gemini-api/docs/pricing'
const vertexPricingUrl = 'https://cloud.google.com/vertex-ai/generative-ai/pricing'
const mistralModelsUrl = 'https://docs.mistral.ai/getting-started/models'
const deepSeekPricingUrl = 'https://api-docs.deepseek.com/quick_start/pricing'
const groqPricingUrl = 'https://groq.com/pricing'
const groqModelsUrl = 'https://console.groq.com/docs/models'
const groqBatchUrl = 'https://console.groq.com/docs/batch'

export const baseModelPricing = [
  {
    provider: 'openai',
    modelId: 'gpt-6.3-astra',
    displayName: 'GPT-6.3 Astra',
    stacksBatchWithCaching: false,
    lifecycleStatus: 'active',
    standard: {
      inputPerMillion: 8,
      outputPerMillion: 40,
      source: { sourceUrls: [openAiPricingUrl], checkedOn },
    },
    promptCache: {
      writePerMillion: 10,
      readPerMillion: 0.4,
      writeTtlMinutes: 30,
      source: {
        sourceUrls: [openAiPricingUrl, openAiCacheUrl],
        checkedOn,
      },
    },
    batch: {
      inputPerMillion: 4,
      outputPerMillion: 20,
      discountFraction: 0.5,
      source: { sourceUrls: [openAiBatchUrl], checkedOn },
    },
  },
  {
    provider: 'openai',
    modelId: 'gpt-6.2-sol',
    displayName: 'GPT-6.2 Sol',
    stacksBatchWithCaching: false,
    lifecycleStatus: 'active',
    standard: {
      inputPerMillion: 2,
      outputPerMillion: 10,
      source: { sourceUrls: [openAiPricingUrl], checkedOn },
    },
    promptCache: {
      writePerMillion: 2.5,
      readPerMillion: 0.1,
      writeTtlMinutes: 30,
      source: {
        sourceUrls: [openAiPricingUrl, openAiCacheUrl],
        checkedOn,
      },
    },
    batch: {
      inputPerMillion: 1,
      outputPerMillion: 5,
      discountFraction: 0.5,
      source: { sourceUrls: [openAiBatchUrl], checkedOn },
    },
  },
  {
    provider: 'openai',
    modelId: 'gpt-6-luna',
    displayName: 'GPT-6 Luna',
    stacksBatchWithCaching: false,
    lifecycleStatus: 'active',
    standard: {
      inputPerMillion: 0.1,
      outputPerMillion: 0.5,
      source: { sourceUrls: [openAiPricingUrl], checkedOn },
    },
    promptCache: {
      writePerMillion: 0.125,
      readPerMillion: 0.01,
      writeTtlMinutes: 30,
      source: {
        sourceUrls: [
          'https://developers.openai.com/api/docs/models/gpt-6-luna',
          openAiPricingUrl,
          openAiCacheUrl,
        ],
        checkedOn,
      },
    },
    batch: {
      inputPerMillion: 0.05,
      outputPerMillion: 0.25,
      discountFraction: 0.5,
      source: { sourceUrls: [openAiBatchUrl], checkedOn },
    },
    longContext: {
      promptThresholdTokens: 272_000,
      standard: {
        inputPerMillion: 0.2,
        outputPerMillion: 0.75,
        source: {
          sourceUrls: ['https://developers.openai.com/api/docs/models/gpt-6-luna'],
          checkedOn,
        },
      },
      promptCache: {
        writePerMillion: 0.25,
        readPerMillion: 0.02,
        writeTtlMinutes: 30,
        source: {
          sourceUrls: ['https://developers.openai.com/api/docs/models/gpt-6-luna'],
          checkedOn,
        },
      },
      batch: {
        inputPerMillion: 0.1,
        outputPerMillion: 0.375,
        discountFraction: 0.5,
        source: {
          sourceUrls: [openAiBatchUrl, 'https://developers.openai.com/api/docs/models/gpt-6-luna'],
          checkedOn,
        },
      },
    },
  },
  {
    provider: 'anthropic',
    modelId: 'claude-fable-5-2',
    displayName: 'Claude Fable 5.2',
    stacksBatchWithCaching: true,
    lifecycleStatus: 'active',
    standard: {
      inputPerMillion: 8,
      outputPerMillion: 40,
      source: {
        sourceUrls: [
          anthropicPricingUrl,
          'https://platform.claude.com/docs/en/models/fable-5-2/overview',
        ],
        checkedOn,
      },
    },
    promptCache: {
      writePerMillion: 10,
      readPerMillion: 0.2,
      writeTtlMinutes: 5,
      source: {
        sourceUrls: [anthropicPricingUrl, anthropicCacheUrl],
        checkedOn,
      },
    },
    batch: {
      inputPerMillion: 4,
      outputPerMillion: 20,
      discountFraction: 0.5,
      source: { sourceUrls: [anthropicPricingUrl, anthropicBatchUrl], checkedOn },
    },
  },
  {
    provider: 'anthropic',
    modelId: 'claude-opus-5-5',
    displayName: 'Claude Opus 5.5',
    stacksBatchWithCaching: true,
    lifecycleStatus: 'active',
    standard: {
      inputPerMillion: 4,
      outputPerMillion: 20,
      source: {
        sourceUrls: [
          anthropicPricingUrl,
          'https://platform.claude.com/docs/en/models/opus-5-5/overview',
        ],
        checkedOn,
      },
    },
    promptCache: {
      writePerMillion: 5,
      readPerMillion: 0.2,
      writeTtlMinutes: 5,
      source: {
        sourceUrls: [
          'https://platform.claude.com/docs/en/models/opus-5-5/overview',
          anthropicCacheUrl,
        ],
        checkedOn,
      },
    },
    batch: {
      inputPerMillion: 2,
      outputPerMillion: 10,
      discountFraction: 0.5,
      source: { sourceUrls: [anthropicBatchUrl], checkedOn },
    },
  },
  {
    provider: 'anthropic',
    modelId: 'claude-sonnet-5-5',
    displayName: 'Claude Sonnet 5.5',
    stacksBatchWithCaching: true,
    lifecycleStatus: 'active',
    standard: {
      inputPerMillion: 2,
      outputPerMillion: 10,
      source: {
        sourceUrls: [
          anthropicPricingUrl,
          'https://platform.claude.com/docs/en/models/sonnet-5-5/overview',
        ],
        checkedOn,
      },
    },
    promptCache: {
      writePerMillion: 2.5,
      readPerMillion: 0.1,
      writeTtlMinutes: 5,
      source: {
        sourceUrls: [
          'https://platform.claude.com/docs/en/models/sonnet-5-5/overview',
          anthropicCacheUrl,
        ],
        checkedOn,
      },
    },
    batch: {
      inputPerMillion: 1,
      outputPerMillion: 5,
      discountFraction: 0.5,
      source: { sourceUrls: [anthropicBatchUrl], checkedOn },
    },
  },
  {
    provider: 'anthropic',
    modelId: 'claude-haiku-5-5',
    displayName: 'Claude Haiku 5.5',
    stacksBatchWithCaching: true,
    lifecycleStatus: 'active',
    standard: {
      inputPerMillion: 0.1,
      outputPerMillion: 0.5,
      source: {
        sourceUrls: [
          anthropicPricingUrl,
          'https://platform.claude.com/docs/en/models/haiku-5-5/overview',
        ],
        checkedOn,
      },
    },
    promptCache: {
      writePerMillion: 0.125,
      readPerMillion: 0.01,
      writeTtlMinutes: 5,
      source: {
        sourceUrls: [
          'https://platform.claude.com/docs/en/models/haiku-5-5/overview',
          anthropicCacheUrl,
        ],
        checkedOn,
      },
    },
    batch: {
      inputPerMillion: 0.05,
      outputPerMillion: 0.25,
      discountFraction: 0.5,
      source: { sourceUrls: [anthropicBatchUrl], checkedOn },
    },
    longContext: {
      promptThresholdTokens: 100_000,
      standard: {
        inputPerMillion: 0.5,
        outputPerMillion: 2.5,
        source: {
          sourceUrls: ['https://platform.claude.com/docs/en/models/haiku-5-5/overview'],
          checkedOn,
        },
      },
      promptCache: {
        writePerMillion: 0.625,
        readPerMillion: 0.05,
        writeTtlMinutes: 5,
        source: {
          sourceUrls: [
            'https://platform.claude.com/docs/en/models/haiku-5-5/overview',
            anthropicCacheUrl,
          ],
          checkedOn,
        },
      },
      batch: {
        inputPerMillion: 0.25,
        outputPerMillion: 1.25,
        discountFraction: 0.5,
        source: { sourceUrls: [anthropicBatchUrl], checkedOn },
      },
    },
  },
  {
    provider: 'google',
    modelId: 'gemini-4-carbon',
    displayName: 'Gemini 4 Carbon',
    stacksBatchWithCaching: false,
    lifecycleStatus: 'active',
    pricingNote:
      'Uses implicit caching (95% read discount, no explicit storage fee; 1.25x cache write pricing announced for 2027-01-12).',
    scheduledChanges: [
      {
        effectiveOn: '2027-01-12',
        promptCacheWriteMultiplier: 1.25,
        writeTtlMinutes: 5,
        sourceUrl: googlePricingUrl,
        note: 'Announced 1.25x cache write rate effective 2027-01-12 (not applied prior to that date).',
      },
    ],
    standard: {
      inputPerMillion: 4,
      outputPerMillion: 20,
      source: { sourceUrls: [googlePricingUrl, vertexPricingUrl], checkedOn },
    },
    promptCache: {
      writePerMillion: null,
      readPerMillion: 0.2,
      writeTtlMinutes: null,
      cacheStoragePerMillionPerHour: 0,
      source: { sourceUrls: [googlePricingUrl, vertexPricingUrl], checkedOn },
    },
    batch: {
      inputPerMillion: 2,
      outputPerMillion: 10,
      discountFraction: 0.5,
      source: { sourceUrls: [googlePricingUrl, vertexPricingUrl], checkedOn },
    },
  },
  {
    provider: 'google',
    modelId: 'gemini-4-hydrogen',
    displayName: 'Gemini 4 Hydrogen',
    stacksBatchWithCaching: false,
    lifecycleStatus: 'active',
    pricingNote:
      'Uses implicit caching (95% read discount, no explicit storage fee; 1.25x cache write pricing announced for 2027-01-12).',
    scheduledChanges: [
      {
        effectiveOn: '2027-01-12',
        promptCacheWriteMultiplier: 1.25,
        writeTtlMinutes: 5,
        sourceUrl: googlePricingUrl,
        note: 'Announced 1.25x cache write rate effective 2027-01-12 (not applied prior to that date).',
      },
    ],
    standard: {
      inputPerMillion: 1.5,
      outputPerMillion: 7.5,
      source: { sourceUrls: [googlePricingUrl, vertexPricingUrl], checkedOn },
    },
    promptCache: {
      writePerMillion: null,
      readPerMillion: 0.075,
      writeTtlMinutes: null,
      cacheStoragePerMillionPerHour: 0,
      source: { sourceUrls: [googlePricingUrl, vertexPricingUrl], checkedOn },
    },
    batch: {
      inputPerMillion: 0.75,
      outputPerMillion: 3.75,
      discountFraction: 0.5,
      source: { sourceUrls: [googlePricingUrl, vertexPricingUrl], checkedOn },
    },
  },
  {
    provider: 'google',
    modelId: 'gemini-2.5-flash-lite',
    displayName: 'Gemini 2.5 Flash-Lite',
    stacksBatchWithCaching: false,
    lifecycleStatus: 'transition-recommended',
    deprecationNote:
      'Active in Gemini API docs (not deprecated), though Google recommends transitioning new projects to gemini-3.5-flash-lite or gemini-4-hydrogen.',
    deprecationSource: {
      sourceUrls: ['https://ai.google.dev/gemini-api/docs/deprecations'],
      checkedOn: '2026-12-17',
    },
    pricingNote:
      'Smallest active Gemini tier; explicit context cache storage is $1.00/1M tokens/hour while implicit caching has no storage fee.',
    standard: {
      inputPerMillion: 0.1,
      outputPerMillion: 0.4,
      source: { sourceUrls: [googlePricingUrl, vertexPricingUrl], checkedOn },
    },
    promptCache: {
      writePerMillion: null,
      readPerMillion: 0.01,
      writeTtlMinutes: null,
      cacheStoragePerMillionPerHour: 1,
      source: { sourceUrls: [googlePricingUrl, vertexPricingUrl], checkedOn },
    },
    batch: {
      inputPerMillion: 0.05,
      outputPerMillion: 0.2,
      discountFraction: 0.5,
      source: { sourceUrls: [googlePricingUrl, vertexPricingUrl], checkedOn },
    },
  },
  {
    provider: 'mistral',
    modelId: 'mistral-large-4-0',
    displayName: 'Mistral Large 4',
    stacksBatchWithCaching: false,
    lifecycleStatus: 'active',
    standard: {
      inputPerMillion: 0.7,
      outputPerMillion: 2.1,
      source: {
        sourceUrls: ['https://docs.mistral.ai/models/mistral-large-4-0', mistralModelsUrl],
        checkedOn,
      },
    },
    promptCache: {
      writePerMillion: null,
      readPerMillion: 0.07,
      writeTtlMinutes: null,
      source: {
        sourceUrls: ['https://docs.mistral.ai/models/mistral-large-4-0', mistralModelsUrl],
        checkedOn,
      },
    },
    batch: {
      inputPerMillion: 0.35,
      outputPerMillion: 1.05,
      discountFraction: 0.5,
      source: { sourceUrls: [mistralModelsUrl], checkedOn },
    },
  },
  {
    provider: 'mistral',
    modelId: 'mistral-small-4-0-26-03',
    displayName: 'Mistral Small 4',
    stacksBatchWithCaching: false,
    lifecycleStatus: 'active',
    pricingNote:
      'Mistral Batch API provides a flat 50% discount; model-specific prompt caching support on Mistral Small 4 remains TODO: verify.',
    standard: {
      inputPerMillion: 0.15,
      outputPerMillion: 0.6,
      source: {
        sourceUrls: ['https://docs.mistral.ai/models/mistral-small-4-0-26-03', mistralModelsUrl],
        checkedOn,
      },
    },
    batch: {
      inputPerMillion: 0.075,
      outputPerMillion: 0.3,
      discountFraction: 0.5,
      source: { sourceUrls: [mistralModelsUrl], checkedOn },
    },
  },
  {
    provider: 'mistral',
    modelId: 'ministral-3b-2512',
    displayName: 'Ministral 3 3B',
    stacksBatchWithCaching: false,
    lifecycleStatus: 'active',
    pricingNote:
      'Mistral Batch API provides a flat 50% discount; model-specific prompt caching support on Ministral 3 3B remains TODO: verify.',
    standard: {
      inputPerMillion: 0.1,
      outputPerMillion: 0.1,
      source: {
        sourceUrls: ['https://docs.mistral.ai/models/ministral-3-3b-25-12', mistralModelsUrl],
        checkedOn,
      },
    },
    batch: {
      inputPerMillion: 0.05,
      outputPerMillion: 0.05,
      discountFraction: 0.5,
      source: { sourceUrls: [mistralModelsUrl], checkedOn },
    },
  },
  {
    provider: 'deepseek',
    modelId: 'deepseek-v4-pro',
    displayName: 'DeepSeek V4 Pro',
    stacksBatchWithCaching: false,
    hasPeakOffPeak: true,
    lifecycleStatus: 'phasing-out',
    deprecationNote:
      'DeepSeek release news notes deepseek-v4-pro is being phased out and routed toward DeepSeek-V4.1-Flash.',
    deprecationSource: {
      sourceUrls: ['https://api-docs.deepseek.com/news'],
      checkedOn: '2026-12-17',
    },
    pricingNote:
      'Stores off-peak rates ($0.66/$1.98, cache read $0.022); peak is 2x during 01:00-04:00 & 06:00-10:00 UTC Mon-Fri. Engine blends at offPeak * (1 + peakShare) with default peakShare = 35/168. DeepSeek lists only 2 active models and no Batch API.',
    standard: {
      inputPerMillion: 0.66,
      outputPerMillion: 1.98,
      source: { sourceUrls: [deepSeekPricingUrl], checkedOn },
    },
    promptCache: {
      writePerMillion: null,
      readPerMillion: 0.022,
      writeTtlMinutes: null,
      source: { sourceUrls: [deepSeekPricingUrl], checkedOn },
    },
  },
  {
    provider: 'deepseek',
    modelId: 'deepseek-flash',
    displayName: 'DeepSeek V4.1 Flash',
    stacksBatchWithCaching: false,
    hasPeakOffPeak: true,
    lifecycleStatus: 'active',
    pricingNote:
      'Stores off-peak rates ($0.15/$0.60, cache read $0.003); peak is 2x during 01:00-04:00 & 06:00-10:00 UTC Mon-Fri. Engine blends at offPeak * (1 + peakShare) with default peakShare = 35/168. DeepSeek lists only 2 active models and no Batch API.',
    standard: {
      inputPerMillion: 0.15,
      outputPerMillion: 0.6,
      source: { sourceUrls: [deepSeekPricingUrl], checkedOn },
    },
    promptCache: {
      writePerMillion: null,
      readPerMillion: 0.003,
      writeTtlMinutes: null,
      source: { sourceUrls: [deepSeekPricingUrl], checkedOn },
    },
  },
  {
    provider: 'groq',
    modelId: 'llama-3.3-70b-versatile',
    displayName: 'Llama 3.3 70B Versatile (Groq)',
    stacksBatchWithCaching: false,
    lifecycleStatus: 'deprecated',
    deprecationNote:
      'Groq deprecation schedule shuts down free and developer-tier access on 2026-08-16 in favor of openai/gpt-oss-120b (enterprise committed-spend contracts unaffected).',
    deprecationSource: {
      sourceUrls: ['https://console.groq.com/docs/deprecations'],
      checkedOn: '2026-12-17',
    },
    pricingNote:
      'Groq Batch API offers 50% off and does not stack with prompt caching; Llama prompt caching on Groq is TODO: verify (documented explicitly for GPT-OSS).',
    standard: {
      inputPerMillion: 0.59,
      outputPerMillion: 0.79,
      source: { sourceUrls: [groqPricingUrl, groqModelsUrl], checkedOn },
    },
    batch: {
      inputPerMillion: 0.295,
      outputPerMillion: 0.395,
      discountFraction: 0.5,
      source: { sourceUrls: [groqBatchUrl, groqPricingUrl], checkedOn },
    },
  },
  {
    provider: 'groq',
    modelId: 'meta-llama/llama-4-scout-17b-16e-instruct',
    displayName: 'Llama 4 Scout 17B 16E (Groq)',
    stacksBatchWithCaching: false,
    lifecycleStatus: 'deprecated',
    deprecationNote:
      'Groq deprecations documentation lists the Llama 4 Scout preview shutdown date as 2026-07-17 following Meta hosted Llama API wind-down.',
    deprecationSource: {
      sourceUrls: ['https://console.groq.com/docs/deprecations'],
      checkedOn: '2026-12-17',
    },
    pricingNote:
      'Groq Batch API offers 50% off and does not stack with prompt caching; Llama prompt caching on Groq is TODO: verify.',
    standard: {
      inputPerMillion: 0.11,
      outputPerMillion: 0.34,
      source: { sourceUrls: [groqPricingUrl, groqModelsUrl], checkedOn },
    },
    batch: {
      inputPerMillion: 0.055,
      outputPerMillion: 0.17,
      discountFraction: 0.5,
      source: { sourceUrls: [groqBatchUrl, groqPricingUrl], checkedOn },
    },
  },
  {
    provider: 'groq',
    modelId: 'llama-3.1-8b-instant',
    displayName: 'Llama 3.1 8B Instant (Groq)',
    stacksBatchWithCaching: false,
    lifecycleStatus: 'deprecated',
    deprecationNote:
      'Groq deprecation schedule shuts down free and developer-tier access on 2026-08-16 in favor of openai/gpt-oss-20b (enterprise committed-spend contracts unaffected).',
    deprecationSource: {
      sourceUrls: ['https://console.groq.com/docs/deprecations'],
      checkedOn: '2026-12-17',
    },
    pricingNote:
      'Groq Batch API offers 50% off and does not stack with prompt caching; Llama prompt caching on Groq is TODO: verify.',
    standard: {
      inputPerMillion: 0.05,
      outputPerMillion: 0.08,
      source: { sourceUrls: [groqPricingUrl, groqModelsUrl], checkedOn },
    },
    batch: {
      inputPerMillion: 0.025,
      outputPerMillion: 0.04,
      discountFraction: 0.5,
      source: { sourceUrls: [groqBatchUrl, groqPricingUrl], checkedOn },
    },
  },
  {
    provider: 'groq',
    modelId: 'qwen/qwen3.8-27b',
    displayName: 'Qwen 3.8 27B (Groq)',
    stacksBatchWithCaching: false,
    lifecycleStatus: 'active',
    pricingVerified: false,
    pricingNote:
      'Active preview open-weight model on Groq; provisional $0.80/$4.00 rates from search summary — raw page fetch blocked (407), TODO: verify before enabling for recommendations.',
    standard: {
      inputPerMillion: 0.8,
      outputPerMillion: 4,
      source: { sourceUrls: [groqPricingUrl, groqModelsUrl], checkedOn },
    },
    batch: {
      inputPerMillion: 0.4,
      outputPerMillion: 2,
      discountFraction: 0.5,
      source: { sourceUrls: [groqBatchUrl, groqPricingUrl], checkedOn },
    },
  },
  {
    provider: 'groq',
    modelId: 'openai/gpt-oss-120b',
    displayName: 'OpenAI GPT-OSS 120B (Groq)',
    stacksBatchWithCaching: false,
    lifecycleStatus: 'active',
    pricingVerified: false,
    pricingNote:
      'Active production Groq replacement for Llama 3.3 70B; search showed conflicting ranges ($0.15-$0.33 / $0.60-$0.71 vs $0.33/$0.71, cached $0.17, 50% batch) — raw page fetch blocked (407), TODO: verify before enabling for recommendations.',
    standard: {
      inputPerMillion: 0.33,
      outputPerMillion: 0.71,
      source: { sourceUrls: [groqPricingUrl, groqModelsUrl], checkedOn },
    },
    promptCache: {
      writePerMillion: null,
      readPerMillion: 0.17,
      writeTtlMinutes: null,
      source: { sourceUrls: [groqPricingUrl, groqModelsUrl], checkedOn },
    },
    batch: {
      inputPerMillion: 0.165,
      outputPerMillion: 0.355,
      discountFraction: 0.5,
      source: { sourceUrls: [groqBatchUrl, groqPricingUrl], checkedOn },
    },
  },
  {
    provider: 'groq',
    modelId: 'openai/gpt-oss-20b',
    displayName: 'OpenAI GPT-OSS 20B (Groq)',
    stacksBatchWithCaching: false,
    lifecycleStatus: 'active',
    pricingVerified: false,
    pricingNote:
      'Active production Groq replacement for Llama 3.1 8B; search showed conflicting ranges ($0.075-$0.17 / $0.30-$0.36 vs $0.17/$0.36, cached $0.09, 50% batch) — raw page fetch blocked (407), TODO: verify before enabling for recommendations.',
    standard: {
      inputPerMillion: 0.17,
      outputPerMillion: 0.36,
      source: { sourceUrls: [groqPricingUrl, groqModelsUrl], checkedOn },
    },
    promptCache: {
      writePerMillion: null,
      readPerMillion: 0.09,
      writeTtlMinutes: null,
      source: { sourceUrls: [groqPricingUrl, groqModelsUrl], checkedOn },
    },
    batch: {
      inputPerMillion: 0.085,
      outputPerMillion: 0.18,
      discountFraction: 0.5,
      source: { sourceUrls: [groqBatchUrl, groqPricingUrl], checkedOn },
    },
  },
] satisfies readonly ModelPricing[]

export const modelPricing: readonly ModelPricing[] = [
  ...baseModelPricing.map((model) => {
    const metadata = existingModelMetadata[model.modelId]
    return metadata ? { ...model, catalog: metadata } : { ...model }
  }),
  ...expandedModelPricing,
]

export interface PricingEvidenceRecord {
  provider: PricedProvider
  creator: string
  modelId: string
  displayName: string
  field: string
  value: number | null
  unit: string
  currency: 'USD'
  sourceUrls: string[]
  checkedOn: string
  effectiveFrom: string | null
  effectiveUntil: string | null
  verificationStatus: 'verified' | 'search-summary' | 'provisional-todo'
  conditions: string
}

export interface PricingSnapshot {
  version: string
  asOfDate: string
  capturedAt: string
  modelCount: number
  providerCount: number
  verifiedCount: number
  unverifiedCount: number
  records: PricingEvidenceRecord[]
}

export function getPricingEvidenceRecords(
  catalog: readonly ModelPricing[] = modelPricing,
): PricingEvidenceRecord[] {
  const records: PricingEvidenceRecord[] = []

  for (const model of catalog) {
    const creator = model.catalog?.creator ?? model.provider
    const verificationStatus =
      model.catalog?.verificationStatus ??
      (model.pricingVerified === false ? 'provisional-todo' : 'search-summary')
    const baseConditions = [
      model.lifecycleStatus !== 'active' ? `Lifecycle: ${model.lifecycleStatus}` : 'Active',
      model.pricingNote ?? '',
    ]
      .filter(Boolean)
      .join(' · ')

    records.push({
      provider: model.provider,
      creator,
      modelId: model.modelId,
      displayName: model.displayName,
      field: 'standard.inputPerMillion',
      value: model.standard.inputPerMillion,
      unit: 'USD / 1M tokens',
      currency: 'USD',
      sourceUrls: model.standard.source.sourceUrls,
      checkedOn: model.standard.source.checkedOn,
      effectiveFrom: model.effectiveFrom ?? null,
      effectiveUntil: model.effectiveUntil ?? null,
      verificationStatus,
      conditions: baseConditions,
    })
    records.push({
      provider: model.provider,
      creator,
      modelId: model.modelId,
      displayName: model.displayName,
      field: 'standard.outputPerMillion',
      value: model.standard.outputPerMillion,
      unit: 'USD / 1M tokens',
      currency: 'USD',
      sourceUrls: model.standard.source.sourceUrls,
      checkedOn: model.standard.source.checkedOn,
      effectiveFrom: model.effectiveFrom ?? null,
      effectiveUntil: model.effectiveUntil ?? null,
      verificationStatus,
      conditions:
        model.catalog?.billingMode === 'input-only'
          ? `Input-only billing (output not billed) · ${baseConditions}`
          : baseConditions,
    })

    if (model.promptCache) {
      records.push({
        provider: model.provider,
        creator,
        modelId: model.modelId,
        displayName: model.displayName,
        field: 'promptCache.readPerMillion',
        value: model.promptCache.readPerMillion,
        unit: 'USD / 1M tokens',
        currency: 'USD',
        sourceUrls: model.promptCache.source.sourceUrls,
        checkedOn: model.promptCache.source.checkedOn,
        effectiveFrom: model.effectiveFrom ?? null,
        effectiveUntil: model.effectiveUntil ?? null,
        verificationStatus,
        conditions:
          model.promptCache.writePerMillion !== null
            ? `Write: $${model.promptCache.writePerMillion}/1M (TTL ${model.promptCache.writeTtlMinutes ?? 'n/a'}m)`
            : 'No separate cache write surcharge',
      })
    }

    if (model.batch) {
      records.push({
        provider: model.provider,
        creator,
        modelId: model.modelId,
        displayName: model.displayName,
        field: 'batch.inputOutputPerMillion',
        value: model.batch.discountFraction,
        unit: 'discount fraction',
        currency: 'USD',
        sourceUrls: model.batch.source.sourceUrls,
        checkedOn: model.batch.source.checkedOn,
        effectiveFrom: model.effectiveFrom ?? null,
        effectiveUntil: model.effectiveUntil ?? null,
        verificationStatus,
        conditions: `Batch $${model.batch.inputPerMillion}/$${model.batch.outputPerMillion} per 1M (${model.stacksBatchWithCaching ? 'stacks with caching' : 'non-stacking with caching'})`,
      })
    }
  }

  return records
}

export function createPricingSnapshot(
  asOfDate: string = new Date().toISOString().slice(0, 10),
  catalog: readonly ModelPricing[] = modelPricing,
): PricingSnapshot {
  const providerCount = new Set(catalog.map((model) => model.provider)).size
  const unverifiedCount = catalog.filter((model) => model.pricingVerified === false).length
  return {
    version: PRICING_CATALOG_VERSION,
    asOfDate,
    capturedAt: new Date().toISOString(),
    modelCount: catalog.length,
    providerCount,
    verifiedCount: catalog.length - unverifiedCount,
    unverifiedCount,
    records: getPricingEvidenceRecords(catalog),
  }
}

export function getDeploymentsForModelFamily(
  modelFamily: string,
  creator?: string,
): ModelPricing[] {
  return modelPricing.filter(
    (model) =>
      model.catalog?.modelFamily === modelFamily &&
      (!creator || model.catalog?.creator === creator),
  )
}

export type {
  DeploymentType,
  LatencyClass,
  ModelCapabilities,
  ModelCatalogMetadata,
  ModelCreator,
  ModelModality,
  PricingVerificationStatus,
  RegionalMultiplier,
  ServiceTierRates,
} from './catalog-extensions.js'
