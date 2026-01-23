import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { z } from "zod"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { withMCPClient } from "@/lib/mcp/client"
import { decrypt, encrypt } from "@/lib/mcp/secrets"
import { refreshAccessToken, isTokenExpired } from "@/lib/oauth/figma"

const requestSchema = z.object({
  teamSlug: z.string(),
  fileKey: z.string(),
  nodeIds: z.array(z.string()).optional(),
})

interface FigmaOAuthConfig {
  encryptedAccessToken?: string
  encryptedRefreshToken?: string
  expiresAt?: number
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

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { teamSlug, fileKey, nodeIds } = requestSchema.parse(body)

    const team = await db.team.findFirst({
      where: {
        slug: teamSlug,
        members: { some: { userId: session.user.id } },
      },
    })

    if (!team) {
      return NextResponse.json({ error: "Team not found" }, { status: 404 })
    }

    const accessToken = await getFigmaAccessToken(team.id)
    if (!accessToken) {
      return NextResponse.json({ error: "Figma not connected" }, { status: 400 })
    }

    const results = await withMCPClient(
      {
        name: "figma-mcp-client",
        command: "npx",
        args: ["-y", "@anthropic/figma-mcp-server"],
        env: {
          FIGMA_ACCESS_TOKEN: accessToken,
        },
      },
      async (client) => {
        // Fetch variables and styles
        const variablesResult = await client.callTool("get_variable_defs", {
          file_key: fileKey,
          node_ids: nodeIds,
        })

        // Fetch metadata for component structure
        const metadataResult = await client.callTool("get_metadata", {
          file_key: fileKey,
          node_ids: nodeIds,
        })

        return {
          variables: variablesResult,
          metadata: metadataResult,
        }
      }
    )

    return NextResponse.json(results)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0].message }, { status: 400 })
    }

    console.error("Error fetching design system:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to fetch design system" },
      { status: 500 }
    )
  }
}
