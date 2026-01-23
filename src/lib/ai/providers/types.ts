export type AIProviderType = 'anthropic' | 'gemini'

export interface GenerateOptions {
  prompt: string
  systemPrompt?: string
  maxTokens?: number
  temperature?: number
}

export interface GenerateResult {
  content: string
  usage: {
    inputTokens: number
    outputTokens: number
  }
}

export interface AIProvider {
  name: AIProviderType
  generateText(options: GenerateOptions): Promise<GenerateResult>
  isAvailable(): boolean
}
