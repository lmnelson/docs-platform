import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { z } from "zod"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { generateStaticSite } from "@/lib/static-generator"
import { publishSite, getSiteUrl } from "@/lib/static-generator/blob"

const publishSchema = z.object({
  teamSlug: z.string(),
})

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { teamSlug } = publishSchema.parse(body)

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

    // Generate static site
    const { files, config } = await generateStaticSite(team.id)

    // Publish to Vercel Blob
    const { url, publishedAt } = await publishSite(config.subdomain, files)

    // Update or create site record
    await db.site.upsert({
      where: { teamId: team.id },
      update: {
        lastPublished: publishedAt,
        s3Bucket: config.subdomain, // Using subdomain as identifier
      },
      create: {
        teamId: team.id,
        s3Bucket: config.subdomain,
        lastPublished: publishedAt,
      },
    })

    return NextResponse.json({
      success: true,
      url: getSiteUrl(config.subdomain),
      publishedAt: publishedAt.toISOString(),
      pageCount: files.size - 1, // Exclude index.html redirect
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0].message },
        { status: 400 }
      )
    }

    console.error("Error publishing site:", error)
    return NextResponse.json(
      { error: "Failed to publish site" },
      { status: 500 }
    )
  }
}

export async function GET(request: Request) {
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

    // Verify user is a member of the team
    const team = await db.team.findFirst({
      where: {
        slug: teamSlug,
        members: {
          some: { userId: session.user.id },
        },
      },
      include: {
        site: true,
      },
    })

    if (!team) {
      return NextResponse.json({ error: "Team not found" }, { status: 404 })
    }

    if (!team.site) {
      return NextResponse.json({
        published: false,
      })
    }

    return NextResponse.json({
      published: true,
      url: getSiteUrl(team.subdomain),
      lastPublished: team.site.lastPublished,
    })
  } catch (error) {
    console.error("Error getting publish status:", error)
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 }
    )
  }
}
