// Template renderer for custom site layouts
// Processes stored templates and renders them to HTML

import { marked } from "marked"
import { generateFullCSS } from "@/lib/theme/apply"
import type { ThemeConfig } from "@/lib/theme/types"

export interface RenderContext {
  // Site info
  teamName: string
  subdomain: string

  // Current page
  pageTitle: string
  pageContent: string // Markdown content
  pageSlug: string

  // Navigation
  pages: Array<{
    id: string
    title: string
    slug: string
    parentId: string | null
  }>

  // Theme
  theme: ThemeConfig | null

  // Base path for links
  basePath: string
}

interface PageNode {
  id: string
  title: string
  slug: string
  parentId: string | null
  children: PageNode[]
}

function buildPageTree(pages: RenderContext["pages"]): PageNode[] {
  const map = new Map<string, PageNode>()
  const roots: PageNode[] = []

  pages.forEach((page) => {
    map.set(page.id, { ...page, children: [] })
  })

  pages.forEach((page) => {
    const node = map.get(page.id)!
    if (page.parentId) {
      const parent = map.get(page.parentId)
      if (parent) {
        parent.children.push(node)
      }
    } else {
      roots.push(node)
    }
  })

  return roots
}

function generateNavHtml(pages: PageNode[], currentSlug: string, basePath: string): string {
  function renderNavItem(page: PageNode, depth = 0): string {
    const isActive = page.slug === currentSlug
    const paddingLeft = depth * 16

    let html = `
      <li>
        <a href="${basePath}${page.slug}"
           class="nav-item ${isActive ? "active" : ""}"
           style="padding-left: ${paddingLeft + 16}px">
          ${page.title}
        </a>`

    if (page.children && page.children.length > 0) {
      html += `<ul class="nav-children">`
      page.children.forEach((child) => {
        html += renderNavItem(child, depth + 1)
      })
      html += `</ul>`
    }

    html += `</li>`
    return html
  }

  let nav = `<nav class="sidebar-nav"><ul>`
  pages.forEach((page) => {
    nav += renderNavItem(page)
  })
  nav += `</ul></nav>`

  return nav
}

// Process template placeholders
function processTemplate(template: string, data: Record<string, string>): string {
  let result = template

  // Replace simple placeholders: {{variableName}}
  for (const [key, value] of Object.entries(data)) {
    const regex = new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, 'g')
    result = result.replace(regex, value)
  }

  return result
}

// Default layout template (fallback)
const DEFAULT_LAYOUT = `
<div class="layout">
  <aside class="sidebar">
    <div class="sidebar-header">
      <h1>{{teamName}}</h1>
    </div>
    {{navigation}}
  </aside>
  <main class="main">
    <article class="content">
      {{content}}
    </article>
  </main>
</div>
`

// Wrap content in HTML document
function wrapInHtmlDocument(
  body: string,
  title: string,
  teamName: string,
  theme: ThemeConfig | null,
  customStyles?: string
): string {
  const css = generateFullCSS(theme)

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} - ${teamName} Docs</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    ${css}
    ${customStyles || ''}
  </style>
</head>
<body class="antialiased">
  ${body}
</body>
</html>`
}

export async function renderPage(
  ctx: RenderContext,
  customTemplate?: { code: string; styles?: string | null } | null
): Promise<string> {
  // Convert markdown to HTML
  const htmlContent = await marked(ctx.pageContent || "")

  // Build navigation
  const pageTree = buildPageTree(ctx.pages)
  const navigation = generateNavHtml(pageTree, ctx.pageSlug, ctx.basePath)

  // Prepare template data
  const templateData: Record<string, string> = {
    teamName: ctx.teamName,
    pageTitle: ctx.pageTitle,
    content: htmlContent,
    navigation: navigation,
    // Aliases for flexibility
    nav: navigation,
    title: ctx.pageTitle,
    body: htmlContent,
  }

  // Use custom template or default
  const layoutTemplate = customTemplate?.code || DEFAULT_LAYOUT
  const bodyHtml = processTemplate(layoutTemplate, templateData)

  // Wrap in full HTML document
  return wrapInHtmlDocument(
    bodyHtml,
    ctx.pageTitle,
    ctx.teamName,
    ctx.theme,
    customTemplate?.styles || undefined
  )
}

// Render a landing/home page with sections
export async function renderLandingPage(
  ctx: Omit<RenderContext, 'pageContent' | 'pageSlug' | 'pageTitle'>,
  sections: Array<{ code: string; data?: Record<string, string> }>,
  customStyles?: string
): Promise<string> {
  // Process each section
  const renderedSections = sections.map(section => {
    return processTemplate(section.code, section.data || {})
  }).join('\n')

  return wrapInHtmlDocument(
    renderedSections,
    ctx.teamName,
    ctx.teamName,
    ctx.theme,
    customStyles
  )
}
