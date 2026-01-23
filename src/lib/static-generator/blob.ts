import { put, del, list } from "@vercel/blob"

export interface PublishResult {
  url: string
  publishedAt: Date
}

/**
 * Get the blob path prefix for a team's documentation site
 */
function getTeamPrefix(subdomain: string): string {
  return `sites/${subdomain}/`
}

/**
 * Upload all static site files to Vercel Blob storage
 */
export async function uploadFiles(
  subdomain: string,
  files: Map<string, string>
): Promise<string[]> {
  const prefix = getTeamPrefix(subdomain)
  const uploadedUrls: string[] = []

  // Upload all files in parallel
  const uploadPromises = Array.from(files.entries()).map(
    async ([filename, content]) => {
      const pathname = `${prefix}${filename}`
      const contentType = filename.endsWith(".html")
        ? "text/html"
        : filename.endsWith(".css")
          ? "text/css"
          : filename.endsWith(".js")
            ? "application/javascript"
            : "text/plain"

      const blob = await put(pathname, content, {
        access: "public",
        contentType,
        addRandomSuffix: false,
      })

      return blob.url
    }
  )

  const results = await Promise.all(uploadPromises)
  uploadedUrls.push(...results)

  return uploadedUrls
}

/**
 * Delete all files for a team's documentation site
 */
export async function clearSiteFiles(subdomain: string): Promise<void> {
  const prefix = getTeamPrefix(subdomain)

  // List all blobs with the prefix
  const { blobs } = await list({ prefix })

  if (blobs.length === 0) {
    return
  }

  // Delete all blobs
  await Promise.all(blobs.map((blob) => del(blob.url)))
}

/**
 * Publish a static site to Vercel Blob storage
 */
export async function publishSite(
  subdomain: string,
  files: Map<string, string>
): Promise<PublishResult> {
  // Clear existing files
  await clearSiteFiles(subdomain)

  // Upload new files
  const urls = await uploadFiles(subdomain, files)

  // Find the index.html URL
  const indexUrl = urls.find((url) => url.endsWith("index.html"))

  if (!indexUrl) {
    throw new Error("No index.html found in uploaded files")
  }

  // Return the base URL (removing /index.html)
  const baseUrl = indexUrl.replace("/index.html", "")

  return {
    url: baseUrl,
    publishedAt: new Date(),
  }
}

/**
 * Get the preview URL for a team's documentation site (used in dashboard)
 */
export function getSiteUrl(subdomain: string): string {
  // Use relative URL for dashboard preview
  return `/docs/${subdomain}`
}

/**
 * Get the public subdomain URL for a team's documentation site
 */
export function getPublicSiteUrl(subdomain: string, host?: string): string {
  // For Vercel deployments, construct subdomain URL
  if (host) {
    const protocol = host.includes("localhost") ? "http" : "https"
    // Extract base domain (e.g., docs-platform.vercel.app from anything.docs-platform.vercel.app)
    const parts = host.split(".")
    let baseDomain: string

    if (host.includes("vercel.app")) {
      // For Vercel: keep project.vercel.app
      baseDomain = parts.slice(-3).join(".")
    } else if (host.includes("localhost")) {
      baseDomain = host
    } else {
      // For custom domains: keep the last 2 parts
      baseDomain = parts.slice(-2).join(".")
    }

    return `${protocol}://${subdomain}.${baseDomain}`
  }

  // Fallback to relative URL
  return `/docs/${subdomain}`
}

/**
 * Get the Vercel Blob URL for a specific file
 */
export async function getFileUrl(
  subdomain: string,
  path: string
): Promise<string | null> {
  const prefix = getTeamPrefix(subdomain)
  const { blobs } = await list({ prefix })

  const targetPath = `${prefix}${path}`
  const blob = blobs.find((b) => b.pathname === targetPath)

  return blob?.url || null
}

/**
 * List all files for a team's documentation site
 */
export async function listSiteFiles(
  subdomain: string
): Promise<Array<{ pathname: string; url: string }>> {
  const prefix = getTeamPrefix(subdomain)
  const { blobs } = await list({ prefix })

  return blobs.map((blob) => ({
    pathname: blob.pathname.replace(prefix, ""),
    url: blob.url,
  }))
}
