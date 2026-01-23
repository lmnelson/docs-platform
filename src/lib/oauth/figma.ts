const FIGMA_AUTH_URL = "https://www.figma.com/oauth"
const FIGMA_TOKEN_URL = "https://api.figma.com/v1/oauth/token"
const FIGMA_REFRESH_URL = "https://api.figma.com/v1/oauth/refresh"

export interface FigmaTokens {
  accessToken: string
  refreshToken: string
  expiresAt: number
}

export function getFigmaAuthUrl(state: string, redirectUri: string): string {
  const clientId = process.env.FIGMA_CLIENT_ID
  if (!clientId) {
    throw new Error("FIGMA_CLIENT_ID is not configured")
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: "current_user:read,file_comments:read,file_comments:write,file_content:read,file_metadata:read,file_versions:read,file_variables:read,file_variables:write,library_analytics:read,library_assets:read,library_content:read,team_library_content:read,file_dev_resources:read,projects:read,webhooks:read",
    state,
    response_type: "code",
  })

  return FIGMA_AUTH_URL + "?" + params.toString()
}

export async function exchangeCodeForTokens(
  code: string,
  redirectUri: string
): Promise<FigmaTokens> {
  const clientId = process.env.FIGMA_CLIENT_ID
  const clientSecret = process.env.FIGMA_CLIENT_SECRET

  if (!clientId || !clientSecret) {
    throw new Error("Figma OAuth credentials not configured")
  }

  const response = await fetch(FIGMA_TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      code,
      grant_type: "authorization_code",
    }),
  })

  if (!response.ok) {
    const error = await response.text()
    console.error("Figma token exchange failed:", error)
    throw new Error("Failed to exchange code for tokens")
  }

  const data = await response.json()

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: Date.now() + data.expires_in * 1000,
  }
}

export async function refreshAccessToken(
  refreshToken: string
): Promise<FigmaTokens> {
  const clientId = process.env.FIGMA_CLIENT_ID
  const clientSecret = process.env.FIGMA_CLIENT_SECRET

  if (!clientId || !clientSecret) {
    throw new Error("Figma OAuth credentials not configured")
  }

  const response = await fetch(FIGMA_REFRESH_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
    }),
  })

  if (!response.ok) {
    const error = await response.text()
    console.error("Figma token refresh failed:", error)
    throw new Error("Failed to refresh access token")
  }

  const data = await response.json()

  return {
    accessToken: data.access_token,
    refreshToken: refreshToken,
    expiresAt: Date.now() + data.expires_in * 1000,
  }
}

export function isTokenExpired(expiresAt: number): boolean {
  return Date.now() > expiresAt - 5 * 60 * 1000
}
