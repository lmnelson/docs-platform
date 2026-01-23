import { db } from "@/lib/db"
import { decrypt, encrypt } from "./secrets"
import { MCPClient, withMCPClient } from "./client"
import { refreshAccessToken, isTokenExpired } from "@/lib/oauth/figma"

export interface FigmaFile {
  key: string
  name: string
  lastModified: string
  thumbnailUrl?: string
}

export interface FigmaNode {
  id: string
  name: string
  type: string
  children?: FigmaNode[]
}

export interface FigmaDesignSpecs {
  name: string
  description?: string
  components: Array<{
    name: string
    type: string
    properties: Record<string, unknown>
  }>
  styles: Array<{
    name: string
    type: string
    value: string
  }>
}

interface FigmaOAuthConfig {
  encryptedAccessToken?: string
  encryptedRefreshToken?: string
  expiresAt?: number
  // Legacy field for backwards compatibility
  encryptedToken?: string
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

  const config = integration.config as FigmaOAuthConfig

  // Check for OAuth tokens first
  if (config.encryptedAccessToken && config.encryptedRefreshToken) {
    const accessToken = decrypt(config.encryptedAccessToken)
    const refreshToken = decrypt(config.encryptedRefreshToken)
    const expiresAt = config.expiresAt || 0

    // If token is expired, refresh it
    if (isTokenExpired(expiresAt)) {
      try {
        const newTokens = await refreshAccessToken(refreshToken)

        // Update the database with new tokens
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

  // Fallback to legacy personal access token
  if (config.encryptedToken) {
    return decrypt(config.encryptedToken)
  }

  return null
}

export async function getFigmaClient(teamId: string): Promise<MCPClient | null> {
  const accessToken = await getFigmaAccessToken(teamId)
  if (!accessToken) return null

  return new MCPClient({
    name: "figma-mcp-client",
    command: "npx",
    args: ["-y", "@anthropic/figma-mcp-server"],
    env: {
      FIGMA_ACCESS_TOKEN: accessToken,
    },
  })
}

export async function fetchFigmaFile(
  teamId: string,
  fileKey: string
): Promise<FigmaDesignSpecs | null> {
  const accessToken = await getFigmaAccessToken(teamId)
  if (!accessToken) return null

  try {
    return await withMCPClient(
      {
        name: "figma-mcp-client",
        command: "npx",
        args: ["-y", "@anthropic/figma-mcp-server"],
        env: {
          FIGMA_ACCESS_TOKEN: accessToken,
        },
      },
      async (mcpClient) => {
        const result = await mcpClient.callTool("get_file", {
          file_key: fileKey,
        })

        // Parse the result and extract design specs
        const data = result as {
          content?: Array<{ text?: string }>
        }

        if (data.content?.[0]?.text) {
          const fileData = JSON.parse(data.content[0].text)
          return extractDesignSpecs(fileData)
        }

        return null
      }
    )
  } catch (error) {
    console.error("Error fetching Figma file:", error)
    return null
  }
}

function extractDesignSpecs(fileData: Record<string, unknown>): FigmaDesignSpecs {
  const document = fileData.document as FigmaNode
  const styles = fileData.styles as Record<string, unknown> || {}

  const components: FigmaDesignSpecs["components"] = []
  const extractedStyles: FigmaDesignSpecs["styles"] = []

  // Extract components from the document
  function traverseNodes(node: FigmaNode) {
    if (node.type === "COMPONENT" || node.type === "COMPONENT_SET") {
      components.push({
        name: node.name,
        type: node.type,
        properties: {},
      })
    }

    if (node.children) {
      node.children.forEach(traverseNodes)
    }
  }

  if (document) {
    traverseNodes(document)
  }

  // Extract styles
  Object.entries(styles).forEach(([, style]) => {
    const s = style as { name: string; styleType: string }
    extractedStyles.push({
      name: s.name,
      type: s.styleType,
      value: "",
    })
  })

  return {
    name: (fileData.name as string) || "Untitled",
    components,
    styles: extractedStyles,
  }
}

export async function listFigmaFiles(
  teamId: string,
  projectId?: string
): Promise<FigmaFile[]> {
  const accessToken = await getFigmaAccessToken(teamId)
  if (!accessToken) return []

  try {
    return await withMCPClient(
      {
        name: "figma-mcp-client",
        command: "npx",
        args: ["-y", "@anthropic/figma-mcp-server"],
        env: {
          FIGMA_ACCESS_TOKEN: accessToken,
        },
      },
      async (mcpClient) => {
        const result = await mcpClient.callTool("list_files", {
          project_id: projectId,
        })

        const data = result as {
          content?: Array<{ text?: string }>
        }

        if (data.content?.[0]?.text) {
          const filesData = JSON.parse(data.content[0].text)
          return (filesData.files || []).map(
            (f: { key: string; name: string; last_modified: string; thumbnail_url?: string }) => ({
              key: f.key,
              name: f.name,
              lastModified: f.last_modified,
              thumbnailUrl: f.thumbnail_url,
            })
          )
        }

        return []
      }
    )
  } catch (error) {
    console.error("Error listing Figma files:", error)
    return []
  }
}
