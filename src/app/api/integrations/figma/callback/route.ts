import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { exchangeCodeForTokens } from "@/lib/oauth/figma"
import { encrypt, decrypt } from "@/lib/mcp/secrets"

interface StateData {
  teamId: string
  teamSlug: string
  userId: string
  timestamp: number
}

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.redirect(new URL("/login", request.url))
    }

    const { searchParams } = new URL(request.url)
    const code = searchParams.get("code")
    const state = searchParams.get("state")
    const error = searchParams.get("error")

    if (error) {
      console.error("Figma OAuth error:", error)
      return NextResponse.redirect(
        new URL("/?error=figma_oauth_denied", request.url)
      )
    }

    if (!code || !state) {
      return NextResponse.redirect(
        new URL("/?error=figma_oauth_missing_params", request.url)
      )
    }

    // Decrypt and validate state
    let stateData: StateData
    try {
      const decryptedState = decrypt(state)
      stateData = JSON.parse(decryptedState)
    } catch {
      console.error("Invalid OAuth state")
      return NextResponse.redirect(
        new URL("/?error=figma_oauth_invalid_state", request.url)
      )
    }

    // Verify state is not too old (15 minutes max)
    if (Date.now() - stateData.timestamp > 15 * 60 * 1000) {
      return NextResponse.redirect(
        new URL("/?error=figma_oauth_expired", request.url)
      )
    }

    // Verify the user matches
    if (stateData.userId !== session.user.id) {
      return NextResponse.redirect(
        new URL("/?error=figma_oauth_user_mismatch", request.url)
      )
    }

    // Exchange code for tokens
    const baseUrl = process.env.NEXTAUTH_URL || new URL(request.url).origin
    const redirectUri = baseUrl + "/api/integrations/figma/callback"

    const tokens = await exchangeCodeForTokens(code, redirectUri)

    // Store encrypted tokens in database
    await db.integration.upsert({
      where: {
        teamId_type: {
          teamId: stateData.teamId,
          type: "FIGMA",
        },
      },
      update: {
        config: {
          encryptedAccessToken: encrypt(tokens.accessToken),
          encryptedRefreshToken: encrypt(tokens.refreshToken),
          expiresAt: tokens.expiresAt,
        },
      },
      create: {
        teamId: stateData.teamId,
        type: "FIGMA",
        config: {
          encryptedAccessToken: encrypt(tokens.accessToken),
          encryptedRefreshToken: encrypt(tokens.refreshToken),
          expiresAt: tokens.expiresAt,
        },
      },
    })

    // Redirect back to settings page
    return NextResponse.redirect(
      new URL("/" + stateData.teamSlug + "/settings/integrations?success=figma", request.url)
    )
  } catch (error) {
    console.error("Error in Figma OAuth callback:", error)
    return NextResponse.redirect(
      new URL("/?error=figma_oauth_failed", request.url)
    )
  }
}
