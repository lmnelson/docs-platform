// Tool executor - handles running tools and returning results

import { db } from "@/lib/db"
import { decrypt, encrypt } from "@/lib/mcp/secrets"
import { refreshAccessToken, isTokenExpired } from "@/lib/oauth/figma"
import type { ThemeConfig } from "@/lib/theme/types"
import { shadcnComponents, sectionTemplates, getComponentsByCategory } from "@/lib/site-builder/components"

interface ToolResult {
  success: boolean
  result?: unknown
  error?: string
}

interface ExecutorContext {
  teamId: string
  userId: string
}

async function getFigmaAccessToken(teamId: string): Promise<string | null> {
  const integration = await db.integration.findUnique({
    where: {
      teamId_type: {
        teamId,
        type: "FIGMA",
      },
    },
  })

  if (!integration) return null

  const config = integration.config as {
    encryptedAccessToken?: string
    encryptedRefreshToken?: string
    expiresAt?: number
  }

  if (config.encryptedAccessToken && config.encryptedRefreshToken) {
    const accessToken = decrypt(config.encryptedAccessToken)
    const refreshToken = decrypt(config.encryptedRefreshToken)
    const expiresAt = config.expiresAt || 0

    if (isTokenExpired(expiresAt)) {
      try {
        const newTokens = await refreshAccessToken(refreshToken)
        await db.integration.update({
          where: { id: integration.id },
          data: {
            config: {
              encryptedAccessToken: encrypt(newTokens.accessToken),
              encryptedRefreshToken: encrypt(newTokens.refreshToken),
              expiresAt: newTokens.expiresAt,
            },
          },
        })
        return newTokens.accessToken
      } catch (error) {
        console.error("Failed to refresh Figma token:", error)
        return null
      }
    }

    return accessToken
  }

  return null
}

// Figma tool implementations
async function figmaListFiles(
  ctx: ExecutorContext,
  args: { project_id: string }
): Promise<ToolResult> {
  const token = await getFigmaAccessToken(ctx.teamId)
  if (!token) {
    return { success: false, error: "Figma not connected" }
  }

  try {
    const response = await fetch(
      `https://api.figma.com/v1/projects/${args.project_id}/files`,
      { headers: { Authorization: `Bearer ${token}` } }
    )

    if (!response.ok) {
      if (response.status === 404) {
        return { success: false, error: "Project not found. Ask the user for a Figma file URL instead." }
      }
      return { success: false, error: `Figma API error: ${response.status}` }
    }

    const data = await response.json()
    return {
      success: true,
      result: data.files?.map((f: { key: string; name: string; last_modified: string }) => ({
        key: f.key,
        name: f.name,
        lastModified: f.last_modified,
      })) || [],
    }
  } catch (error) {
    return { success: false, error: String(error) }
  }
}

function figmaExtractFileKey(args: { url: string }): ToolResult {
  const match = args.url.match(/figma\.com\/(design|file)\/([a-zA-Z0-9]+)/)
  if (match) {
    return {
      success: true,
      result: {
        fileKey: match[2],
        message: `Extracted file key: ${match[2]}. You can now use figma_get_file, figma_get_variables, or figma_get_styles with this key.`,
      },
    }
  }
  return {
    success: false,
    error: "Could not extract file key from URL. Expected format: figma.com/design/FILEKEY/... or figma.com/file/FILEKEY/...",
  }
}

async function figmaGetFile(
  ctx: ExecutorContext,
  args: { file_key: string }
): Promise<ToolResult> {
  const token = await getFigmaAccessToken(ctx.teamId)
  if (!token) {
    return { success: false, error: "Figma not connected" }
  }

  try {
    const response = await fetch(
      `https://api.figma.com/v1/files/${args.file_key}?depth=3`,
      { headers: { Authorization: `Bearer ${token}` } }
    )

    if (!response.ok) {
      return { success: false, error: `Figma API error: ${response.status}` }
    }

    const data = await response.json()

    // Extract components with their IDs
    const components: Array<{ id: string; name: string; type: string }> = []
    const traverseNodes = (node: { id: string; name: string; type: string; children?: unknown[] }) => {
      if (node.type === "COMPONENT" || node.type === "COMPONENT_SET" || node.type === "FRAME") {
        components.push({ id: node.id, name: node.name, type: node.type })
      }
      if (node.children) {
        (node.children as { id: string; name: string; type: string; children?: unknown[] }[]).forEach(traverseNodes)
      }
    }

    if (data.document) {
      traverseNodes(data.document)
    }

    return {
      success: true,
      result: {
        name: data.name,
        lastModified: data.lastModified,
        version: data.version,
        components: components.slice(0, 50), // Includes id, name, type
        styles: Object.keys(data.styles || {}).length,
        pages: data.document?.children?.map((p: { id: string; name: string }) => ({
          id: p.id,
          name: p.name
        })) || [],
      },
    }
  } catch (error) {
    return { success: false, error: String(error) }
  }
}

