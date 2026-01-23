import { redirect } from "next/navigation"
import { getServerSession } from "next-auth"
import Link from "next/link"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { TeamSelector } from "@/components/nav/team-selector"
import { UserNav } from "@/components/nav/user-nav"
import { MainTabs } from "@/components/nav/main-tabs"
import { AgentProvider } from "@/components/agent/agent-provider"

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await getServerSession(authOptions)

  if (!session?.user) {
    redirect("/login")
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

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="flex h-14 items-center px-4">
          <Link href="/" className="flex items-center space-x-2 mr-6">
            <span className="font-bold">Docs Platform</span>
          </Link>
          <MainTabs />
          <div className="ml-auto flex items-center space-x-4">
            <TeamSelector teams={teams} />
            <UserNav />
          </div>
        </div>
      </header>
      <main className="flex-1 flex flex-col">
        <AgentProvider>{children}</AgentProvider>
      </main>
    </div>
  )
}
