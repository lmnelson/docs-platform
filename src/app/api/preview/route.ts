import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { marked } from "marked"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { generateFullCSS } from "@/lib/theme/apply"
import type { ThemeConfig } from "@/lib/theme/types"

interface PageData {
  id: string
  title: string
  slug: string
  content: string
  parentId: string | null
  children?: PageData[]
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
        <a href="${basePath}&slug=${page.slug}"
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

function generatePreviewHtml(
  content: string,
  title: string,
  nav: string,
  teamName: string,
  theme: Partial<ThemeConfig> | null
): string {
  const css = generateFullCSS(theme)

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} - ${teamName} Docs (Preview)</title>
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

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return new NextResponse("Unauthorized", { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const teamSlug = searchParams.get("teamSlug")
    const pageSlug = searchParams.get("slug")

    if (!teamSlug) {
      return new NextResponse("Team slug is required", { status: 400 })
    }

    // Verify user is a member of the team
    const team = await db.team.findFirst({
      where: {
        slug: teamSlug,
        members: {
          some: { userId: session.user.id },
        },
      },
      include: {
        pages: {
          orderBy: [{ order: "asc" }, { title: "asc" }],
        },
        site: true,
      },
    })

    if (!team) {
      return new NextResponse("Team not found", { status: 404 })
    }

    if (team.pages.length === 0) {
      return new NextResponse(
        generatePreviewHtml(
          "<h1>No Pages</h1><p>Create some documentation pages in the Write tab to preview them here.</p>",
          "No Pages",
          "",
          team.name,
          (team.site?.draftTheme || team.site?.theme) as ThemeConfig | null
        ),
        {
          headers: { "Content-Type": "text/html" },
        }
      )
    }

    // Use draft theme if available, otherwise fall back to active theme
    const theme = (team.site?.draftTheme || team.site?.theme) as ThemeConfig | null

    const pageTree = buildPageTree(team.pages)
    const basePath = `/api/preview?teamSlug=${teamSlug}`

    // Find the requested page or use first page
    const targetSlug = pageSlug || pageTree[0]?.slug
    const page = team.pages.find((p) => p.slug === targetSlug) || team.pages[0]

    if (!page) {
      return new NextResponse("Page not found", { status: 404 })
    }

    const htmlContent = await marked(page.content || "")
    const nav = generateNav(pageTree, page.slug, basePath)
    const html = generatePreviewHtml(htmlContent, page.title, nav, team.name, theme)

    return new NextResponse(html, {
      headers: { "Content-Type": "text/html" },
    })
  } catch (error) {
    console.error("Error generating preview:", error)
    return new NextResponse("Failed to generate preview", { status: 500 })
  }
}
