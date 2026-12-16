import type { Provider } from './workload.js'

export type PricedProvider = Extract<
  Provider,
  'openai' | 'anthropic' | 'google' | 'mistral' | 'deepseek' | 'groq'
>

export interface PriceSource {
  sourceUrl: string
  checkedOn: '2026-12-15' | '2026-12-16'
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
  source: PriceSource
}

export interface BatchPrice extends TokenPrice {
  discountFraction: 0.5
}

export interface LongContextPrice {
  promptThresholdTokens: number
  standard: TokenPrice
  promptCache?: PromptCachePrice
  batch?: BatchPrice
}

export interface ModelPricing {
  provider: PricedProvider
  modelId: string
  displayName: string
  standard: TokenPrice
  promptCache?: PromptCachePrice
  batch?: BatchPrice
  longContext?: LongContextPrice
}

const checkedOn = '2026-12-16' as const

const openAiPricingUrl = 'https://developers.openai.com/api/docs/pricing'
const openAiCacheUrl = 'https://developers.openai.com/api/docs/guides/prompt-caching'
const openAiBatchUrl = 'https://developers.openai.com/api/docs/guides/batch'
const anthropicPricingUrl = 'https://platform.claude.com/docs/en/about-claude/pricing'
const anthropicCacheUrl = 'https://platform.claude.com/docs/en/build-with-claude/prompt-caching'
const anthropicBatchUrl = 'https://platform.claude.com/docs/en/build-with-claude/batch-processing'

