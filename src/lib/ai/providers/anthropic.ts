import type { AIProvider, GenerateOptions, GenerateResult } from './types'

export class AnthropicProvider implements AIProvider {
  name = 'anthropic' as const
  private apiKey: string | undefined

  constructor() {
    this.apiKey = process.env.ANTHROPIC_API_KEY
  }

  isAvailable(): boolean {
    return Boolean(this.apiKey)
  }

  async generateText(options: GenerateOptions): Promise<GenerateResult> {
    if (!this.apiKey) {
      throw new Error('ANTHROPIC_API_KEY is not configured')
    }

    const { prompt, systemPrompt, maxTokens = 4096, temperature = 0.7 } = options

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: maxTokens,
        temperature,
        system: systemPrompt,
        messages: [
          {
            role: 'user',
            content: prompt,
          },
        ],
      }),
    })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error?.message || 'Anthropic API request failed')
    }

    const data = await response.json()

    return {
      content: data.content[0].text,
      usage: {
        inputTokens: data.usage.input_tokens,
        outputTokens: data.usage.output_tokens,
      },
    }
  }
}
