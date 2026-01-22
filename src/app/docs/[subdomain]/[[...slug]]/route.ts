import { NextResponse } from "next/server"
import { getFileUrl, listSiteFiles } from "@/lib/static-generator/blob"

export async function GET(
  request: Request,
  { params }: { params: Promise<{ subdomain: string; slug?: string[] }> }
) {
  const { subdomain, slug } = await params

  // Determine the file path
  let path = slug?.join("/") || "index.html"

  // If path doesn't have an extension, assume it's a directory and look for index.html
  if (!path.includes(".")) {
    path = path.endsWith("/") ? `${path}index.html` : `${path}/index.html`
  }

  try {
    // Get the blob URL for this file
    const blobUrl = await getFileUrl(subdomain, path)

    if (!blobUrl) {
      // Try without the trailing /index.html for root paths
      if (path === "index.html") {
        const files = await listSiteFiles(subdomain)
        if (files.length === 0) {
          return NextResponse.json(
            { error: "Site not found" },
            { status: 404 }
          )
        }
      }

      return NextResponse.json(
        { error: "Page not found" },
        { status: 404 }
      )
    }

    // Fetch the content from Vercel Blob
    const response = await fetch(blobUrl)

    if (!response.ok) {
      return NextResponse.json(
        { error: "Failed to fetch content" },
        { status: 500 }
      )
    }

    const content = await response.text()
    const contentType = response.headers.get("content-type") || "text/html"

    return new NextResponse(content, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=3600, s-maxage=86400",
      },
    })
  } catch (error) {
    console.error("Error serving docs:", error)
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    )
  }
}
