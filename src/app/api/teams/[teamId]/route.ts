import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { z } from "zod"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"

const updateTeamSchema = z.object({
  name: z.string().min(2).optional(),
  subdomain: z.string().min(2).regex(/^[a-z0-9-]+$/).optional(),
})

interface RouteParams {
  params: Promise<{ teamId: string }>
}

export async function GET(request: Request, { params }: RouteParams) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { teamId } = await params

    const team = await db.team.findFirst({
      where: {
        id: teamId,
        members: {
          some: { userId: session.user.id },
        },
      },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                image: true,
              },
            },
          },
        },
        site: true,
      },
    })

    if (!team) {
      return NextResponse.json({ error: "Team not found" }, { status: 404 })
    }

    return NextResponse.json(team)
  } catch (error) {
    console.error("Error fetching team:", error)
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    )
  }
}

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { teamId } = await params

    // Check if user is admin
    const membership = await db.teamMember.findFirst({
      where: {
        teamId,
        userId: session.user.id,
        role: "ADMIN",
      },
    })

    if (!membership) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const data = updateTeamSchema.parse(body)

    // Check subdomain uniqueness if being updated
    if (data.subdomain) {
      const existing = await db.team.findFirst({
        where: {
          subdomain: data.subdomain,
          NOT: { id: teamId },
        },
      })

      if (existing) {
        return NextResponse.json(
          { error: "Subdomain is already taken" },
          { status: 400 }
        )
      }
    }

    // Generate new slug if name is being updated
    const updateData: {
      name?: string
      slug?: string
      subdomain?: string
    } = { ...data }

    if (data.name) {
      let slug = data.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")

      const existing = await db.team.findFirst({
        where: {
          slug,
          NOT: { id: teamId },
        },
      })

      if (existing) {
        let counter = 1
        while (
          await db.team.findFirst({
            where: { slug: `${slug}-${counter}`, NOT: { id: teamId } },
          })
        ) {
          counter++
        }
        slug = `${slug}-${counter}`
      }

      updateData.slug = slug
    }

    const team = await db.team.update({
      where: { id: teamId },
      data: updateData,
    })

    return NextResponse.json(team)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0].message },
        { status: 400 }
      )
    }

    console.error("Error updating team:", error)
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    )
  }
}

export async function DELETE(request: Request, { params }: RouteParams) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { teamId } = await params

    // Check if user is admin
    const membership = await db.teamMember.findFirst({
      where: {
        teamId,
        userId: session.user.id,
        role: "ADMIN",
      },
    })

    if (!membership) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    await db.team.delete({
      where: { id: teamId },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting team:", error)
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    )
  }
}
