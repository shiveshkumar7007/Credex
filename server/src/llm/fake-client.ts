import type { LlmClient, LlmCompletionRequest } from './types.js'

export class FakeLlmClient implements LlmClient {
  readonly providerName = 'fake' as const
  readonly modelName: string
  private readonly handler: (request: LlmCompletionRequest) => Promise<string>

  constructor(
    handler: (request: LlmCompletionRequest) => Promise<string> | string,
    modelName = 'fake-intake-model',
  ) {
    this.modelName = modelName
    this.handler = async (request) => handler(request)
  }

  completeJson(request: LlmCompletionRequest): Promise<string> {
    return this.handler(request)
  }
}
