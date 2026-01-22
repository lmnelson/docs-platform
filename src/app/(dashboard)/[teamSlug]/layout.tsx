import { notFound, redirect } from "next/navigation"
import { getServerSession } from "next-auth"
import Link from "next/link"
import { Settings, Puzzle, Globe } from "lucide-react"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { TeamSelector } from "@/components/nav/team-selector"
import { PageTree } from "@/components/sidebar/PageTree"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"

interface TeamLayoutProps {
  children: React.ReactNode
  params: Promise<{ teamSlug: string }>
}

export default async function TeamLayout({
  children,
  params,
}: TeamLayoutProps) {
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
        select: { role: true },
      },
      pages: {
        orderBy: [{ order: "asc" }, { title: "asc" }],
        select: {
          id: true,
          title: true,
          slug: true,
          parentId: true,
          order: true,
        },
      },
      site: true,
    },
  })

  if (!team || team.members.length === 0) {
    notFound()
  }

  const teams = await db.team.findMany({
    where: {
      members: {
        some: {
          userId: session.user.id,
        },
      },
    },
    select: {
      id: true,
      name: true,
      slug: true,
    },
    orderBy: {
      name: "asc",
    },
  })

  const userRole = team.members[0].role

  return (
    <div className="flex h-[calc(100vh-3.5rem)]">
      <aside className="w-64 border-r bg-muted/10 flex flex-col">
        <div className="p-4">
          <TeamSelector teams={teams} currentTeam={team} />
        </div>
        <Separator />
        <div className="flex-1 overflow-auto p-4">
          <PageTree
            pages={team.pages}
            teamSlug={teamSlug}
            userRole={userRole}
          />
        </div>
        <Separator />
        <nav className="p-2">
          <Link href={`/${teamSlug}/settings/team`}>
            <Button variant="ghost" className="w-full justify-start">
              <Settings className="mr-2 h-4 w-4" />
              Team Settings
            </Button>
          </Link>
          <Link href={`/${teamSlug}/settings/integrations`}>
            <Button variant="ghost" className="w-full justify-start">
              <Puzzle className="mr-2 h-4 w-4" />
              Integrations
            </Button>
          </Link>
          {team.site && (
            <a
              href={`/docs/${team.subdomain}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button variant="ghost" className="w-full justify-start">
                <Globe className="mr-2 h-4 w-4" />
                View Published Site
              </Button>
            </a>
          )}
        </nav>
      </aside>
      <div className="flex-1 overflow-auto">{children}</div>
    </div>
  )
}