async function figmaGetVariables(
  ctx: ExecutorContext,
  args: { file_key: string }
): Promise<ToolResult> {
  const token = await getFigmaAccessToken(ctx.teamId)
  if (!token) {
    return { success: false, error: "Figma not connected" }
  }

  try {
    const response = await fetch(
      `https://api.figma.com/v1/files/${args.file_key}/variables/local`,
      { headers: { Authorization: `Bearer ${token}` } }
    )

    if (!response.ok) {
      if (response.status === 403) {
        return { success: false, error: "No access to variables in this file" }
      }
      return { success: false, error: `Figma API error: ${response.status}` }
    }

    const data = await response.json()
    const variables = data.meta?.variables || {}
    const collections = data.meta?.variableCollections || {}

    // Parse into useful format
    const parsed: Record<string, unknown[]> = {
      colors: [],
      numbers: [],
      strings: [],
    }

    for (const variable of Object.values(variables) as {
      name: string
      resolvedType: string
      valuesByMode: Record<string, unknown>
    }[]) {
      const modeId = Object.keys(variable.valuesByMode)[0]
      const value = modeId ? variable.valuesByMode[modeId] : null

      if (variable.resolvedType === "COLOR" && typeof value === "object" && value) {
        const c = value as { r: number; g: number; b: number; a?: number }
        const hex = `#${Math.round(c.r * 255).toString(16).padStart(2, "0")}${Math.round(c.g * 255).toString(16).padStart(2, "0")}${Math.round(c.b * 255).toString(16).padStart(2, "0")}`
        parsed.colors.push({ name: variable.name, value: hex })
      } else if (variable.resolvedType === "FLOAT") {
        parsed.numbers.push({ name: variable.name, value })
      } else if (variable.resolvedType === "STRING") {
        parsed.strings.push({ name: variable.name, value })
      }
    }

    return {
      success: true,
      result: {
        collections: Object.values(collections).map((c: unknown) => (c as { name: string }).name),
        ...parsed,
      },
    }
  } catch (error) {
    return { success: false, error: String(error) }
  }
}

async function figmaGetImages(
  ctx: ExecutorContext,
  args: { file_key: string; node_ids: string[]; scale?: number }
): Promise<ToolResult> {
  const token = await getFigmaAccessToken(ctx.teamId)
  if (!token) {
    return { success: false, error: "Figma not connected" }
  }

  if (!args.node_ids || args.node_ids.length === 0) {
    return { success: false, error: "No node IDs provided" }
  }

  try {
    const scale = args.scale || 2
    const nodeIds = args.node_ids.join(",")

    const response = await fetch(
      `https://api.figma.com/v1/images/${args.file_key}?ids=${encodeURIComponent(nodeIds)}&scale=${scale}&format=png`,
      { headers: { Authorization: `Bearer ${token}` } }
    )

    if (!response.ok) {
      return { success: false, error: `Figma API error: ${response.status}` }
    }

    const data = await response.json()

    if (data.err) {
      return { success: false, error: data.err }
    }

    // Return image URLs mapped to node IDs
    const images = Object.entries(data.images || {}).map(([nodeId, url]) => ({
      nodeId,
      url,
    }))

    return {
      success: true,
      result: {
        images,
        message: `Generated ${images.length} image(s). You can use these URLs in markdown like: ![Component Name](url)`,
      },
    }
  } catch (error) {
    return { success: false, error: String(error) }
  }
}

function figmaCreateEmbed(
  args: { url: string; node_id?: string; width?: string; height?: string }
): ToolResult {
  const embedApiKey = process.env.FIGMA_EMBED_API_KEY

  // Validate URL is a Figma URL
  if (!args.url.includes("figma.com")) {
    return { success: false, error: "Invalid Figma URL" }
  }

  // Build the embed URL
  let figmaUrl = args.url

  // If a specific node_id is provided, append it to the URL
  if (args.node_id) {
    const urlObj = new URL(figmaUrl)
    urlObj.searchParams.set("node-id", args.node_id)
    figmaUrl = urlObj.toString()
  }

  // Build embed iframe URL
  const embedParams = new URLSearchParams({
    embed_host: "docs-platform",
    url: figmaUrl,
  })

  if (embedApiKey) {
    embedParams.set("api_key", embedApiKey)
  }

  const embedUrl = `https://www.figma.com/embed?${embedParams.toString()}`

  const width = args.width || "100%"
  const height = args.height || "450"

  // Generate both HTML iframe and markdown-friendly version
  const iframe = `<iframe src="${embedUrl}" width="${width}" height="${height}" style="border: 1px solid rgba(0, 0, 0, 0.1);" allowfullscreen></iframe>`

  return {
    success: true,
    result: {
      embedUrl,
      iframe,
      markdown: `\n${iframe}\n`,
      message: `Created Figma embed. You can insert the iframe HTML into a documentation page using docs_write_page. The embed will be interactive - users can pan, zoom, and inspect the design.`,
    },
  }
}

