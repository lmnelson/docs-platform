import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { z } from "zod"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"

const reorderSchema = z.object({
  teamSlug: z.string(),
  pages: z.array(
    z.object({
      id: z.string(),
      order: z.number(),
      parentId: z.string().nullable(),
    })
  ),
})

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { teamSlug, pages } = reorderSchema.parse(body)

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

    // Update all pages in a transaction
    await db.$transaction(
      pages.map((page) =>
        db.page.update({
          where: { id: page.id },
          data: {
            order: page.order,
            parentId: page.parentId,
          },
        })
      )
    )

    return NextResponse.json({ success: true })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0].message },
        { status: 400 }
      )
    }

    console.error("Error reordering pages:", error)
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    )
  }
}