export const modelPricing = [
  {
    provider: 'openai',
    modelId: 'gpt-6.3-astra',
    displayName: 'GPT-6.3 Astra',
    standard: {
      inputPerMillion: 8,
      outputPerMillion: 40,
      source: { sourceUrl: openAiPricingUrl, checkedOn: '2026-12-15' },
    },
    promptCache: {
      writePerMillion: 10,
      readPerMillion: 0.4,
      writeTtlMinutes: 30,
      source: {
        sourceUrl: `${openAiPricingUrl}; ${openAiCacheUrl}`,
        checkedOn: '2026-12-15',
      },
    },
    batch: {
      inputPerMillion: 4,
      outputPerMillion: 20,
      discountFraction: 0.5,
      source: { sourceUrl: openAiBatchUrl, checkedOn: '2026-12-15' },
    },
  },
  {
    provider: 'openai',
    modelId: 'gpt-6.2-sol',
    displayName: 'GPT-6.2 Sol',
    standard: {
      inputPerMillion: 2,
      outputPerMillion: 10,
      source: { sourceUrl: openAiPricingUrl, checkedOn: '2026-12-15' },
    },
    promptCache: {
      writePerMillion: 2.5,
      readPerMillion: 0.1,
      writeTtlMinutes: 30,
      source: {
        sourceUrl: `${openAiPricingUrl}; ${openAiCacheUrl}`,
        checkedOn: '2026-12-15',
      },
    },
    batch: {
      inputPerMillion: 1,
      outputPerMillion: 5,
      discountFraction: 0.5,
      source: { sourceUrl: openAiBatchUrl, checkedOn: '2026-12-15' },
    },
  },
  {
    provider: 'openai',
    modelId: 'gpt-6-luna',
    displayName: 'GPT-6 Luna',
    standard: {
      inputPerMillion: 0.1,
      outputPerMillion: 0.5,
      source: { sourceUrl: openAiPricingUrl, checkedOn: '2026-12-15' },
    },
    promptCache: {
      writePerMillion: 0.125,
      readPerMillion: 0.01,
      writeTtlMinutes: 30,
      source: {
        sourceUrl:
          'https://developers.openai.com/api/docs/models/gpt-6-luna; ' +
          `${openAiPricingUrl}; ${openAiCacheUrl}`,
        checkedOn: '2026-12-15',
      },
    },
    batch: {
      inputPerMillion: 0.05,
      outputPerMillion: 0.25,
      discountFraction: 0.5,
      source: { sourceUrl: openAiBatchUrl, checkedOn: '2026-12-15' },
    },
    longContext: {
      promptThresholdTokens: 272_000,
      standard: {
        inputPerMillion: 0.2,
        outputPerMillion: 0.75,
        source: {
          sourceUrl: 'https://developers.openai.com/api/docs/models/gpt-6-luna',
          checkedOn: '2026-12-15',
        },
      },
      promptCache: {
        writePerMillion: 0.25,
        readPerMillion: 0.02,
        writeTtlMinutes: 30,
        source: {
          sourceUrl: 'https://developers.openai.com/api/docs/models/gpt-6-luna',
          checkedOn: '2026-12-15',
        },
      },
      batch: {
        inputPerMillion: 0.1,
        outputPerMillion: 0.375,
        discountFraction: 0.5,
        source: {
          sourceUrl: `${openAiBatchUrl}; https://developers.openai.com/api/docs/models/gpt-6-luna`,
          checkedOn: '2026-12-15',
        },
      },
    },
  },
  {
    provider: 'google',
    modelId: 'gemini-2.5-pro',
    displayName: 'Gemini 2.5 Pro',
    standard: {
      inputPerMillion: 1.25,
      outputPerMillion: 10,
      source: {
        sourceUrl: 'https://cloud.google.com/vertex-ai/generative-ai/pricing',
        checkedOn,
      },
    },
    promptCache: {
      writePerMillion: null,
      readPerMillion: 0.125,
      writeTtlMinutes: null,
      source: {
        sourceUrl: 'https://cloud.google.com/vertex-ai/generative-ai/pricing',
        checkedOn,
      },
    },
  },
  {
    provider: 'google',
    modelId: 'gemini-2.5-flash',
    displayName: 'Gemini 2.5 Flash',
    standard: {
      inputPerMillion: 0.3,
      outputPerMillion: 2.5,
      source: {
        sourceUrl: 'https://cloud.google.com/vertex-ai/generative-ai/pricing',
        checkedOn,
      },
    },
    promptCache: {
      writePerMillion: null,
      readPerMillion: 0.03,
      writeTtlMinutes: null,
      source: {
        sourceUrl: 'https://cloud.google.com/vertex-ai/generative-ai/pricing',
        checkedOn,
      },
    },
  },
  {
    provider: 'google',
    modelId: 'gemini-2.5-flash-lite',
    displayName: 'Gemini 2.5 Flash-Lite',
    standard: {
      inputPerMillion: 0.1,
      outputPerMillion: 0.4,
      source: {
        sourceUrl: 'https://cloud.google.com/vertex-ai/generative-ai/pricing',
        checkedOn,
      },
    },
    promptCache: {
      writePerMillion: null,
      readPerMillion: 0.01,
      writeTtlMinutes: null,
      source: {
        sourceUrl: 'https://cloud.google.com/vertex-ai/generative-ai/pricing',
        checkedOn,
      },
    },
  },
  {
    provider: 'mistral',
    modelId: 'mistral-large-4-0',
    displayName: 'Mistral Large 4',
    standard: {
      inputPerMillion: 0.7,
      outputPerMillion: 2.1,
      source: {
        sourceUrl: 'https://docs.mistral.ai/models/mistral-large-4-0',
        checkedOn,
      },
    },
    promptCache: {
      writePerMillion: null,
      readPerMillion: 0.07,
      writeTtlMinutes: null,
      source: {
        sourceUrl: 'https://docs.mistral.ai/models/mistral-large-4-0',
        checkedOn,
      },
    },
  },
  {
    provider: 'mistral',
    modelId: 'mistral-small-4-0-26-03',
    displayName: 'Mistral Small 4',
    standard: {
      inputPerMillion: 0.15,
      outputPerMillion: 0.6,
      source: {
        sourceUrl: 'https://docs.mistral.ai/models/mistral-small-4-0-26-03',
        checkedOn,
      },
    },
  },
  {
    provider: 'mistral',
    modelId: 'ministral-3b-2512',
    displayName: 'Ministral 3 3B',
    standard: {
      inputPerMillion: 0.1,
      outputPerMillion: 0.1,
      source: {
        sourceUrl: 'https://docs.mistral.ai/models/ministral-3-3b-25-12',
        checkedOn,
      },
    },
  },
  {
    provider: 'deepseek',
    modelId: 'deepseek-v4-pro',
    displayName: 'DeepSeek V4 Pro',
    standard: {
      inputPerMillion: 0.66,
      outputPerMillion: 1.98,
      source: {
        sourceUrl: 'https://api-docs.deepseek.com/quick_start/pricing',
        checkedOn,
      },
    },
    promptCache: {
      writePerMillion: null,
      readPerMillion: 0.022,
      writeTtlMinutes: null,
      source: {
        sourceUrl: 'https://api-docs.deepseek.com/quick_start/pricing',
        checkedOn,
      },
    },
  },
  {
    provider: 'deepseek',
    modelId: 'deepseek-flash',
    displayName: 'DeepSeek V4.1 Flash',
    standard: {
      inputPerMillion: 0.15,
      outputPerMillion: 0.6,
      source: {
        sourceUrl: 'https://api-docs.deepseek.com/quick_start/pricing',
        checkedOn,
      },
    },
    promptCache: {
      writePerMillion: null,
      readPerMillion: 0.003,
      writeTtlMinutes: null,
      source: {
        sourceUrl: 'https://api-docs.deepseek.com/quick_start/pricing',
        checkedOn,
      },
    },
  },
  {
    provider: 'anthropic',
    modelId: 'claude-opus-5-5',
    displayName: 'Claude Opus 5.5',
    standard: {
      inputPerMillion: 4,
      outputPerMillion: 20,
      source: {
        sourceUrl: `${anthropicPricingUrl}; https://platform.claude.com/docs/en/models/opus-5-5/overview`,
        checkedOn: '2026-12-15',
      },
    },
    promptCache: {
      writePerMillion: 5,
      readPerMillion: 0.2,
      writeTtlMinutes: 5,
      source: {
        sourceUrl:
          'https://platform.claude.com/docs/en/models/opus-5-5/overview; ' + anthropicCacheUrl,
        checkedOn: '2026-12-15',
      },
    },
    batch: {
      inputPerMillion: 2,
      outputPerMillion: 10,
      discountFraction: 0.5,
      source: { sourceUrl: anthropicBatchUrl, checkedOn: '2026-12-15' },
    },
  },
  {
    provider: 'anthropic',
    modelId: 'claude-sonnet-5-5',
    displayName: 'Claude Sonnet 5.5',
    standard: {
      inputPerMillion: 2,
      outputPerMillion: 10,
      source: {
        sourceUrl: `${anthropicPricingUrl}; https://platform.claude.com/docs/en/models/sonnet-5-5/overview`,
        checkedOn: '2026-12-15',
      },
    },
    promptCache: {
      writePerMillion: 2.5,
      readPerMillion: 0.1,
      writeTtlMinutes: 5,
      source: {
        sourceUrl:
          'https://platform.claude.com/docs/en/models/sonnet-5-5/overview; ' + anthropicCacheUrl,
        checkedOn: '2026-12-15',
      },
    },
    batch: {
      inputPerMillion: 1,
      outputPerMillion: 5,
      discountFraction: 0.5,
      source: { sourceUrl: anthropicBatchUrl, checkedOn: '2026-12-15' },
    },
  },
  {
    provider: 'anthropic',
    modelId: 'claude-haiku-5-5',
    displayName: 'Claude Haiku 5.5',
    standard: {
      inputPerMillion: 0.1,
      outputPerMillion: 0.5,
      source: {
        sourceUrl: `${anthropicPricingUrl}; https://platform.claude.com/docs/en/models/haiku-5-5/overview`,
        checkedOn: '2026-12-15',
      },
    },
    promptCache: {
      writePerMillion: 0.125,
      readPerMillion: 0.01,
      writeTtlMinutes: 5,
      source: {
        sourceUrl:
          'https://platform.claude.com/docs/en/models/haiku-5-5/overview; ' + anthropicCacheUrl,
        checkedOn: '2026-12-15',
      },
    },
    batch: {
      inputPerMillion: 0.05,
      outputPerMillion: 0.25,
      discountFraction: 0.5,
      source: { sourceUrl: anthropicBatchUrl, checkedOn: '2026-12-15' },
    },
    longContext: {
      promptThresholdTokens: 100_000,
      standard: {
        inputPerMillion: 0.5,
        outputPerMillion: 2.5,
        source: {
          sourceUrl: 'https://platform.claude.com/docs/en/models/haiku-5-5/overview',
          checkedOn: '2026-12-15',
        },
      },
      promptCache: {
        writePerMillion: 0.625,
        readPerMillion: 0.05,
        writeTtlMinutes: 5,
        source: {
          sourceUrl:
            'https://platform.claude.com/docs/en/models/haiku-5-5/overview; ' + anthropicCacheUrl,
          checkedOn: '2026-12-15',
        },
      },
      batch: {
        inputPerMillion: 0.25,
        outputPerMillion: 1.25,
        discountFraction: 0.5,
        source: { sourceUrl: anthropicBatchUrl, checkedOn: '2026-12-15' },
      },
    },
  },
] satisfies readonly ModelPricing[]

export const hostedLlamaTodoModels = [
  {
    provider: 'groq' as const,
    modelId: 'llama-3.3-70b-versatile',
    displayName: 'Llama 3.3 70B Versatile',
    pricingStatus: 'TODO: verify' as const,
    sourceUrl: 'https://groq.com/pricing',
    checkedOn: '2026-12-16' as const,
  },
  {
    provider: 'groq' as const,
    modelId: 'llama-3.1-8b-instant',
    displayName: 'Llama 3.1 8B Instant',
    pricingStatus: 'TODO: verify' as const,
    sourceUrl: 'https://groq.com/pricing',
    checkedOn: '2026-12-16' as const,
  },
  {
    provider: 'groq' as const,
    modelId: 'llama-3.2-1b-preview',
    displayName: 'Llama 3.2 1B Preview',
    pricingStatus: 'TODO: verify' as const,
    sourceUrl: 'https://groq.com/pricing',
    checkedOn: '2026-12-16' as const,
  },
]