async function figmaGetStyles(
  ctx: ExecutorContext,
  args: { file_key: string }
): Promise<ToolResult> {
  const token = await getFigmaAccessToken(ctx.teamId)
  if (!token) {
    return { success: false, error: "Figma not connected" }
  }

  try {
    const response = await fetch(
      `https://api.figma.com/v1/files/${args.file_key}/styles`,
      { headers: { Authorization: `Bearer ${token}` } }
    )

    if (!response.ok) {
      return { success: false, error: `Figma API error: ${response.status}` }
    }

    const data = await response.json()

    return {
      success: true,
      result: {
        styles: (data.meta?.styles || []).map((s: { name: string; style_type: string; description?: string }) => ({
          name: s.name,
          type: s.style_type,
          description: s.description,
        })),
      },
    }
  } catch (error) {
    return { success: false, error: String(error) }
  }
}

// Document tool implementations
async function docsListPages(ctx: ExecutorContext): Promise<ToolResult> {
  try {
    const team = await db.team.findUnique({
      where: { id: ctx.teamId },
      include: {
        pages: {
          orderBy: { order: "asc" },
          select: { id: true, title: true, slug: true, parentId: true },
        },
      },
    })

    return {
      success: true,
      result: team?.pages || [],
    }
  } catch (error) {
    return { success: false, error: String(error) }
  }
}

async function docsReadPage(
  ctx: ExecutorContext,
  args: { page_id: string }
): Promise<ToolResult> {
  try {
    const page = await db.page.findFirst({
      where: {
        id: args.page_id,
        team: { id: ctx.teamId },
      },
    })

    if (!page) {
      return { success: false, error: "Page not found" }
    }

    return {
      success: true,
      result: {
        id: page.id,
        title: page.title,
        content: page.content,
        slug: page.slug,
      },
    }
  } catch (error) {
    return { success: false, error: String(error) }
  }
}

async function docsWritePage(
  ctx: ExecutorContext,
  args: { page_id?: string; title: string; content: string }
): Promise<ToolResult> {
  try {
    if (args.page_id) {
      // Update existing page
      const page = await db.page.updateMany({
        where: {
          id: args.page_id,
          team: { id: ctx.teamId },
        },
        data: {
          title: args.title,
          content: args.content,
        },
      })

      if (page.count === 0) {
        return { success: false, error: "Page not found" }
      }

      return { success: true, result: { id: args.page_id, updated: true } }
    } else {
      // Create new page
      const slug = args.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "")

      const maxOrder = await db.page.aggregate({
        where: { teamId: ctx.teamId },
        _max: { order: true },
      })

      const page = await db.page.create({
        data: {
          title: args.title,
          content: args.content,
          slug,
          order: (maxOrder._max.order || 0) + 1,
          teamId: ctx.teamId,
        },
      })

      return { success: true, result: { id: page.id, created: true } }
    }
  } catch (error) {
    return { success: false, error: String(error) }
  }
}

async function docsDeletePage(
  ctx: ExecutorContext,
  args: { page_id: string }
): Promise<ToolResult> {
  try {
    const result = await db.page.deleteMany({
      where: {
        id: args.page_id,
        team: { id: ctx.teamId },
      },
    })

    if (result.count === 0) {
      return { success: false, error: "Page not found" }
    }

    return { success: true, result: { deleted: true } }
  } catch (error) {
    return { success: false, error: String(error) }
  }
}

// Design tool implementations
async function designGetTheme(ctx: ExecutorContext): Promise<ToolResult> {
  try {
    const team = await db.team.findUnique({
      where: { id: ctx.teamId },
      include: { site: true },
    })

    return {
      success: true,
      result: {
        theme: team?.site?.theme || null,
        draftTheme: team?.site?.draftTheme || null,
      },
    }
  } catch (error) {
    return { success: false, error: String(error) }
  }
}

