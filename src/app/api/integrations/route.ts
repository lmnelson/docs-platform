import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const teamSlug = searchParams.get("teamSlug")

    if (!teamSlug) {
      return NextResponse.json({ error: "Team slug is required" }, { status: 400 })
    }

    const team = await db.team.findFirst({
      where: {
        slug: teamSlug,
        members: { some: { userId: session.user.id } },
      },
      include: { integrations: true },
    })

    if (!team) {
      return NextResponse.json({ error: "Team not found" }, { status: 404 })
    }

    const integrations = [
      { type: "FIGMA", config: { connected: team.integrations.some((i) => i.type === "FIGMA") } },
      { type: "GITHUB", config: { connected: team.integrations.some((i) => i.type === "GITHUB") } },
    ]

    return NextResponse.json({ integrations })
  } catch (error) {
    console.error("Error getting integrations:", error)
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 })
  }
}
