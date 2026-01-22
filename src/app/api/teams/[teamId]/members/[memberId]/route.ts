import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { z } from "zod"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"

const updateMemberSchema = z.object({
  role: z.enum(["ADMIN", "EDITOR"]),
})

interface RouteParams {
  params: Promise<{ teamId: string; memberId: string }>
}

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { teamId, memberId } = await params

    // Check if user is admin
    const adminMembership = await db.teamMember.findFirst({
      where: {
        teamId,
        userId: session.user.id,
        role: "ADMIN",
      },
    })

    if (!adminMembership) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const body = await request.json()
    const { role } = updateMemberSchema.parse(body)

    // Check if target member exists
    const targetMember = await db.teamMember.findFirst({
      where: {
        id: memberId,
        teamId,
      },
    })

    if (!targetMember) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 })
    }

    // Prevent removing the last admin
    if (targetMember.role === "ADMIN" && role === "EDITOR") {
      const adminCount = await db.teamMember.count({
        where: {
          teamId,
          role: "ADMIN",
        },
      })

      if (adminCount <= 1) {
        return NextResponse.json(
          { error: "Cannot remove the last admin" },
          { status: 400 }
        )
      }
    }

    const member = await db.teamMember.update({
      where: { id: memberId },
      data: { role },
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
    })

    return NextResponse.json(member)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0].message },
        { status: 400 }
      )
    }

    console.error("Error updating member:", error)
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

    const { teamId, memberId } = await params

    // Check if user is admin
    const adminMembership = await db.teamMember.findFirst({
      where: {
        teamId,
        userId: session.user.id,
        role: "ADMIN",
      },
    })

    if (!adminMembership) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Check if target member exists
    const targetMember = await db.teamMember.findFirst({
      where: {
        id: memberId,
        teamId,
      },
    })

    if (!targetMember) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 })
    }

    // Prevent removing the last admin
    if (targetMember.role === "ADMIN") {
      const adminCount = await db.teamMember.count({
        where: {
          teamId,
          role: "ADMIN",
        },
      })

      if (adminCount <= 1) {
        return NextResponse.json(
          { error: "Cannot remove the last admin" },
          { status: 400 }
        )
      }
    }

    await db.teamMember.delete({
      where: { id: memberId },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error removing member:", error)
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    )
  }
}
