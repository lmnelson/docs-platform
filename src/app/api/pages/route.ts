import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { z } from "zod"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"

const createPageSchema = z.object({
  title: z.string().min(1, "Title is required"),
  teamSlug: z.string(),
  parentId: z.string().nullable().optional(),
})

function generateSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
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
    })

    if (!team) {
      return NextResponse.json({ error: "Team not found" }, { status: 404 })
    }

    const pages = await db.page.findMany({
      where: { teamId: team.id },
      orderBy: [{ order: "asc" }, { title: "asc" }],
    })

    return NextResponse.json(pages)
  } catch (error) {
    console.error("Error fetching pages:", error)
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    )
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { title, teamSlug, parentId } = createPageSchema.parse(body)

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

    // Generate unique slug
    let slug = generateSlug(title)
    let existingPage = await db.page.findUnique({
      where: { teamId_slug: { teamId: team.id, slug } },
    })
    let counter = 1
    while (existingPage) {
      slug = `${generateSlug(title)}-${counter}`
      counter++
      existingPage = await db.page.findUnique({
        where: { teamId_slug: { teamId: team.id, slug } },
      })
    }

    // Get the highest order for sibling pages
    const maxOrderPage = await db.page.findFirst({
      where: {
        teamId: team.id,
        parentId: parentId || null,
      },
      orderBy: { order: "desc" },
    })

    const order = (maxOrderPage?.order ?? -1) + 1

    const page = await db.page.create({
      data: {
        title,
        slug,
        content: "",
        order,
        teamId: team.id,
        parentId: parentId || null,
      },
    })

    return NextResponse.json(page, { status: 201 })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0].message },
        { status: 400 }
      )
    }

    console.error("Error creating page:", error)
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    )
  }
}
