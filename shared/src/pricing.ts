import type { Provider } from './workload.js'

export type PricedProvider = Extract<
  Provider,
  'openai' | 'anthropic' | 'google' | 'mistral' | 'deepseek' | 'groq'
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

export interface ModelPricing {
  provider: PricedProvider
  modelId: string
  displayName: string
  /**
   * Anthropic Message Batches stack with prompt caching per
   * https://platform.claude.com/docs/en/build-with-claude/prompt-caching.
   * OpenAI, Google, Mistral, Groq, and DeepSeek do not stack batch and cache discounts.
   */
  stacksBatchWithCaching: boolean
  pricingNote?: string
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

export const modelPricing = [
  {
    provider: 'openai',
    modelId: 'gpt-6.3-astra',
    displayName: 'GPT-6.3 Astra',
    stacksBatchWithCaching: false,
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
    provider: 'google',
    modelId: 'gemini-2.5-pro',
    displayName: 'Gemini 2.5 Pro',
    stacksBatchWithCaching: false,
    standard: {
      inputPerMillion: 1.25,
      outputPerMillion: 10,
      source: {
        sourceUrls: ['https://cloud.google.com/vertex-ai/generative-ai/pricing'],
        checkedOn,
      },
    },
    promptCache: {
      writePerMillion: null,
      readPerMillion: 0.125,
      writeTtlMinutes: null,
      source: {
        sourceUrls: ['https://cloud.google.com/vertex-ai/generative-ai/pricing'],
        checkedOn,
      },
    },
  },
  {
    provider: 'google',
    modelId: 'gemini-2.5-flash',
    displayName: 'Gemini 2.5 Flash',
    stacksBatchWithCaching: false,
    standard: {
      inputPerMillion: 0.3,
      outputPerMillion: 2.5,
      source: {
        sourceUrls: ['https://cloud.google.com/vertex-ai/generative-ai/pricing'],
        checkedOn,
      },
    },
    promptCache: {
      writePerMillion: null,
      readPerMillion: 0.03,
      writeTtlMinutes: null,
      source: {
        sourceUrls: ['https://cloud.google.com/vertex-ai/generative-ai/pricing'],
        checkedOn,
      },
    },
  },
  {
    provider: 'google',
    modelId: 'gemini-2.5-flash-lite',
    displayName: 'Gemini 2.5 Flash-Lite',
    stacksBatchWithCaching: false,
    standard: {
      inputPerMillion: 0.1,
      outputPerMillion: 0.4,
      source: {
        sourceUrls: ['https://cloud.google.com/vertex-ai/generative-ai/pricing'],
        checkedOn,
      },
    },
    promptCache: {
      writePerMillion: null,
      readPerMillion: 0.01,
      writeTtlMinutes: null,
      source: {
        sourceUrls: ['https://cloud.google.com/vertex-ai/generative-ai/pricing'],
        checkedOn,
      },
    },
  },
  {
    provider: 'mistral',
    modelId: 'mistral-large-4-0',
    displayName: 'Mistral Large 4',
    stacksBatchWithCaching: false,
    standard: {
      inputPerMillion: 0.7,
      outputPerMillion: 2.1,
      source: {
        sourceUrls: ['https://docs.mistral.ai/models/mistral-large-4-0'],
        checkedOn,
      },
    },
    promptCache: {
      writePerMillion: null,
      readPerMillion: 0.07,
      writeTtlMinutes: null,
      source: {
        sourceUrls: ['https://docs.mistral.ai/models/mistral-large-4-0'],
        checkedOn,
      },
    },
  },
  {
    provider: 'mistral',
    modelId: 'mistral-small-4-0-26-03',
    displayName: 'Mistral Small 4',
    stacksBatchWithCaching: false,
    standard: {
      inputPerMillion: 0.15,
      outputPerMillion: 0.6,
      source: {
        sourceUrls: ['https://docs.mistral.ai/models/mistral-small-4-0-26-03'],
        checkedOn,
      },
    },
  },
  {
    provider: 'mistral',
    modelId: 'ministral-3b-2512',
    displayName: 'Ministral 3 3B',
    stacksBatchWithCaching: false,
    standard: {
      inputPerMillion: 0.1,
      outputPerMillion: 0.1,
      source: {
        sourceUrls: ['https://docs.mistral.ai/models/ministral-3-3b-25-12'],
        checkedOn,
      },
    },
  },
  {
    provider: 'deepseek',
    modelId: 'deepseek-v4-pro',
    displayName: 'DeepSeek V4 Pro',
    stacksBatchWithCaching: false,
    standard: {
      inputPerMillion: 0.66,
      outputPerMillion: 1.98,
      source: {
        sourceUrls: ['https://api-docs.deepseek.com/quick_start/pricing'],
        checkedOn,
      },
    },
    promptCache: {
      writePerMillion: null,
      readPerMillion: 0.022,
      writeTtlMinutes: null,
      source: {
        sourceUrls: ['https://api-docs.deepseek.com/quick_start/pricing'],
        checkedOn,
      },
    },
  },
  {
    provider: 'deepseek',
    modelId: 'deepseek-flash',
    displayName: 'DeepSeek V4.1 Flash',
    stacksBatchWithCaching: false,
    standard: {
      inputPerMillion: 0.15,
      outputPerMillion: 0.6,
      source: {
        sourceUrls: ['https://api-docs.deepseek.com/quick_start/pricing'],
        checkedOn,
      },
    },
    promptCache: {
      writePerMillion: null,
      readPerMillion: 0.003,
      writeTtlMinutes: null,
      source: {
        sourceUrls: ['https://api-docs.deepseek.com/quick_start/pricing'],
        checkedOn,
      },
    },
  },
  {
    provider: 'anthropic',
    modelId: 'claude-opus-5-5',
    displayName: 'Claude Opus 5.5',
    stacksBatchWithCaching: true,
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
