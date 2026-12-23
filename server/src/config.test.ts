import { describe, expect, it } from 'vitest'
import { getProductionConfigWarnings } from './config.js'

describe('getProductionConfigWarnings', () => {
  it('returns no warnings in development when AI and email are disabled', () => {
    expect(
      getProductionConfigWarnings({
        NODE_ENV: 'development',
        AI_ENABLED: 'false',
      }),
    ).toEqual([])
  })

  it('flags missing DATABASE_URL, RATE_LIMIT_SALT, and PUBLIC_BASE_URL in production without leaking values', () => {
    const warnings = getProductionConfigWarnings({
      NODE_ENV: 'production',
      AI_ENABLED: 'false',
    })
    expect(warnings).toHaveLength(3)
    expect(warnings.some((w) => w.includes('DATABASE_URL'))).toBe(true)
    expect(warnings.some((w) => w.includes('RATE_LIMIT_SALT'))).toBe(true)
    expect(warnings.some((w) => w.includes('PUBLIC_BASE_URL'))).toBe(true)
  })

  it('returns no warnings when production and enabled integrations are configured', () => {
    expect(
      getProductionConfigWarnings({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://user:pass@host/db?sslmode=verify-full',
        RATE_LIMIT_SALT: 'random-salt-value',
        PUBLIC_BASE_URL: 'https://tokenledger.example.com',
        AI_ENABLED: 'true',
        LLM_PROVIDER: 'gemini',
        GEMINI_API_KEY: 'test-key-placeholder',
        RESEND_API_KEY: 're_placeholder',
        EMAIL_FROM: 'TokenLedger <reports@example.com>',
      }),
    ).toEqual([])
  })

  it('warns when AI_ENABLED is true without the matching provider key or with an unknown provider', () => {
    expect(
      getProductionConfigWarnings({
        NODE_ENV: 'development',
        AI_ENABLED: 'true',
        LLM_PROVIDER: 'anthropic',
      }),
    ).toEqual(['AI_ENABLED is true with LLM_PROVIDER=anthropic, but ANTHROPIC_API_KEY is not set.'])

    expect(
      getProductionConfigWarnings({
        NODE_ENV: 'development',
        AI_ENABLED: 'true',
        LLM_PROVIDER: 'unknown',
      }),
    ).toEqual(['AI_ENABLED is true, but LLM_PROVIDER is not one of openai, gemini, or anthropic.'])
  })

  it('warns when RESEND_API_KEY is set without EMAIL_FROM', () => {
    const warnings = getProductionConfigWarnings({
      NODE_ENV: 'development',
      RESEND_API_KEY: 're_placeholder',
    })
    expect(warnings).toEqual([
      'RESEND_API_KEY is set without EMAIL_FROM; Resend defaults to onboarding@resend.dev (deliverable only to the account owner).',
    ])
  })
})
