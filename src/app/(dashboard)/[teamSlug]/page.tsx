import { notFound } from "next/navigation"
import { getServerSession } from "next-auth"
import Link from "next/link"
import { FileText, Paintbrush, Globe, Plus, Clock } from "lucide-react"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

interface DashboardPageProps {
  params: Promise<{ teamSlug: string }>
}

export default async function DashboardPage({ params }: DashboardPageProps) {
  const session = await getServerSession(authOptions)
  const { teamSlug } = await params

  if (!session?.user) {
    return null
  }

  const team = await db.team.findUnique({
    where: { slug: teamSlug },
    include: {
      members: {
        where: { userId: session.user.id },
      },
      pages: {
        orderBy: { updatedAt: "desc" },
        take: 5,
        select: {
          id: true,
          title: true,
          updatedAt: true,
        },
      },
      site: true,
      _count: {
        select: { pages: true },
      },
    },
  })

  if (!team || team.members.length === 0) {
    notFound()
  }

  return (
    <div className="container max-w-5xl mx-auto py-8 px-4">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">
          Welcome back to {team.name}
        </h1>
        <p className="text-muted-foreground mt-1">
          Manage your documentation and design your site.
        </p>
      </div>

      {/* Quick Actions */}
      <div className="grid gap-4 md:grid-cols-3 mb-8">
        <Link href={`/${teamSlug}/write`}>
          <Card className="hover:border-primary/50 transition-colors cursor-pointer h-full">
            <CardHeader className="pb-2">
              <div className="h-10 w-10 rounded-lg bg-blue-500/10 flex items-center justify-center mb-2">
                <FileText className="h-5 w-5 text-blue-500" />
              </div>
              <CardTitle className="text-lg">Write Content</CardTitle>
              <CardDescription>
                Create and edit your documentation pages
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>

        <Link href={`/${teamSlug}/design`}>
          <Card className="hover:border-primary/50 transition-colors cursor-pointer h-full">
            <CardHeader className="pb-2">
              <div className="h-10 w-10 rounded-lg bg-purple-500/10 flex items-center justify-center mb-2">
                <Paintbrush className="h-5 w-5 text-purple-500" />
              </div>
              <CardTitle className="text-lg">Design Site</CardTitle>
              <CardDescription>
                Customize the look and feel of your docs
              </CardDescription>
            </CardHeader>
          </Card>
        </Link>

        {team.site ? (
          <a
            href={`/docs/${team.subdomain}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Card className="hover:border-primary/50 transition-colors cursor-pointer h-full">
              <CardHeader className="pb-2">
                <div className="h-10 w-10 rounded-lg bg-green-500/10 flex items-center justify-center mb-2">
                  <Globe className="h-5 w-5 text-green-500" />
                </div>
                <CardTitle className="text-lg">View Live Site</CardTitle>
                <CardDescription>
                  See your published documentation
                </CardDescription>
              </CardHeader>
            </Card>
          </a>
        ) : (
          <Card className="h-full">
            <CardHeader className="pb-2">
              <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center mb-2">
                <Globe className="h-5 w-5 text-muted-foreground" />
              </div>
              <CardTitle className="text-lg text-muted-foreground">
                Not Published
              </CardTitle>
              <CardDescription>
                Add content and publish your site
              </CardDescription>
            </CardHeader>
          </Card>
        )}
      </div>

      {/* Stats and Recent Pages */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Stats */}
        <Card>
          <CardHeader>
            <CardTitle>Overview</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <p className="text-3xl font-bold">{team._count.pages}</p>
                <p className="text-sm text-muted-foreground">Total Pages</p>
              </div>
              <div className="space-y-1">
                <p className="text-3xl font-bold">
                  {team.site ? "Live" : "Draft"}
                </p>
                <p className="text-sm text-muted-foreground">Site Status</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Recent Pages */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Pages</CardTitle>
            <Link href={`/${teamSlug}/write`}>
              <Button size="sm" variant="outline">
                <Plus className="h-4 w-4 mr-1" />
                New Page
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {team.pages.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">
                No pages yet. Create your first page to get started.
              </p>
            ) : (
              <div className="space-y-3">
                {team.pages.map((page) => (
                  <Link
                    key={page.id}
                    href={`/${teamSlug}/write?page=${page.id}`}
                    className="flex items-center justify-between p-2 rounded-md hover:bg-muted transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm font-medium">{page.title}</span>
                    </div>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {new Date(page.updatedAt).toLocaleDateString()}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
