import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { z } from "zod"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { encrypt } from "@/lib/mcp/secrets"

const connectGitHubSchema = z.object({
  teamSlug: z.string(),
  accessToken: z.string().optional(),
})

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { teamSlug, accessToken } = connectGitHubSchema.parse(body)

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

    // If no access token provided, redirect to GitHub OAuth
    if (!accessToken) {
      const clientId = process.env.GITHUB_CLIENT_ID
      if (!clientId) {
        return NextResponse.json(
          { error: "GitHub OAuth not configured" },
          { status: 500 }
        )
      }

      const redirectUri = `${process.env.NEXTAUTH_URL}/api/integrations/github/callback`
      const state = Buffer.from(
        JSON.stringify({ teamSlug, userId: session.user.id })
      ).toString("base64")

      const authUrl = `https://github.com/login/oauth/authorize?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=repo&state=${state}`

      return NextResponse.json({ authUrl })
    }

    // Encrypt the token and store in database
    const encryptedToken = encrypt(accessToken)

    // Create or update the integration
    const integration = await db.integration.upsert({
      where: {
        teamId_type: {
          teamId: team.id,
          type: "GITHUB",
        },
      },
      update: {
        config: {
          encryptedToken,
          lastSync: null,
        },
      },
      create: {
        teamId: team.id,
        type: "GITHUB",
        config: {
          encryptedToken,
          lastSync: null,
        },
      },
    })

    return NextResponse.json({
      id: integration.id,
      type: integration.type,
      config: {
        connected: true,
      },
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0].message },
        { status: 400 }
      )
    }

    console.error("Error connecting GitHub:", error)
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    )
  }
}

export async function DELETE(request: Request) {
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

    // Delete the integration
    await db.integration.deleteMany({
      where: {
        teamId: team.id,
        type: "GITHUB",
      },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error disconnecting GitHub:", error)
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    )
  }
}
