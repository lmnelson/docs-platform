import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { z } from "zod"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"

const createTeamSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
})

function generateSlug(name: string): string {
  return name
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
    const slug = searchParams.get("slug")

    if (slug) {
      const team = await db.team.findFirst({
        where: {
          slug,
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
        },
      })

      if (!team) {
        return NextResponse.json({ error: "Team not found" }, { status: 404 })
      }

      return NextResponse.json(team)
    }

    const teams = await db.team.findMany({
      where: {
        members: {
          some: { userId: session.user.id },
        },
      },
      include: {
        _count: {
          select: {
            pages: true,
            members: true,
          },
        },
      },
      orderBy: { name: "asc" },
    })

    return NextResponse.json(teams)
  } catch (error) {
    console.error("Error fetching teams:", error)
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
    const { name } = createTeamSchema.parse(body)

    let slug = generateSlug(name)
    let subdomain = slug

    // Ensure slug is unique
    let existingTeam = await db.team.findUnique({ where: { slug } })
    let counter = 1
    while (existingTeam) {
      slug = `${generateSlug(name)}-${counter}`
      counter++
      existingTeam = await db.team.findUnique({ where: { slug } })
    }

    // Ensure subdomain is unique
    existingTeam = await db.team.findUnique({ where: { subdomain } })
    counter = 1
    while (existingTeam) {
      subdomain = `${generateSlug(name)}-${counter}`
      counter++
      existingTeam = await db.team.findUnique({ where: { subdomain } })
    }

    const team = await db.team.create({
      data: {
        name,
        slug,
        subdomain,
        members: {
          create: {
            userId: session.user.id,
            role: "ADMIN",
          },
        },
      },
    })

    return NextResponse.json(team, { status: 201 })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0].message },
        { status: 400 }
      )
    }

    console.error("Error creating team:", error)
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    )
  }
}
