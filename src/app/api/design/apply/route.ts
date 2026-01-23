import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { z } from "zod"
import { Prisma } from "@prisma/client"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"

const applySchema = z.object({
  teamSlug: z.string(),
  action: z.enum(["apply", "discard"]),
})

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { teamSlug, action } = applySchema.parse(body)

    // Verify user is admin of the team
    const team = await db.team.findFirst({
      where: {
        slug: teamSlug,
        members: {
          some: {
            userId: session.user.id,
            role: "ADMIN",
          },
        },
      },
      include: {
        site: true,
      },
    })

    if (!team) {
      return NextResponse.json({ error: "Team not found" }, { status: 404 })
    }

    if (!team.site) {
      return NextResponse.json({ error: "No site configuration found" }, { status: 400 })
    }

    if (action === "apply") {
      // Apply draft theme as active theme
      if (!team.site.draftTheme) {
        return NextResponse.json({ error: "No draft theme to apply" }, { status: 400 })
      }

      await db.site.update({
        where: { id: team.site.id },
        data: {
          theme: team.site.draftTheme,
          draftTheme: Prisma.DbNull,
        },
      })

      return NextResponse.json({
        success: true,
        message: "Theme applied successfully",
        theme: team.site.draftTheme,
      })
    } else {
      // Discard draft theme
      await db.site.update({
        where: { id: team.site.id },
        data: { draftTheme: Prisma.DbNull },
      })

      return NextResponse.json({
        success: true,
        message: "Draft discarded",
      })
    }
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0].message },
        { status: 400 }
      )
    }

    console.error("Error applying design:", error)
    return NextResponse.json(
      { error: "Failed to apply design" },
      { status: 500 }
    )
  }
}
