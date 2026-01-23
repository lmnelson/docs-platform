import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { z } from "zod"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { generateDesign, type FigmaTokens } from "@/lib/ai/design-generator"
import { getAvailableProviders } from "@/lib/ai/providers"
import type { ThemeConfig } from "@/lib/theme/types"

const tokenValueSchema = z.object({
  value: z.string(),
  description: z.string().optional(),
})

const figmaTokensSchema = z.object({
  colors: z.record(z.string(), tokenValueSchema).optional(),
  typography: z.record(z.string(), tokenValueSchema).optional(),
  spacing: z.record(z.string(), tokenValueSchema).optional(),
  raw: z.unknown().optional(),
}).optional().nullable()

const generateSchema = z.object({
  teamSlug: z.string(),
  prompt: z.string().min(1, "Prompt is required"),
  provider: z.enum(["anthropic", "gemini"]),
  applyAsDraft: z.boolean().optional().default(true),
  figmaTokens: figmaTokensSchema,
})

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { teamSlug, prompt, provider, applyAsDraft, figmaTokens } = generateSchema.parse(body)

    // Verify provider is available
    const available = getAvailableProviders()
    if (!available.includes(provider)) {
      return NextResponse.json(
        { error: `Provider ${provider} is not configured` },
        { status: 400 }
      )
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
        site: true,
      },
    })

    if (!team) {
      return NextResponse.json({ error: "Team not found" }, { status: 404 })
    }

    // Get current theme if exists
    const currentTheme = team.site?.theme as Partial<ThemeConfig> | null

    // Generate new design
    const { theme, explanation } = await generateDesign({
      prompt,
      provider,
      currentTheme,
      figmaTokens: figmaTokens as FigmaTokens | null | undefined,
    })

    // Store as draft theme if requested
    if (applyAsDraft && team.site) {
      await db.site.update({
        where: { id: team.site.id },
        data: { draftTheme: theme as object },
      })
    } else if (applyAsDraft && !team.site) {
      await db.site.create({
        data: {
          teamId: team.id,
          s3Bucket: team.subdomain,
          draftTheme: theme as object,
        },
      })
    }

    return NextResponse.json({
      theme,
      explanation,
      isDraft: applyAsDraft,
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0].message },
        { status: 400 }
      )
    }

    console.error("Error generating design:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to generate design" },
      { status: 500 }
    )
  }
}

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const teamSlug = searchParams.get("teamSlug")

    if (!teamSlug) {
      return NextResponse.json(
        { error: "Team slug is required" },
        { status: 400 }
      )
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
        site: true,
      },
    })

    if (!team) {
      return NextResponse.json({ error: "Team not found" }, { status: 404 })
    }

    const availableProviders = getAvailableProviders()

    return NextResponse.json({
      theme: team.site?.theme || null,
      draftTheme: team.site?.draftTheme || null,
      availableProviders,
    })
  } catch (error) {
    console.error("Error getting design config:", error)
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    )
  }
}