async function designUpdateTheme(
  ctx: ExecutorContext,
  args: { theme: Partial<ThemeConfig> }
): Promise<ToolResult> {
  try {
    const team = await db.team.findUnique({
      where: { id: ctx.teamId },
      include: { site: true },
    })

    if (!team) {
      return { success: false, error: "Team not found" }
    }

    const currentTheme = (team.site?.theme as unknown as ThemeConfig) || {} as ThemeConfig
    const mergedTheme = {
      ...currentTheme,
      ...args.theme,
      colors: { ...currentTheme.colors, ...args.theme.colors },
      typography: { ...currentTheme.typography, ...args.theme.typography },
      layout: { ...currentTheme.layout, ...args.theme.layout },
      components: { ...currentTheme.components, ...args.theme.components },
    }

    if (team.site) {
      await db.site.update({
        where: { id: team.site.id },
        data: { draftTheme: mergedTheme as object },
      })
    } else {
      await db.site.create({
        data: {
          teamId: team.id,
          s3Bucket: team.subdomain,
          draftTheme: mergedTheme as object,
        },
      })
    }

    return { success: true, result: { theme: mergedTheme, isDraft: true } }
  } catch (error) {
    return { success: false, error: String(error) }
  }
}

// Site Builder tool implementations
function siteListComponents(args: { category?: string }): ToolResult {
  const category = args.category as "layout" | "display" | "input" | "feedback" | "navigation" | undefined

  const components = category
    ? getComponentsByCategory(category)
    : shadcnComponents

  return {
    success: true,
    result: {
      components: components.map(c => ({
        name: c.name,
        description: c.description,
        category: c.category,
        example: c.example,
      })),
      message: `Found ${components.length} components${category ? ` in category '${category}'` : ''}. Use these in your site_create_template code.`,
    },
  }
}

function siteListSections(): ToolResult {
  return {
    success: true,
    result: {
      sections: sectionTemplates.map(s => ({
        name: s.name,
        description: s.description,
        example: s.example,
      })),
      message: `Found ${sectionTemplates.length} section templates. You can use these as starting points or create custom sections.`,
    },
  }
}

async function siteCreateTemplate(
  ctx: ExecutorContext,
  args: {
    name: string
    type: "LAYOUT" | "SECTION" | "COMPONENT"
    description?: string
    code: string
    props?: Record<string, unknown>
  }
): Promise<ToolResult> {
  try {
    const slug = args.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")

    const template = await db.siteTemplate.create({
      data: {
        name: args.name,
        slug,
        description: args.description,
        type: args.type,
        code: args.code,
        props: (args.props || {}) as object,
        teamId: ctx.teamId,
      },
    })

    return {
      success: true,
      result: {
        id: template.id,
        name: template.name,
        slug: template.slug,
        type: template.type,
        message: `Created template '${template.name}'. Use site_activate_template to make it the active layout.`,
      },
    }
  } catch (error) {
    return { success: false, error: String(error) }
  }
}

async function siteListTemplates(
  ctx: ExecutorContext,
  args: { type?: "LAYOUT" | "SECTION" | "COMPONENT" }
): Promise<ToolResult> {
  try {
    const templates = await db.siteTemplate.findMany({
      where: {
        teamId: ctx.teamId,
        ...(args.type ? { type: args.type } : {}),
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        slug: true,
        type: true,
        description: true,
        isActive: true,
        createdAt: true,
      },
    })

    return {
      success: true,
      result: {
        templates,
        message: `Found ${templates.length} templates.`,
      },
    }
  } catch (error) {
    return { success: false, error: String(error) }
  }
}

async function siteGetTemplate(
  ctx: ExecutorContext,
  args: { template_id: string }
): Promise<ToolResult> {
  try {
    const template = await db.siteTemplate.findFirst({
      where: {
        id: args.template_id,
        teamId: ctx.teamId,
      },
    })

    if (!template) {
      return { success: false, error: "Template not found" }
    }

    return {
      success: true,
      result: {
        id: template.id,
        name: template.name,
        slug: template.slug,
        type: template.type,
        description: template.description,
        code: template.code,
        props: template.props,
        isActive: template.isActive,
      },
    }
  } catch (error) {
    return { success: false, error: String(error) }
  }
}

