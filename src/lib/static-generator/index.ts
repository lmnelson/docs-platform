import { marked } from "marked"
import { db } from "@/lib/db"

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

function generateNav(pages: PageData[], currentSlug: string): string {
  function renderNavItem(page: PageData, depth = 0): string {
    const isActive = page.slug === currentSlug
    const paddingLeft = depth * 16

    let html = `
      <li>
        <a href="/${page.slug}.html"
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
  teamName: string
): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} - ${teamName} Docs</title>
  <style>
    :root {
      --primary: #0f172a;
      --primary-foreground: #f8fafc;
      --muted: #f1f5f9;
      --muted-foreground: #64748b;
      --border: #e2e8f0;
      --sidebar-width: 280px;
    }

    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      line-height: 1.6;
      color: var(--primary);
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
      background: #fff;
    }

    .sidebar-header {
      padding: 0 24px 24px;
      border-bottom: 1px solid var(--border);
      margin-bottom: 16px;
    }

    .sidebar-header h1 {
      font-size: 1.25rem;
      font-weight: 600;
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
    }

    .nav-item:hover {
      color: var(--primary);
      background: var(--muted);
    }

    .nav-item.active {
      color: var(--primary);
      background: var(--muted);
      font-weight: 500;
    }

    .main {
      flex: 1;
      margin-left: var(--sidebar-width);
      padding: 48px;
      max-width: 900px;
    }

    .content h1 {
      font-size: 2.25rem;
      font-weight: 700;
      margin-bottom: 24px;
      line-height: 1.2;
    }

    .content h2 {
      font-size: 1.5rem;
      font-weight: 600;
      margin-top: 48px;
      margin-bottom: 16px;
    }

    .content h3 {
      font-size: 1.25rem;
      font-weight: 600;
      margin-top: 32px;
      margin-bottom: 12px;
    }

    .content p {
      margin-bottom: 16px;
    }

    .content ul, .content ol {
      margin-bottom: 16px;
      padding-left: 24px;
    }

    .content li {
      margin-bottom: 8px;
    }

    .content code {
      background: var(--muted);
      padding: 2px 6px;
      border-radius: 4px;
      font-size: 0.875em;
    }

    .content pre {
      background: var(--primary);
      color: var(--primary-foreground);
      padding: 16px;
      border-radius: 8px;
      overflow-x: auto;
      margin-bottom: 16px;
    }

    .content pre code {
      background: none;
      padding: 0;
      color: inherit;
    }

    .content blockquote {
      border-left: 4px solid var(--border);
      padding-left: 16px;
      margin: 16px 0;
      color: var(--muted-foreground);
    }

    .content a {
      color: #2563eb;
      text-decoration: none;
    }

    .content a:hover {
      text-decoration: underline;
    }

    .content img {
      max-width: 100%;
      height: auto;
      border-radius: 8px;
    }

    .content table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 16px;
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
        where: { published: true },
        orderBy: [{ order: "asc" }, { title: "asc" }],
      },
    },
  })

  if (!team) {
    throw new Error("Team not found")
  }

  const files = new Map<string, string>()
  const pageTree = buildPageTree(team.pages)

  // Generate HTML for each page
  for (const page of team.pages) {
    const htmlContent = await marked(page.content || "")
    const nav = generateNav(pageTree, page.slug)
    const html = generateHtmlTemplate(
      htmlContent,
      page.title,
      nav,
      team.name
    )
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
  <meta http-equiv="refresh" content="0; url=/${firstPage.slug}.html">
</head>
<body>
  <p>Redirecting to <a href="/${firstPage.slug}.html">${firstPage.title}</a>...</p>
</body>
</html>`
    )
  } else {
    const nav = generateNav([], "")
    files.set(
      "index.html",
      generateHtmlTemplate(
        "<h1>Welcome</h1><p>No documentation pages published yet.</p>",
        "Welcome",
        nav,
        team.name
      )
    )
  }

  return {
    files,
    config: {
      teamName: team.name,
      subdomain: team.subdomain,
      pages: team.pages,
    },
  }
}
