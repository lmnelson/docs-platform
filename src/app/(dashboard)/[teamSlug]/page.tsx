import { notFound, redirect } from "next/navigation"
import { getServerSession } from "next-auth"
import Link from "next/link"
import { FileText, Plus, Rocket } from "lucide-react"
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

interface TeamPageProps {
  params: Promise<{ teamSlug: string }>
}

export default async function TeamPage({ params }: TeamPageProps) {
  const session = await getServerSession(authOptions)
  const { teamSlug } = await params

  if (!session?.user) {
    redirect("/login")
  }

  const team = await db.team.findUnique({
    where: { slug: teamSlug },
    include: {
      members: {
        where: { userId: session.user.id },
      },
      pages: {
        where: { parentId: null },
        orderBy: { updatedAt: "desc" },
        take: 5,
      },
      site: true,
    },
  })

  if (!team || team.members.length === 0) {
    notFound()
  }

  return (
    <div className="p-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">{team.name}</h1>
        <p className="text-muted-foreground">
          Manage your team&apos;s documentation
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Recent Pages
            </CardTitle>
            <CardDescription>
              Your recently updated documentation pages
            </CardDescription>
          </CardHeader>
          <CardContent>
            {team.pages.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No pages yet. Create your first page to get started.
              </p>
            ) : (
              <ul className="space-y-2">
                {team.pages.map((page) => (
                  <li key={page.id}>
                    <Link
                      href={`/${teamSlug}/pages/${page.id}`}
                      className="text-sm hover:underline"
                    >
                      {page.title}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Rocket className="h-5 w-5" />
              Publish Status
            </CardTitle>
            <CardDescription>
              Your documentation site status
            </CardDescription>
          </CardHeader>
          <CardContent>
            {team.site ? (
              <div className="space-y-2">
                <p className="text-sm">
                  Last published:{" "}
                  {team.site.lastPublished
                    ? new Date(team.site.lastPublished).toLocaleDateString()
                    : "Never"}
                </p>
                <a
                  href={`https://${team.subdomain}.docs.yourdomain.com`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-primary hover:underline"
                >
                  {team.subdomain}.docs.yourdomain.com
                </a>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Site not yet published. Publish your docs to make them public.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5" />
              Quick Actions
            </CardTitle>
            <CardDescription>
              Common actions for your team
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <Button variant="outline" className="w-full justify-start" asChild>
              <Link href={`/${teamSlug}/settings/team`}>
                Manage team members
              </Link>
            </Button>
            <Button variant="outline" className="w-full justify-start" asChild>
              <Link href={`/${teamSlug}/settings/integrations`}>
                Configure integrations
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
