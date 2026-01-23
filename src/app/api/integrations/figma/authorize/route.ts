import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { getFigmaAuthUrl } from "@/lib/oauth/figma"
import { encrypt } from "@/lib/mcp/secrets"

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.redirect(new URL("/login", request.url))
    }

    const { searchParams } = new URL(request.url)
    const teamSlug = searchParams.get("teamSlug")

    if (!teamSlug) {
      return NextResponse.json(
        { error: "Team slug is required" },
        { status: 400 }
      )
    }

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
    })

    if (!team) {
      return NextResponse.json({ error: "Team not found" }, { status: 404 })
    }

    // Create state with team info (encrypted for security)
    const stateData = JSON.stringify({
      teamId: team.id,
      teamSlug: team.slug,
      userId: session.user.id,
      timestamp: Date.now(),
    })
    const state = encrypt(stateData)

    // Build callback URL
    const baseUrl = process.env.NEXTAUTH_URL || new URL(request.url).origin
    const redirectUri = baseUrl + "/api/integrations/figma/callback"

    const authUrl = getFigmaAuthUrl(state, redirectUri)

    return NextResponse.redirect(authUrl)
  } catch (error) {
    console.error("Error initiating Figma OAuth:", error)
    return NextResponse.json(
      { error: "Failed to initiate OAuth" },
      { status: 500 }
    )
  }
}
