import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { z } from "zod"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { decrypt, encrypt } from "@/lib/mcp/secrets"
import { refreshAccessToken, isTokenExpired } from "@/lib/oauth/figma"
import type { FigmaTokens } from "@/lib/ai/design-generator"

const requestSchema = z.object({
  teamSlug: z.string(),
  fileKey: z.string(),
})

interface FigmaOAuthConfig {
  encryptedAccessToken?: string
  encryptedRefreshToken?: string
  expiresAt?: number
}

interface FigmaVariable {
  name: string
  resolvedType: string
  valuesByMode: Record<string, unknown>
  description?: string
}

interface FigmaVariableCollection {
  name: string
  modes: Array<{ modeId: string; name: string }>
  variableIds: string[]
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

function rgbaToHex(r: number, g: number, b: number, a?: number): string {
  const toHex = (n: number) => {
    const hex = Math.round(n * 255).toString(16)
    return hex.length === 1 ? "0" + hex : hex
  }
  const hex = `#${toHex(r)}${toHex(g)}${toHex(b)}`
  if (a !== undefined && a < 1) {
    return `${hex}${toHex(a)}`
  }
  return hex
}

function parseVariableValue(value: unknown, type: string): string {
  if (type === "COLOR" && typeof value === "object" && value !== null) {
    const color = value as { r: number; g: number; b: number; a?: number }
    return rgbaToHex(color.r, color.g, color.b, color.a)
  }
  if (type === "FLOAT" && typeof value === "number") {
    return `${value}px`
  }
  if (type === "STRING" && typeof value === "string") {
    return value
  }
  return String(value)
}

function parseVariables(data: {
  variables: Record<string, FigmaVariable>
  variableCollections: Record<string, FigmaVariableCollection>
}): FigmaTokens {
  const tokens: FigmaTokens = {
    colors: {},
    typography: {},
    spacing: {},
  }

  const { variables, variableCollections } = data

  // Get the first mode from each collection for simplicity
  const collectionModes: Record<string, string> = {}
  for (const [collectionId, collection] of Object.entries(variableCollections)) {
    if (collection.modes.length > 0) {
      collectionModes[collectionId] = collection.modes[0].modeId
    }
  }

  for (const variable of Object.values(variables)) {
    const { name, resolvedType, valuesByMode, description } = variable

    // Get the first available mode value
    const modeId = Object.keys(valuesByMode)[0]
    if (!modeId) continue

    const rawValue = valuesByMode[modeId]

    // Skip alias values (references to other variables)
    if (typeof rawValue === "object" && rawValue !== null && "type" in rawValue) {
      continue
    }

    const value = parseVariableValue(rawValue, resolvedType)
    const tokenName = name.replace(/\//g, "-").toLowerCase()

    if (resolvedType === "COLOR") {
      tokens.colors![tokenName] = { value, description }
    } else if (resolvedType === "FLOAT") {
      // Categorize based on name
      const lowerName = name.toLowerCase()
      if (lowerName.includes("font") || lowerName.includes("text") || lowerName.includes("line")) {
        tokens.typography![tokenName] = { value, description }
      } else {
        tokens.spacing![tokenName] = { value, description }
      }
    } else if (resolvedType === "STRING") {
      const lowerName = name.toLowerCase()
      if (lowerName.includes("font")) {
        tokens.typography![tokenName] = { value, description }
      }
    }
  }

  // Clean up empty categories
  if (Object.keys(tokens.colors!).length === 0) delete tokens.colors
  if (Object.keys(tokens.typography!).length === 0) delete tokens.typography
  if (Object.keys(tokens.spacing!).length === 0) delete tokens.spacing

  return tokens
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { teamSlug, fileKey } = requestSchema.parse(body)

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

    // Fetch variables directly from Figma REST API
    const variablesResponse = await fetch(
      `https://api.figma.com/v1/files/${fileKey}/variables/local`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    )

    if (!variablesResponse.ok) {
      const errorText = await variablesResponse.text()
      console.error("Figma API error:", variablesResponse.status, errorText)

      if (variablesResponse.status === 403) {
        return NextResponse.json(
          { error: "No access to variables. Make sure the file has published variables." },
          { status: 403 }
        )
      }
      if (variablesResponse.status === 404) {
        return NextResponse.json(
          { error: "File not found or no variables in this file" },
          { status: 404 }
        )
      }
      return NextResponse.json(
        { error: "Failed to fetch variables from Figma" },
        { status: variablesResponse.status }
      )
    }

    const rawData = await variablesResponse.json()

    if (!rawData.meta?.variables || Object.keys(rawData.meta.variables).length === 0) {
      return NextResponse.json(
        { error: "No variables found in this file" },
        { status: 404 }
      )
    }

    const tokens = parseVariables({
      variables: rawData.meta.variables,
      variableCollections: rawData.meta.variableCollections || {},
    })

    return NextResponse.json({
      tokens,
      raw: rawData.meta,
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0].message }, { status: 400 })
    }

    console.error("Error fetching Figma tokens:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to fetch tokens" },
      { status: 500 }
    )
  }
}
