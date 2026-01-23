export interface ThemeConfig {
  colors: {
    primary: string
    primaryForeground: string
    muted: string
    mutedForeground: string
    border: string
    background: string
    foreground: string
    accent: string
  }
  typography: {
    fontFamily: string
    codeFontFamily: string
    baseFontSize: string
    lineHeight: number
  }
  layout: {
    sidebarWidth: string
    contentMaxWidth: string
    spacing: 'compact' | 'normal' | 'spacious'
  }
  components: {
    borderRadius: string
    codeBlockStyle: 'dark' | 'light'
  }
  customCSS?: string
}

export const defaultTheme: ThemeConfig = {
  colors: {
    primary: '#0f172a',
    primaryForeground: '#f8fafc',
    muted: '#f1f5f9',
    mutedForeground: '#64748b',
    border: '#e2e8f0',
    background: '#ffffff',
    foreground: '#0f172a',
    accent: '#2563eb',
  },
  typography: {
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    codeFontFamily: "'SF Mono', Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
    baseFontSize: '16px',
    lineHeight: 1.6,
  },
  layout: {
    sidebarWidth: '280px',
    contentMaxWidth: '900px',
    spacing: 'normal',
  },
  components: {
    borderRadius: '8px',
    codeBlockStyle: 'dark',
  },
}

export function isValidTheme(theme: unknown): theme is ThemeConfig {
  if (typeof theme !== 'object' || theme === null) return false

  const t = theme as Record<string, unknown>

  return (
    typeof t.colors === 'object' &&
    typeof t.typography === 'object' &&
    typeof t.layout === 'object' &&
    typeof t.components === 'object'
  )
}

export function mergeWithDefault(partial: Partial<ThemeConfig>): ThemeConfig {
  return {
    colors: { ...defaultTheme.colors, ...partial.colors },
    typography: { ...defaultTheme.typography, ...partial.typography },
    layout: { ...defaultTheme.layout, ...partial.layout },
    components: { ...defaultTheme.components, ...partial.components },
    customCSS: partial.customCSS,
  }
}
