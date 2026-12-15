import type { Provider } from './workload.js'

export type PricedProvider = Extract<Provider, 'openai' | 'anthropic'>

export interface PriceSource {
  sourceUrl: string
  checkedOn: '2026-12-15'
}

export interface TokenPrice {
  inputPerMillion: number
  outputPerMillion: number
  source: PriceSource
}

export interface PromptCachePrice {
  writePerMillion: number
  readPerMillion: number
  writeTtlMinutes: number
  source: PriceSource
}

export interface BatchPrice extends TokenPrice {
  discountFraction: 0.5
}

export interface LongContextPrice {
  promptThresholdTokens: number
  standard: TokenPrice
  promptCache: PromptCachePrice
  batch: BatchPrice
}

export interface ModelPricing {
  provider: PricedProvider
  modelId: string
  displayName: string
  standard: TokenPrice
  promptCache: PromptCachePrice
  batch: BatchPrice
  longContext?: LongContextPrice
}

const checkedOn = '2026-12-15' as const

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
      source: { sourceUrl: openAiPricingUrl, checkedOn },
    },
    promptCache: {
      writePerMillion: 10,
      readPerMillion: 0.4,
      writeTtlMinutes: 30,
      source: {
        sourceUrl: `${openAiPricingUrl}; ${openAiCacheUrl}`,
        checkedOn,
      },
    },
    batch: {
      inputPerMillion: 4,
      outputPerMillion: 20,
      discountFraction: 0.5,
      source: { sourceUrl: openAiBatchUrl, checkedOn },
    },
  },
  {
    provider: 'openai',
    modelId: 'gpt-6.2-sol',
    displayName: 'GPT-6.2 Sol',
    standard: {
      inputPerMillion: 2,
      outputPerMillion: 10,
      source: { sourceUrl: openAiPricingUrl, checkedOn },
    },
    promptCache: {
      writePerMillion: 2.5,
      readPerMillion: 0.1,
      writeTtlMinutes: 30,
      source: {
        sourceUrl: `${openAiPricingUrl}; ${openAiCacheUrl}`,
        checkedOn,
      },
    },
    batch: {
      inputPerMillion: 1,
      outputPerMillion: 5,
      discountFraction: 0.5,
      source: { sourceUrl: openAiBatchUrl, checkedOn },
    },
  },
  {
    provider: 'openai',
    modelId: 'gpt-6-luna',
    displayName: 'GPT-6 Luna',
    standard: {
      inputPerMillion: 0.1,
      outputPerMillion: 0.5,
      source: { sourceUrl: openAiPricingUrl, checkedOn },
    },
    promptCache: {
      writePerMillion: 0.125,
      readPerMillion: 0.01,
      writeTtlMinutes: 30,
      source: {
        sourceUrl:
          'https://developers.openai.com/api/docs/models/gpt-6-luna; ' +
          `${openAiPricingUrl}; ${openAiCacheUrl}`,
        checkedOn,
      },
    },
    batch: {
      inputPerMillion: 0.05,
      outputPerMillion: 0.25,
      discountFraction: 0.5,
      source: { sourceUrl: openAiBatchUrl, checkedOn },
    },
    longContext: {
      promptThresholdTokens: 272_000,
      standard: {
        inputPerMillion: 0.2,
        outputPerMillion: 0.75,
        source: {
          sourceUrl: 'https://developers.openai.com/api/docs/models/gpt-6-luna',
          checkedOn,
        },
      },
      promptCache: {
        writePerMillion: 0.25,
        readPerMillion: 0.02,
        writeTtlMinutes: 30,
        source: {
          sourceUrl: 'https://developers.openai.com/api/docs/models/gpt-6-luna',
          checkedOn,
        },
      },
      batch: {
        inputPerMillion: 0.1,
        outputPerMillion: 0.375,
        discountFraction: 0.5,
        source: {
          sourceUrl: `${openAiBatchUrl}; https://developers.openai.com/api/docs/models/gpt-6-luna`,
          checkedOn,
        },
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
        checkedOn,
      },
    },
    promptCache: {
      writePerMillion: 5,
      readPerMillion: 0.2,
      writeTtlMinutes: 5,
      source: {
        sourceUrl:
          'https://platform.claude.com/docs/en/models/opus-5-5/overview; ' + anthropicCacheUrl,
        checkedOn,
      },
    },
    batch: {
      inputPerMillion: 2,
      outputPerMillion: 10,
      discountFraction: 0.5,
      source: { sourceUrl: anthropicBatchUrl, checkedOn },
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
        checkedOn,
      },
    },
    promptCache: {
      writePerMillion: 2.5,
      readPerMillion: 0.1,
      writeTtlMinutes: 5,
      source: {
        sourceUrl:
          'https://platform.claude.com/docs/en/models/sonnet-5-5/overview; ' + anthropicCacheUrl,
        checkedOn,
      },
    },
    batch: {
      inputPerMillion: 1,
      outputPerMillion: 5,
      discountFraction: 0.5,
      source: { sourceUrl: anthropicBatchUrl, checkedOn },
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
        checkedOn,
      },
    },
    promptCache: {
      writePerMillion: 0.125,
      readPerMillion: 0.01,
      writeTtlMinutes: 5,
      source: {
        sourceUrl:
          'https://platform.claude.com/docs/en/models/haiku-5-5/overview; ' + anthropicCacheUrl,
        checkedOn,
      },
    },
    batch: {
      inputPerMillion: 0.05,
      outputPerMillion: 0.25,
      discountFraction: 0.5,
      source: { sourceUrl: anthropicBatchUrl, checkedOn },
    },
    longContext: {
      promptThresholdTokens: 100_000,
      standard: {
        inputPerMillion: 0.5,
        outputPerMillion: 2.5,
        source: {
          sourceUrl: 'https://platform.claude.com/docs/en/models/haiku-5-5/overview',
          checkedOn,
        },
      },
      promptCache: {
        writePerMillion: 0.625,
        readPerMillion: 0.05,
        writeTtlMinutes: 5,
        source: {
          sourceUrl:
            'https://platform.claude.com/docs/en/models/haiku-5-5/overview; ' + anthropicCacheUrl,
          checkedOn,
        },
      },
      batch: {
        inputPerMillion: 0.25,
        outputPerMillion: 1.25,
        discountFraction: 0.5,
        source: { sourceUrl: anthropicBatchUrl, checkedOn },
      },
    },
  },
] satisfies readonly ModelPricing[]
