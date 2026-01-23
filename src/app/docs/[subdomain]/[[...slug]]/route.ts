import { NextRequest, NextResponse } from "next/server"
import { list } from "@vercel/blob"

export const dynamic = "force-dynamic"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ subdomain: string; slug?: string[] }> }
) {
  const { subdomain, slug } = await params

  // Determine the file path
  const filePath = slug?.length ? slug.join("/") + ".html" : "index.html"
  const prefix = "sites/" + subdomain + "/"

  try {
    // List blobs to find the matching file
    const { blobs } = await list({ prefix })

    if (blobs.length === 0) {
      return new NextResponse(
        "Site not published yet. Go to the Design tab to publish your documentation.",
        { status: 404 }
      )
    }

    // Find the requested file
    const targetPath = prefix + filePath
    let blob = blobs.find((b) => b.pathname === targetPath)

    // If requesting index.html, redirect to first actual page (skip the meta refresh)
    if (!blob || filePath === "index.html") {
      const firstPage = blobs.find((b) => b.pathname.endsWith(".html") && !b.pathname.endsWith("index.html"))
      if (firstPage) {
        const pageName = firstPage.pathname.replace(prefix, "").replace(".html", "")
        const redirectUrl = new URL(`/docs/${subdomain}/${pageName}`, request.url)
        return NextResponse.redirect(redirectUrl, {
          headers: { "Cache-Control": "no-cache, no-store, must-revalidate" },
        })
      }
    }

    if (!blob) {
      return new NextResponse("Page not found", { status: 404 })
    }

    // Fetch and return the content
    const response = await fetch(blob.url)
    const content = await response.text()

    return new NextResponse(content, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-cache",
      },
    })
  } catch (error) {
    console.error("Error serving docs:", error)
    return new NextResponse("Error loading documentation", { status: 500 })
  }
}
