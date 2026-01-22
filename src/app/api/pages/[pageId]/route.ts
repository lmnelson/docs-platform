import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { z } from "zod"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"

const updatePageSchema = z.object({
  title: z.string().min(1).optional(),
  content: z.string().optional(),
  published: z.boolean().optional(),
})

interface RouteParams {
  params: Promise<{ pageId: string }>
}

export async function GET(request: Request, { params }: RouteParams) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { pageId } = await params

    const page = await db.page.findFirst({
      where: {
        id: pageId,
        team: {
          members: {
            some: { userId: session.user.id },
          },
        },
      },
    })

    if (!page) {
      return NextResponse.json({ error: "Page not found" }, { status: 404 })
    }

    return NextResponse.json(page)
  } catch (error) {
    console.error("Error fetching page:", error)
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

    const { pageId } = await params

    // Verify access
    const existingPage = await db.page.findFirst({
      where: {
        id: pageId,
        team: {
          members: {
            some: { userId: session.user.id },
          },
        },
      },
    })

    if (!existingPage) {
      return NextResponse.json({ error: "Page not found" }, { status: 404 })
    }

    const body = await request.json()
    const data = updatePageSchema.parse(body)

    // Generate new slug if title changes
    const updateData: {
      title?: string
      slug?: string
      content?: string
      published?: boolean
    } = { ...data }

    if (data.title && data.title !== existingPage.title) {
      let slug = data.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")

      const existing = await db.page.findFirst({
        where: {
          teamId: existingPage.teamId,
          slug,
          NOT: { id: pageId },
        },
      })

      if (existing) {
        let counter = 1
        while (
          await db.page.findFirst({
            where: {
              teamId: existingPage.teamId,
              slug: `${slug}-${counter}`,
              NOT: { id: pageId },
            },
          })
        ) {
          counter++
        }
        slug = `${slug}-${counter}`
      }

      updateData.slug = slug
    }

    const page = await db.page.update({
      where: { id: pageId },
      data: updateData,
    })

    return NextResponse.json(page)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0].message },
        { status: 400 }
      )
    }

    console.error("Error updating page:", error)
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

    const { pageId } = await params

    // Verify access
    const page = await db.page.findFirst({
      where: {
        id: pageId,
        team: {
          members: {
            some: { userId: session.user.id },
          },
        },
      },
    })

    if (!page) {
      return NextResponse.json({ error: "Page not found" }, { status: 404 })
    }

    // Delete the page and all children (cascade)
    await db.page.delete({
      where: { id: pageId },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting page:", error)
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    )
  }
}
