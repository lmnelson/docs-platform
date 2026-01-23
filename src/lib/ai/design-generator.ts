import { getProvider, type AIProviderType } from './providers'
import { type ThemeConfig, defaultTheme, isValidTheme } from '../theme/types'

export interface FigmaTokens {
  colors?: Record<string, { value: string; description?: string }>
  typography?: Record<string, { value: string; description?: string }>
  spacing?: Record<string, { value: string; description?: string }>
  raw?: unknown
}

export interface DesignGenerationOptions {
  prompt: string
  provider: AIProviderType
  currentTheme?: Partial<ThemeConfig> | null
  figmaTokens?: FigmaTokens | null
}

export interface DesignGenerationResult {
  theme: ThemeConfig
  explanation: string
}

const DESIGN_SYSTEM_PROMPT = `You are an expert UI/UX designer specializing in documentation websites. Your task is to generate a complete theme configuration based on the user's design requirements.

You must output valid JSON matching this exact TypeScript interface:

interface ThemeConfig {
  colors: {
    primary: string        // Main dark color for text/headers (hex)
    primaryForeground: string  // Light text on primary (hex)
    muted: string          // Subtle background color (hex)
    mutedForeground: string    // Secondary text color (hex)
    border: string         // Border color (hex)
    background: string     // Page background (hex)
    foreground: string     // Main text color (hex)
    accent: string         // Links, highlights (hex)
  }
  typography: {
    fontFamily: string     // CSS font stack
    codeFontFamily: string // Monospace font stack
    baseFontSize: string   // e.g., "16px"
    lineHeight: number     // e.g., 1.6
  }
  layout: {
    sidebarWidth: string   // e.g., "280px"
    contentMaxWidth: string // e.g., "900px"
    spacing: "compact" | "normal" | "spacious"
  }
  components: {
    borderRadius: string   // e.g., "8px"
    codeBlockStyle: "dark" | "light"
  }
  customCSS?: string       // Optional additional CSS
}

Guidelines:
1. Ensure WCAG AA color contrast (4.5:1 for normal text, 3:1 for large text)
2. Use cohesive, harmonious color palettes
3. Optimize for documentation readability
4. For dark themes, invert the color scheme appropriately
5. All color values must be valid hex colors (e.g., "#0f172a")
6. When Figma design tokens are provided, use them as the foundation for your theme - map Figma colors to appropriate theme colors, use Figma typography values, etc.

Respond with a JSON object containing:
{
  "theme": <ThemeConfig>,
  "explanation": "<brief explanation of design choices>"
}

Do not include any markdown formatting or code blocks. Output only the raw JSON.`

export async function generateDesign(
  options: DesignGenerationOptions
): Promise<DesignGenerationResult> {
  const { prompt, provider: providerType, currentTheme, figmaTokens } = options

  const provider = getProvider(providerType)

  let userPrompt = ''

  // Add Figma tokens context if available
  if (figmaTokens) {
    userPrompt += `Figma Design Tokens:
${JSON.stringify(figmaTokens, null, 2)}

Use these design tokens as the foundation for generating the theme. Map the Figma colors, typography, and spacing values to the appropriate theme properties.

`
  }

  if (currentTheme) {
    userPrompt += `Current theme configuration:
${JSON.stringify(currentTheme, null, 2)}

User request: ${prompt}

Generate an updated theme configuration based on the user's request while preserving any unrelated settings.`
  } else {
    userPrompt += `User request: ${prompt}

Generate a complete theme configuration based on the user's requirements.`
  }

  const result = await provider.generateText({
    prompt: userPrompt,
    systemPrompt: DESIGN_SYSTEM_PROMPT,
    maxTokens: 2048,
    temperature: 0.7,
  })

  let parsed: { theme: ThemeConfig; explanation: string }
  try {
    parsed = JSON.parse(result.content)
  } catch {
    const jsonMatch = result.content.match(/\{[\s\S]*\}/)
    if (jsonMatch) {
      parsed = JSON.parse(jsonMatch[0])
    } else {
      throw new Error('Failed to parse AI response as JSON')
    }
  }

  if (!isValidTheme(parsed.theme)) {
    throw new Error('Generated theme does not match expected structure')
  }

  return {
    theme: {
      ...defaultTheme,
      ...parsed.theme,
      colors: { ...defaultTheme.colors, ...parsed.theme.colors },
      typography: { ...defaultTheme.typography, ...parsed.theme.typography },
      layout: { ...defaultTheme.layout, ...parsed.theme.layout },
      components: { ...defaultTheme.components, ...parsed.theme.components },
    },
    explanation: parsed.explanation || 'Design generated successfully.',
  }
}