async function siteUpdateTemplate(
  ctx: ExecutorContext,
  args: {
    template_id: string
    code?: string
    description?: string
    props?: Record<string, unknown>
  }
): Promise<ToolResult> {
  try {
    const template = await db.siteTemplate.updateMany({
      where: {
        id: args.template_id,
        teamId: ctx.teamId,
      },
      data: {
        ...(args.code ? { code: args.code } : {}),
        ...(args.description ? { description: args.description } : {}),
        ...(args.props ? { props: args.props as object } : {}),
      },
    })

    if (template.count === 0) {
      return { success: false, error: "Template not found" }
    }

    return {
      success: true,
      result: { id: args.template_id, updated: true },
    }
  } catch (error) {
    return { success: false, error: String(error) }
  }
}

async function siteActivateTemplate(
  ctx: ExecutorContext,
  args: { template_id: string }
): Promise<ToolResult> {
  try {
    // First, get the template to check it's a LAYOUT
    const template = await db.siteTemplate.findFirst({
      where: {
        id: args.template_id,
        teamId: ctx.teamId,
      },
    })

    if (!template) {
      return { success: false, error: "Template not found" }
    }

    if (template.type !== "LAYOUT") {
      return { success: false, error: "Only LAYOUT templates can be activated. Sections and components are used within layouts." }
    }

    // Deactivate all other layouts
    await db.siteTemplate.updateMany({
      where: {
        teamId: ctx.teamId,
        type: "LAYOUT",
      },
      data: { isActive: false },
    })

    // Activate this one
    await db.siteTemplate.update({
      where: { id: args.template_id },
      data: { isActive: true },
    })

    return {
      success: true,
      result: {
        id: args.template_id,
        activated: true,
        message: `Template '${template.name}' is now the active layout. Publish the site to see changes.`,
      },
    }
  } catch (error) {
    return { success: false, error: String(error) }
  }
}

async function siteDeleteTemplate(
  ctx: ExecutorContext,
  args: { template_id: string }
): Promise<ToolResult> {
  try {
    const result = await db.siteTemplate.deleteMany({
      where: {
        id: args.template_id,
        teamId: ctx.teamId,
      },
    })

    if (result.count === 0) {
      return { success: false, error: "Template not found" }
    }

    return { success: true, result: { deleted: true } }
  } catch (error) {
    return { success: false, error: String(error) }
  }
}

// Main executor
export async function executeTool(
  toolName: string,
  args: Record<string, unknown>,
  ctx: ExecutorContext
): Promise<ToolResult> {
  switch (toolName) {
    // Figma tools
    case "figma_list_files":
      return figmaListFiles(ctx, args as { project_id: string })
    case "figma_extract_file_key":
      return figmaExtractFileKey(args as { url: string })
    case "figma_get_file":
      return figmaGetFile(ctx, args as { file_key: string })
    case "figma_get_variables":
      return figmaGetVariables(ctx, args as { file_key: string })
    case "figma_get_styles":
      return figmaGetStyles(ctx, args as { file_key: string })
    case "figma_get_images":
      return figmaGetImages(ctx, args as { file_key: string; node_ids: string[]; scale?: number })
    case "figma_create_embed":
      return figmaCreateEmbed(args as { url: string; node_id?: string; width?: string; height?: string })

    // Document tools
    case "docs_list_pages":
      return docsListPages(ctx)
    case "docs_read_page":
      return docsReadPage(ctx, args as { page_id: string })
    case "docs_write_page":
      return docsWritePage(ctx, args as { page_id?: string; title: string; content: string })
    case "docs_delete_page":
      return docsDeletePage(ctx, args as { page_id: string })

    // Design tools
    case "design_get_theme":
      return designGetTheme(ctx)
    case "design_update_theme":
      return designUpdateTheme(ctx, args as { theme: Partial<ThemeConfig> })

    // Site Builder tools
    case "site_list_components":
      return siteListComponents(args as { category?: string })
    case "site_list_sections":
      return siteListSections()
    case "site_create_template":
      return siteCreateTemplate(ctx, args as {
        name: string
        type: "LAYOUT" | "SECTION" | "COMPONENT"
        description?: string
        code: string
        props?: Record<string, unknown>
      })
    case "site_list_templates":
      return siteListTemplates(ctx, args as { type?: "LAYOUT" | "SECTION" | "COMPONENT" })
    case "site_get_template":
      return siteGetTemplate(ctx, args as { template_id: string })
    case "site_update_template":
      return siteUpdateTemplate(ctx, args as {
        template_id: string
        code?: string
        description?: string
        props?: Record<string, unknown>
      })
    case "site_activate_template":
      return siteActivateTemplate(ctx, args as { template_id: string })
    case "site_delete_template":
      return siteDeleteTemplate(ctx, args as { template_id: string })

    default:
      return { success: false, error: `Unknown tool: ${toolName}` }
  }
}
