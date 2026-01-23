"use client"

import * as React from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Loader2, Check, X, ExternalLink } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { useToast } from "@/hooks/use-toast"

interface IntegrationsPageProps {
  params: Promise<{ teamSlug: string }>
}

interface Integration {
  type: string
  connected: boolean
  lastSync?: string
}

function IntegrationsPageContent({ teamSlug }: { teamSlug: string }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { toast } = useToast()

  const [isLoading, setIsLoading] = React.useState(true)
  const [integrations, setIntegrations] = React.useState<Integration[]>([])
  const [isConnecting, setIsConnecting] = React.useState<string | null>(null)
  const [isDisconnecting, setIsDisconnecting] = React.useState<string | null>(null)

  // Check for success param from OAuth callback
  React.useEffect(() => {
    const success = searchParams.get("success")
    if (success === "figma") {
      toast({
        title: "Figma connected",
        description: "Your Figma account has been connected successfully.",
      })
      router.replace("/" + teamSlug + "/settings/integrations")
    }
  }, [searchParams, toast, router, teamSlug])

  // Fetch integrations status
  React.useEffect(() => {
    async function fetchIntegrations() {
      try {
        const response = await fetch("/api/integrations?teamSlug=" + teamSlug)
        if (response.ok) {
          const data = await response.json()
          setIntegrations(data.integrations)
        }
      } catch (error) {
        console.error("Failed to fetch integrations:", error)
      } finally {
        setIsLoading(false)
      }
    }

    fetchIntegrations()
  }, [teamSlug])

  async function handleConnectFigma() {
    setIsConnecting("figma")
    window.location.href = "/api/integrations/figma/authorize?teamSlug=" + teamSlug
  }

  async function handleDisconnectFigma() {
    setIsDisconnecting("figma")
    try {
      const response = await fetch(
        "/api/integrations/figma?teamSlug=" + teamSlug,
        { method: "DELETE" }
      )

      if (response.ok) {
        setIntegrations((prev) =>
          prev.map((i) =>
            i.type === "FIGMA" ? { ...i, connected: false } : i
          )
        )
        toast({
          title: "Figma disconnected",
          description: "Your Figma account has been disconnected.",
        })
      }
    } catch (error) {
      console.error("Failed to disconnect Figma:", error)
      toast({
        title: "Error",
        description: "Failed to disconnect Figma",
        variant: "destructive",
      })
    } finally {
      setIsDisconnecting(null)
    }
  }

  const figmaIntegration = integrations.find((i) => i.type === "FIGMA")
  const isFigmaConnected = figmaIntegration?.connected || false

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="container max-w-3xl mx-auto py-8 px-4">
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight">Integrations</h1>
        <p className="text-muted-foreground mt-1">
          Connect external services to enhance your documentation.
        </p>
      </div>

      <div className="space-y-4">
        {/* Figma Integration */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-black flex items-center justify-center">
                <svg
                  viewBox="0 0 38 57"
                  className="h-5 w-5"
                  fill="white"
                >
                  <path d="M19 28.5C19 23.2533 23.2533 19 28.5 19C33.7467 19 38 23.2533 38 28.5C38 33.7467 33.7467 38 28.5 38C23.2533 38 19 33.7467 19 28.5Z" />
                  <path d="M0 47.5C0 42.2533 4.25329 38 9.5 38H19V47.5C19 52.7467 14.7467 57 9.5 57C4.25329 57 0 52.7467 0 47.5Z" />
                  <path d="M19 0V19H28.5C33.7467 19 38 14.7467 38 9.5C38 4.25329 33.7467 0 28.5 0H19Z" />
                  <path d="M0 9.5C0 14.7467 4.25329 19 9.5 19H19V0H9.5C4.25329 0 0 4.25329 0 9.5Z" />
                  <path d="M0 28.5C0 33.7467 4.25329 38 9.5 38H19V19H9.5C4.25329 19 0 23.2533 0 28.5Z" />
                </svg>
              </div>
              <div>
                <CardTitle className="text-lg">Figma</CardTitle>
                <CardDescription>
                  Import designs and generate documentation from Figma files
                </CardDescription>
              </div>
            </div>
            {isFigmaConnected ? (
              <div className="flex items-center gap-2">
                <span className="flex items-center gap-1 text-sm text-green-600">
                  <Check className="h-4 w-4" />
                  Connected
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleDisconnectFigma}
                  disabled={isDisconnecting === "figma"}
                >
                  {isDisconnecting === "figma" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <X className="h-4 w-4" />
                  )}
                </Button>
              </div>
            ) : (
              <Button
                onClick={handleConnectFigma}
                disabled={isConnecting === "figma"}
              >
                {isConnecting === "figma" ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <ExternalLink className="h-4 w-4 mr-2" />
                )}
                Connect
              </Button>
            )}
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              {isFigmaConnected
                ? "Your Figma account is connected. You can now import designs from your Figma files."
                : "Connect your Figma account to import designs and automatically generate documentation."}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default function IntegrationsPage({ params }: IntegrationsPageProps) {
  const [teamSlug, setTeamSlug] = React.useState<string | null>(null)

  React.useEffect(() => {
    params.then((p) => setTeamSlug(p.teamSlug))
  }, [params])

  if (!teamSlug) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <React.Suspense
      fallback={
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <IntegrationsPageContent teamSlug={teamSlug} />
    </React.Suspense>
  )
}
