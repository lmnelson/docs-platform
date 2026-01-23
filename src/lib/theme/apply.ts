import { ThemeConfig, defaultTheme, mergeWithDefault } from './types'

const spacingMap: Record<ThemeConfig['layout']['spacing'], { padding: string; gap: string }> = {
  compact: { padding: '32px', gap: '12px' },
  normal: { padding: '48px', gap: '16px' },
  spacious: { padding: '64px', gap: '24px' },
}

export function generateCSSVariables(theme: Partial<ThemeConfig> | null): string {
  const t = theme ? mergeWithDefault(theme) : defaultTheme
  const spacing = spacingMap[t.layout.spacing]

  return `
    :root {
      --primary: ${t.colors.primary};
      --primary-foreground: ${t.colors.primaryForeground};
      --muted: ${t.colors.muted};
      --muted-foreground: ${t.colors.mutedForeground};
      --border: ${t.colors.border};
      --background: ${t.colors.background};
      --foreground: ${t.colors.foreground};
      --accent: ${t.colors.accent};
      --sidebar-width: ${t.layout.sidebarWidth};
      --content-max-width: ${t.layout.contentMaxWidth};
      --border-radius: ${t.components.borderRadius};
      --font-family: ${t.typography.fontFamily};
      --code-font-family: ${t.typography.codeFontFamily};
      --base-font-size: ${t.typography.baseFontSize};
      --line-height: ${t.typography.lineHeight};
      --spacing-padding: ${spacing.padding};
      --spacing-gap: ${spacing.gap};
    }
  `.trim()
}

export function generateFullCSS(theme: Partial<ThemeConfig> | null): string {
  const t = theme ? mergeWithDefault(theme) : defaultTheme
  const spacing = spacingMap[t.layout.spacing]
  const isDarkCode = t.components.codeBlockStyle === 'dark'

  const css = `
    ${generateCSSVariables(theme)}

    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      font-family: var(--font-family);
      font-size: var(--base-font-size);
      line-height: var(--line-height);
      color: var(--foreground);
      background: var(--background);
    }

    .layout {
      display: flex;
      min-height: 100vh;
    }

    .sidebar {
      width: var(--sidebar-width);
      border-right: 1px solid var(--border);
      padding: 24px 0;
      position: fixed;
      top: 0;
      left: 0;
      height: 100vh;
      overflow-y: auto;
      background: var(--background);
    }

    .sidebar-header {
      padding: 0 24px 24px;
      border-bottom: 1px solid var(--border);
      margin-bottom: var(--spacing-gap);
    }

    .sidebar-header h1 {
      font-size: 1.25rem;
      font-weight: 600;
      color: var(--foreground);
    }

    .sidebar-nav ul {
      list-style: none;
    }

    .nav-item {
      display: block;
      padding: 8px 24px;
      color: var(--muted-foreground);
      text-decoration: none;
      font-size: 0.875rem;
      transition: all 0.15s;
      border-radius: calc(var(--border-radius) / 2);
      margin: 2px 8px;
    }

    .nav-item:hover {
      color: var(--foreground);
      background: var(--muted);
    }

    .nav-item.active {
      color: var(--foreground);
      background: var(--muted);
      font-weight: 500;
    }

    .main {
      flex: 1;
      margin-left: var(--sidebar-width);
      padding: var(--spacing-padding);
      max-width: var(--content-max-width);
    }

    .content h1 {
      font-size: 2.25rem;
      font-weight: 700;
      margin-bottom: 24px;
      line-height: 1.2;
      color: var(--foreground);
    }

    .content h2 {
      font-size: 1.5rem;
      font-weight: 600;
      margin-top: 48px;
      margin-bottom: var(--spacing-gap);
      color: var(--foreground);
    }

    .content h3 {
      font-size: 1.25rem;
      font-weight: 600;
      margin-top: 32px;
      margin-bottom: 12px;
      color: var(--foreground);
    }

    .content p {
      margin-bottom: var(--spacing-gap);
    }

    .content ul, .content ol {
      margin-bottom: var(--spacing-gap);
      padding-left: 24px;
    }

    .content li {
      margin-bottom: 8px;
    }

    .content code {
      background: var(--muted);
      padding: 2px 6px;
      border-radius: calc(var(--border-radius) / 2);
      font-size: 0.875em;
      font-family: var(--code-font-family);
    }

    .content pre {
      background: ${isDarkCode ? 'var(--primary)' : 'var(--muted)'};
      color: ${isDarkCode ? 'var(--primary-foreground)' : 'var(--foreground)'};
      padding: var(--spacing-gap);
      border-radius: var(--border-radius);
      overflow-x: auto;
      margin-bottom: var(--spacing-gap);
    }

    .content pre code {
      background: none;
      padding: 0;
      color: inherit;
      font-family: var(--code-font-family);
    }

    .content blockquote {
      border-left: 4px solid var(--accent);
      padding-left: var(--spacing-gap);
      margin: var(--spacing-gap) 0;
      color: var(--muted-foreground);
    }

    .content a {
      color: var(--accent);
      text-decoration: none;
    }

    .content a:hover {
      text-decoration: underline;
    }

    .content img {
      max-width: 100%;
      height: auto;
      border-radius: var(--border-radius);
    }

    .content table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: var(--spacing-gap);
    }

    .content th, .content td {
      border: 1px solid var(--border);
      padding: 12px;
      text-align: left;
    }

    .content th {
      background: var(--muted);
      font-weight: 600;
    }

    @media (max-width: 768px) {
      .sidebar {
        position: static;
        width: 100%;
        height: auto;
        border-right: none;
        border-bottom: 1px solid var(--border);
      }

      .main {
        margin-left: 0;
        padding: 24px;
      }

      .layout {
        flex-direction: column;
      }
    }

    ${t.customCSS || ''}
  `.trim()

  return css
}
