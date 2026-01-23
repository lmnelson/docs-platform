import type { AIProvider, GenerateOptions, GenerateResult } from './types'

export class GeminiProvider implements AIProvider {
  name = 'gemini' as const
  private apiKey: string | undefined

  constructor() {
    this.apiKey = process.env.GOOGLE_AI_API_KEY
  }

  isAvailable(): boolean {
    return Boolean(this.apiKey)
  }

  async generateText(options: GenerateOptions): Promise<GenerateResult> {
    if (!this.apiKey) {
      throw new Error('GOOGLE_AI_API_KEY is not configured')
    }

    const { prompt, systemPrompt, maxTokens = 4096, temperature = 0.7 } = options

    const contents = [
      {
        role: 'user',
        parts: [{ text: prompt }],
      },
    ]

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${this.apiKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents,
          systemInstruction: systemPrompt
            ? { parts: [{ text: systemPrompt }] }
            : undefined,
          generationConfig: {
            maxOutputTokens: maxTokens,
            temperature,
          },
        }),
      }
    )

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error?.message || 'Gemini API request failed')
    }

    const data = await response.json()

    const textContent = data.candidates?.[0]?.content?.parts?.[0]?.text || ''
    const usageMetadata = data.usageMetadata || {}

    return {
      content: textContent,
      usage: {
        inputTokens: usageMetadata.promptTokenCount || 0,
        outputTokens: usageMetadata.candidatesTokenCount || 0,
      },
    }
  }
}
