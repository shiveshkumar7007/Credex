export type LlmProviderName = 'openai' | 'gemini' | 'anthropic' | 'fake'

export interface LlmCompletionRequest {
  systemPrompt: string
  userText: string
  maxTokens: number
  signal: AbortSignal
}

export interface LlmClient {
  readonly providerName: LlmProviderName
  readonly modelName: string
  completeJson: (request: LlmCompletionRequest) => Promise<string>
}

export class LlmUpstreamError extends Error {
  readonly status: number

  constructor(message: string, status = 502) {
    super(message)
    this.name = 'LlmUpstreamError'
    this.status = status
  }
}
