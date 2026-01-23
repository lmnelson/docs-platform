import { redirect } from "next/navigation"
import { getServerSession } from "next-auth"
import { authOptions } from "@/lib/auth"

interface TeamLayoutProps {
  children: React.ReactNode
  params: Promise<{ teamSlug: string }>
}

export default async function TeamLayout({ children, params }: TeamLayoutProps) {
  const session = await getServerSession(authOptions)
  await params

  if (!session?.user) {
    redirect("/login")
  }

  return <>{children}</>
}
