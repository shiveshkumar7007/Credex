import { LlmUpstreamError, type LlmClient, type LlmProviderName } from './types.js'

export interface HttpLlmClientOptions {
  provider: Exclude<LlmProviderName, 'fake'>
  apiKey: string
  model?: string | undefined
  fetchImpl?: typeof fetch | undefined
}

const DEFAULT_MODELS: Record<Exclude<LlmProviderName, 'fake'>, string> = {
  openai: 'gpt-4o-mini',
  gemini: 'gemini-2.5-flash',
  anthropic: 'claude-3-5-haiku-latest',
}

export function createHttpLlmClient(options: HttpLlmClientOptions): LlmClient {
  const fetchImpl = options.fetchImpl ?? fetch
  const modelName = options.model?.trim() || DEFAULT_MODELS[options.provider]

  return {
    providerName: options.provider,
    modelName,

    async completeJson({ systemPrompt, userText, maxTokens, signal }) {
      if (options.provider === 'openai') {
        const response = await fetchImpl('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${options.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: modelName,
            temperature: 0,
            max_tokens: maxTokens,
            response_format: { type: 'json_object' },
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userText },
            ],
          }),
          signal,
        })
        if (!response.ok) {
          throw new LlmUpstreamError(`OpenAI returned status ${response.status}`, response.status)
        }
        const body = (await response.json()) as {
          choices?: Array<{ message?: { content?: string } }>
        }
        const content = body.choices?.[0]?.message?.content
        if (typeof content !== 'string') {
          throw new LlmUpstreamError('OpenAI response missing message content', 502)
        }
        return content
      }

      if (options.provider === 'gemini') {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent`
        const response = await fetchImpl(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': options.apiKey,
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: 'user', parts: [{ text: userText }] }],
            generationConfig: {
              temperature: 0,
              maxOutputTokens: maxTokens,
              responseMimeType: 'application/json',
            },
          }),
          signal,
        })
        if (!response.ok) {
          throw new LlmUpstreamError(`Gemini returned status ${response.status}`, response.status)
        }
        const body = (await response.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
        }
        const content = body.candidates?.[0]?.content?.parts?.[0]?.text
        if (typeof content !== 'string') {
          throw new LlmUpstreamError('Gemini response missing text part', 502)
        }
        return content
      }

      const response = await fetchImpl('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'x-api-key': options.apiKey,
          'anthropic-version': '2023-06-01',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: modelName,
          max_tokens: maxTokens,
          temperature: 0,
          system: systemPrompt,
          messages: [{ role: 'user', content: userText }],
        }),
        signal,
      })
      if (!response.ok) {
        throw new LlmUpstreamError(`Anthropic returned status ${response.status}`, response.status)
      }
      const body = (await response.json()) as {
        content?: Array<{ type?: string; text?: string }>
      }
      const textBlock = body.content?.find((block) => block.type === 'text')
      if (!textBlock?.text) {
        throw new LlmUpstreamError('Anthropic response missing text block', 502)
      }
      return textBlock.text
    },
  }
}

export function createLlmClientFromEnv(env: NodeJS.ProcessEnv = process.env): LlmClient | null {
  const providerRaw = env.LLM_PROVIDER?.trim().toLowerCase() || 'openai'
  const model = env.LLM_MODEL?.trim() || env.OPENAI_INTAKE_MODEL?.trim() || undefined

  if (providerRaw === 'gemini') {
    const apiKey = env.GEMINI_API_KEY?.trim()
    return apiKey ? createHttpLlmClient({ provider: 'gemini', apiKey, model }) : null
  }
  if (providerRaw === 'anthropic') {
    const apiKey = env.ANTHROPIC_API_KEY?.trim()
    return apiKey ? createHttpLlmClient({ provider: 'anthropic', apiKey, model }) : null
  }
  if (providerRaw === 'openai') {
    const apiKey = env.OPENAI_API_KEY?.trim()
    return apiKey ? createHttpLlmClient({ provider: 'openai', apiKey, model }) : null
  }
  return null
}
