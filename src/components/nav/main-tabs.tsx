"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { LayoutDashboard, FileText, Palette, Bot } from "lucide-react"
import { cn } from "@/lib/utils"

const tabs = [
  { name: "Dashboard", href: "", icon: LayoutDashboard },
  { name: "Write", href: "/write", icon: FileText },
  { name: "Design", href: "/design", icon: Palette },
  { name: "Agent", href: "/agent", icon: Bot },
]

export function MainTabs() {
  const pathname = usePathname()

  // Extract teamSlug from pathname (e.g., /my-team/write -> my-team)
  const pathSegments = pathname.split("/").filter(Boolean)
  const teamSlug = pathSegments[0]

  // Don't render if we're not on a team page
  if (!teamSlug || teamSlug === "new-team" || teamSlug === "login" || teamSlug === "signup") {
    return null
  }

  function isActive(tabHref: string) {
    const fullPath = `/${teamSlug}${tabHref}`
    if (tabHref === "") {
      return pathname === `/${teamSlug}` || pathname === `/${teamSlug}/dashboard`
    }
    return pathname.startsWith(fullPath)
  }

  return (
    <nav className="flex items-center gap-1">
      {tabs.map((tab) => {
        const Icon = tab.icon
        return (
          <Link
            key={tab.name}
            href={`/${teamSlug}${tab.href}`}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-md transition-colors",
              isActive(tab.href)
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground hover:bg-muted"
            )}
          >
            <Icon className="h-4 w-4" />
            {tab.name}
          </Link>
        )
      })}
    </nav>
  )
}
