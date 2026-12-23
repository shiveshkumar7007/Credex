export function getProductionConfigWarnings(env: NodeJS.ProcessEnv = process.env): string[] {
  const warnings: string[] = []
  const isProduction = env.NODE_ENV?.trim().toLowerCase() === 'production'

  if (isProduction) {
    if (!env.DATABASE_URL?.trim()) {
      warnings.push('DATABASE_URL is not set; report persistence and rate limiting will fail.')
    }
    if (!env.RATE_LIMIT_SALT?.trim()) {
      warnings.push(
        'RATE_LIMIT_SALT is not set; using the default dev salt weakens IP-hash privacy.',
      )
    }
    if (!env.PUBLIC_BASE_URL?.trim()) {
      warnings.push(
        'PUBLIC_BASE_URL is not set; share links and OG URLs will fall back to the request Host header and emails will use relative links.',
      )
    }
  }

  if (env.AI_ENABLED?.trim().toLowerCase() === 'true') {
    const provider = env.LLM_PROVIDER?.trim().toLowerCase() || 'openai'
    if (provider === 'openai' && !env.OPENAI_API_KEY?.trim()) {
      warnings.push('AI_ENABLED is true with LLM_PROVIDER=openai, but OPENAI_API_KEY is not set.')
    } else if (provider === 'gemini' && !env.GEMINI_API_KEY?.trim()) {
      warnings.push('AI_ENABLED is true with LLM_PROVIDER=gemini, but GEMINI_API_KEY is not set.')
    } else if (provider === 'anthropic' && !env.ANTHROPIC_API_KEY?.trim()) {
      warnings.push(
        'AI_ENABLED is true with LLM_PROVIDER=anthropic, but ANTHROPIC_API_KEY is not set.',
      )
    } else if (provider !== 'openai' && provider !== 'gemini' && provider !== 'anthropic') {
      warnings.push(
        'AI_ENABLED is true, but LLM_PROVIDER is not one of openai, gemini, or anthropic.',
      )
    }
  }

  if (env.RESEND_API_KEY?.trim() && !(env.EMAIL_FROM?.trim() || env.RESEND_FROM_EMAIL?.trim())) {
    warnings.push(
      'RESEND_API_KEY is set without EMAIL_FROM; Resend defaults to onboarding@resend.dev (deliverable only to the account owner).',
    )
  }

  return warnings
}
