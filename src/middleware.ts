import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

// Root domains that should not be treated as subdomains
const ROOT_DOMAINS = [
  "localhost",
  "docs-platform.vercel.app",
  "vercel.app",
]

function getSubdomain(host: string): string | null {
  // Remove port if present
  const hostname = host.split(":")[0]

  // Check if this is a root domain (no subdomain)
  for (const root of ROOT_DOMAINS) {
    if (hostname === root) {
      return null
    }
  }

  // For Vercel preview URLs like: my-team.docs-platform.vercel.app
  // We want to extract "my-team"
  const parts = hostname.split(".")

  // Handle vercel.app subdomains
  if (hostname.endsWith(".vercel.app")) {
    // Format: {subdomain}.{project}.vercel.app or {project}.vercel.app
    // If we have 4+ parts, first part is subdomain
    if (parts.length >= 4) {
      return parts[0]
    }
    return null
  }

  // For custom domains like: my-team.yourdomain.com
  if (parts.length >= 3) {
    return parts[0]
  }

  return null
}

export function middleware(request: NextRequest) {
  const host = request.headers.get("host") || ""
  const subdomain = getSubdomain(host)

  // If no subdomain, continue to the main app
  if (!subdomain) {
    return NextResponse.next()
  }

  // If subdomain exists, rewrite to the docs route
  const url = request.nextUrl.clone()
  const path = url.pathname

  // Don't rewrite API routes, static files, or already-rewritten docs routes
  if (
    path.startsWith("/api/") ||
    path.startsWith("/_next/") ||
    path.startsWith("/docs/") ||
    path.includes(".")
  ) {
    return NextResponse.next()
  }

  // Rewrite to /docs/{subdomain}/{path}
  url.pathname = `/docs/${subdomain}${path === "/" ? "" : path}`

  return NextResponse.rewrite(url)
}

export const config = {
  matcher: [
    // Match all paths except static files and api routes
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
}
