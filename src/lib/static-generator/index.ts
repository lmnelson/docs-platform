import { marked } from "marked"
import { db } from "@/lib/db"
import { generateFullCSS } from "@/lib/theme/apply"
import type { ThemeConfig } from "@/lib/theme/types"
import { renderPage, type RenderContext } from "@/lib/site-builder/renderer"

export interface PageData {
  id: string
  title: string
  slug: string
  content: string
  parentId: string | null
  children?: PageData[]
}

export interface SiteConfig {
  teamName: string
  subdomain: string
  pages: PageData[]
  theme?: ThemeConfig | null
}

export interface GeneratedSite {
  files: Map<string, string>
  config: SiteConfig
}

function buildPageTree(pages: PageData[]): PageData[] {
  const map = new Map<string, PageData>()
  const roots: PageData[] = []

  pages.forEach((page) => {
    map.set(page.id, { ...page, children: [] })
  })

  pages.forEach((page) => {
    const node = map.get(page.id)!
    if (page.parentId) {
      const parent = map.get(page.parentId)
      if (parent) {
        parent.children = parent.children || []
        parent.children.push(node)
      }
    } else {
      roots.push(node)
    }
  })

  return roots
}

function generateNav(pages: PageData[], currentSlug: string, basePath: string): string {
  function renderNavItem(page: PageData, depth = 0): string {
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

function generateHtmlTemplate(
  content: string,
  title: string,
  nav: string,
  teamName: string,
  theme?: Partial<ThemeConfig> | null
): string {
  const css = generateFullCSS(theme || null)

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} - ${teamName} Docs</title>
  <style>
    ${css}
  </style>
</head>
<body>
  <div class="layout">
    <aside class="sidebar">
      <div class="sidebar-header">
        <h1>${teamName}</h1>
      </div>
      ${nav}
    </aside>
    <main class="main">
      <article class="content">
        ${content}
      </article>
    </main>
  </div>
</body>
</html>`
}

export async function generateStaticSite(teamId: string): Promise<GeneratedSite> {
  const team = await db.team.findUnique({
    where: { id: teamId },
    include: {
      pages: {
        orderBy: [{ order: "asc" }, { title: "asc" }],
      },
      site: true,
      templates: {
        where: { isActive: true, type: "LAYOUT" },
        take: 1,
      },
    },
  })

  if (!team) {
    throw new Error("Team not found")
  }

  // Get theme from site configuration (prefer active theme, fall back to draft)
  const theme = (team.site?.theme || team.site?.draftTheme) as ThemeConfig | null

  // Get active custom template if any
  const activeTemplate = team.templates[0] || null

  const files = new Map<string, string>()
  const pageTree = buildPageTree(team.pages)
  // Use path-based routing
  const basePath = `/docs/${team.subdomain}/`

  // Generate HTML for each page
  for (const page of team.pages) {
    let html: string

    if (activeTemplate) {
      // Use custom template renderer
      const ctx: RenderContext = {
        teamName: team.name,
        subdomain: team.subdomain,
        pageTitle: page.title,
        pageContent: page.content || "",
        pageSlug: page.slug,
        pages: team.pages,
        theme,
        basePath,
      }
      html = await renderPage(ctx, {
        code: activeTemplate.code,
        styles: activeTemplate.styles,
      })
    } else {
      // Use default template
      const htmlContent = await marked(page.content || "")
      const nav = generateNav(pageTree, page.slug, basePath)
      html = generateHtmlTemplate(
        htmlContent,
        page.title,
        nav,
        team.name,
        theme
      )
    }

    files.set(`${page.slug}.html`, html)
  }

  // Generate index.html (redirect to first page or empty landing)
  if (team.pages.length > 0) {
    const firstPage = pageTree[0]
    files.set(
      "index.html",
      `<!DOCTYPE html>
<html>
<head>
  <meta http-equiv="refresh" content="0; url=${basePath}${firstPage.slug}">
</head>
<body>
  <p>Redirecting to <a href="${basePath}${firstPage.slug}">${firstPage.title}</a>...</p>
</body>
</html>`
    )
  } else {
    if (activeTemplate) {
      const ctx: RenderContext = {
        teamName: team.name,
        subdomain: team.subdomain,
        pageTitle: "Welcome",
        pageContent: "# Welcome\n\nNo documentation pages published yet.",
        pageSlug: "",
        pages: [],
        theme,
        basePath,
      }
      const html = await renderPage(ctx, {
        code: activeTemplate.code,
        styles: activeTemplate.styles,
      })
      files.set("index.html", html)
    } else {
      const nav = generateNav([], "", basePath)
      files.set(
        "index.html",
        generateHtmlTemplate(
          "<h1>Welcome</h1><p>No documentation pages published yet.</p>",
          "Welcome",
          nav,
          team.name,
          theme
        )
      )
    }
  }

  return {
    files,
    config: {
      teamName: team.name,
      subdomain: team.subdomain,
      pages: team.pages,
      theme,
    },
  }
}
