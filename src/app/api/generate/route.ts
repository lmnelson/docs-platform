import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { z } from "zod"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { generateDocumentation } from "@/lib/ai/generate-docs"

const generateSchema = z.object({
  teamSlug: z.string(),
  pageId: z.string().optional(),
  prompt: z.string().min(1, "Prompt is required"),
  context: z
    .object({
      figmaFileKey: z.string().optional(),
      githubRepo: z
        .object({
          owner: z.string(),
          repo: z.string(),
          path: z.string(),
        })
        .optional(),
    })
    .optional(),
})

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { teamSlug, prompt, context } = generateSchema.parse(body)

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

    const result = await generateDocumentation({
      teamId: team.id,
      prompt,
      context,
    })

    return NextResponse.json({
      content: result.content,
      sources: result.sources,
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0].message },
        { status: 400 }
      )
    }

    console.error("Error generating documentation:", error)
    return NextResponse.json(
      { error: "Failed to generate documentation" },
      { status: 500 }
    )
  }
}
