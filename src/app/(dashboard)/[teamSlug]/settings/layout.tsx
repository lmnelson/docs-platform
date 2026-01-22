import Link from "next/link"
import { Users, Puzzle } from "lucide-react"
import { Button } from "@/components/ui/button"

interface SettingsLayoutProps {
  children: React.ReactNode
  params: Promise<{ teamSlug: string }>
}

export default async function SettingsLayout({
  children,
  params,
}: SettingsLayoutProps) {
  const { teamSlug } = await params

  return (
    <div className="flex h-full">
      <aside className="w-48 border-r p-4">
        <nav className="space-y-1">
          <Link href={`/${teamSlug}/settings/team`}>
            <Button variant="ghost" className="w-full justify-start">
              <Users className="mr-2 h-4 w-4" />
              Team
            </Button>
          </Link>
          <Link href={`/${teamSlug}/settings/integrations`}>
            <Button variant="ghost" className="w-full justify-start">
              <Puzzle className="mr-2 h-4 w-4" />
              Integrations
            </Button>
          </Link>
        </nav>
      </aside>
      <div className="flex-1 overflow-auto p-6">{children}</div>
    </div>
  )
}
