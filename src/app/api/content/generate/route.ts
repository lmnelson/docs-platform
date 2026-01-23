import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { z } from "zod"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { getProvider, getAvailableProviders } from "@/lib/ai/providers"
import type { FigmaTokens } from "@/lib/ai/design-generator"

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
  context: z.string().optional(),
  figmaTokens: figmaTokensSchema,
})

const CONTENT_SYSTEM_PROMPT = `You are a technical writer creating documentation content. Generate clear, well-structured Markdown based on the user's request.

Guidelines:
- Use proper Markdown formatting (headings, lists, code blocks, etc.)
- Write in a clear, professional tone
- Include code examples where appropriate
- Use proper heading hierarchy (start with ## for sections, not #)
- Keep content focused and concise
- When Figma design tokens are provided, you can reference them to document the design system (colors, typography, spacing values)

Output only the Markdown content, no explanations or meta-commentary.`

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { teamSlug, prompt, provider: providerType, context, figmaTokens } = generateSchema.parse(body)

    // Verify provider is available
    const available = getAvailableProviders()
    if (!available.includes(providerType)) {
      return NextResponse.json(
        { error: `Provider ${providerType} is not configured` },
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
    })

    if (!team) {
      return NextResponse.json({ error: "Team not found" }, { status: 404 })
    }

    const provider = getProvider(providerType)

    let userPrompt = ''

    // Add Figma tokens context if available
    if (figmaTokens) {
      userPrompt += `Figma Design Tokens:\n${JSON.stringify(figmaTokens, null, 2)}\n\n`
    }

    if (context) {
      userPrompt += `Current document context:\n${context}\n\n`
    }

    userPrompt += `User request: ${prompt}`

    const result = await provider.generateText({
      prompt: userPrompt,
      systemPrompt: CONTENT_SYSTEM_PROMPT,
      maxTokens: 2048,
      temperature: 0.7,
    })

    return NextResponse.json({
      content: result.content,
      usage: result.usage,
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0].message },
        { status: 400 }
      )
    }

    console.error("Error generating content:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to generate content" },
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

    const availableProviders = getAvailableProviders()

    return NextResponse.json({
      availableProviders,
    })
  } catch (error) {
    console.error("Error getting providers:", error)
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    )
  }
}
