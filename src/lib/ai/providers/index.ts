import type { AIProvider, AIProviderType } from './types'
import { AnthropicProvider } from './anthropic'
import { GeminiProvider } from './gemini'

export type { AIProvider, AIProviderType, GenerateOptions, GenerateResult } from './types'

const providers: Record<AIProviderType, () => AIProvider> = {
  anthropic: () => new AnthropicProvider(),
  gemini: () => new GeminiProvider(),
}

export function getProvider(type: AIProviderType): AIProvider {
  const createProvider = providers[type]
  if (!createProvider) {
    throw new Error(`Unknown AI provider: ${type}`)
  }
  return createProvider()
}

export function getAvailableProviders(): AIProviderType[] {
  return (Object.keys(providers) as AIProviderType[]).filter((type) => {
    const provider = getProvider(type)
    return provider.isAvailable()
  })
}

export function getDefaultProvider(): AIProviderType {
  const available = getAvailableProviders()
  if (available.length === 0) {
    throw new Error('No AI providers available. Configure ANTHROPIC_API_KEY or GOOGLE_AI_API_KEY.')
  }
  // Prefer Anthropic if available
  return available.includes('anthropic') ? 'anthropic' : available[0]
}
