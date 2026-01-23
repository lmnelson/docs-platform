import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { getFigmaClient } from "@/lib/mcp/figma"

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
    })

    if (!team) {
      return NextResponse.json({ error: "Team not found" }, { status: 404 })
    }

    const client = await getFigmaClient(team.id)
    if (!client) {
      return NextResponse.json({ error: "Figma not connected" }, { status: 400 })
    }

    try {
      await client.connect()
      const tools = await client.listTools()
      await client.disconnect()
      
      return NextResponse.json({ tools })
    } catch (error) {
      console.error("Error listing Figma tools:", error)
      return NextResponse.json({ error: "Failed to list tools" }, { status: 500 })
    }
  } catch (error) {
    console.error("Error:", error)
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 })
  }
}
