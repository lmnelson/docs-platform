import { redirect } from "next/navigation"
import { getServerSession } from "next-auth"
import Link from "next/link"
import { authOptions } from "@/lib/auth"
import { db } from "@/lib/db"
import { Button } from "@/components/ui/button"

export default async function Home() {
  const session = await getServerSession(authOptions)

  if (session?.user) {
    // If logged in, redirect to their first team or team creation
    const team = await db.team.findFirst({
      where: {
        members: {
          some: { userId: session.user.id },
        },
      },
      orderBy: { name: "asc" },
    })

    if (team) {
      redirect(`/${team.slug}`)
    } else {
      redirect("/new-team")
    }
  }

  // Landing page for logged out users
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 p-8">
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-bold tracking-tight">
          Documentation Platform
        </h1>
        <p className="text-xl text-muted-foreground max-w-md">
          Create, edit, and publish documentation with AI assistance.
        </p>
      </div>
      <div className="flex gap-4">
        <Link href="/login">
          <Button size="lg">Sign In</Button>
        </Link>
        <Link href="/signup">
          <Button size="lg" variant="outline">
            Sign Up
          </Button>
        </Link>
      </div>
    </div>
  )
}
