"use client"

import * as React from "react"
import { Check, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useToast } from "@/hooks/use-toast"

interface IntegrationsPageProps {
  params: Promise<{ teamSlug: string }>
}

type Integration = {
  id: string
  type: "FIGMA" | "GITHUB"
  config: {
    connected: boolean
    lastSync?: string
  }
}

export default function IntegrationsPage({ params }: IntegrationsPageProps) {
  const { toast } = useToast()
  const [resolvedParams, setResolvedParams] = React.useState<{
    teamSlug: string
  } | null>(null)
  const [integrations, setIntegrations] = React.useState<Integration[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [connectingType, setConnectingType] = React.useState<
    "FIGMA" | "GITHUB" | null
  >(null)
  const [showFigmaDialog, setShowFigmaDialog] = React.useState(false)
  const [figmaToken, setFigmaToken] = React.useState("")

  React.useEffect(() => {
    params.then(setResolvedParams)
  }, [params])

  React.useEffect(() => {
    if (!resolvedParams) return

    const { teamSlug } = resolvedParams

    async function fetchIntegrations() {
      try {
        const response = await fetch(
          `/api/integrations?teamSlug=${teamSlug}`
        )
        if (response.ok) {
          const data = await response.json()
          setIntegrations(data)
        }
      } catch (error) {
        console.error("Failed to fetch integrations:", error)
      } finally {
        setIsLoading(false)
      }
    }

    fetchIntegrations()
  }, [resolvedParams])

  const figmaIntegration = integrations.find((i) => i.type === "FIGMA")
  const githubIntegration = integrations.find((i) => i.type === "GITHUB")

  async function handleConnectFigma() {
    if (!resolvedParams || !figmaToken) return

    setConnectingType("FIGMA")
    try {
      const response = await fetch("/api/integrations/figma", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamSlug: resolvedParams.teamSlug,
          accessToken: figmaToken,
        }),
      })

      if (response.ok) {
        const integration = await response.json()
        setIntegrations((prev) => [
          ...prev.filter((i) => i.type !== "FIGMA"),
          integration,
        ])
        setShowFigmaDialog(false)
        setFigmaToken("")
        toast({
          title: "Connected",
          description: "Figma has been connected successfully",
        })
      } else {
        throw new Error("Failed to connect")
      }
    } catch (error) {
      console.error("Failed to connect Figma:", error)
      toast({
        title: "Error",
        description: "Failed to connect Figma",
        variant: "destructive",
      })
    } finally {
      setConnectingType(null)
    }
  }

  async function handleConnectGitHub() {
    if (!resolvedParams) return

    setConnectingType("GITHUB")
    try {
      const response = await fetch("/api/integrations/github", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamSlug: resolvedParams.teamSlug,
        }),
      })

      if (response.ok) {
        const data = await response.json()
        if (data.authUrl) {
          window.location.href = data.authUrl
        } else {
          const integration = data
          setIntegrations((prev) => [
            ...prev.filter((i) => i.type !== "GITHUB"),
            integration,
          ])
          toast({
            title: "Connected",
            description: "GitHub has been connected successfully",
          })
        }
      } else {
        throw new Error("Failed to connect")
      }
    } catch (error) {
      console.error("Failed to connect GitHub:", error)
      toast({
        title: "Error",
        description: "Failed to connect GitHub",
        variant: "destructive",
      })
    } finally {
      setConnectingType(null)
    }
  }

  async function handleDisconnect(type: "FIGMA" | "GITHUB") {
    if (!resolvedParams) return
    if (!confirm(`Are you sure you want to disconnect ${type}?`)) return

    try {
      const response = await fetch(
        `/api/integrations/${type.toLowerCase()}?teamSlug=${resolvedParams.teamSlug}`,
        {
          method: "DELETE",
        }
      )

      if (response.ok) {
        setIntegrations((prev) => prev.filter((i) => i.type !== type))
        toast({
          title: "Disconnected",
          description: `${type} has been disconnected`,
        })
      } else {
        throw new Error("Failed to disconnect")
      }
    } catch (error) {
      console.error("Failed to disconnect:", error)
      toast({
        title: "Error",
        description: "Failed to disconnect integration",
        variant: "destructive",
      })
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Integrations</h1>
        <p className="text-muted-foreground">
          Connect external services to enhance your documentation
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-black flex items-center justify-center">
                <svg viewBox="0 0 38 57" className="h-6 w-6 text-white">
                  <path
                    fill="currentColor"
                    d="M19 28.5a9.5 9.5 0 1 1 19 0 9.5 9.5 0 0 1-19 0z"
                  />
                  <path
                    fill="currentColor"
                    d="M0 47.5A9.5 9.5 0 0 1 9.5 38H19v9.5a9.5 9.5 0 1 1-19 0z"
                  />
                  <path
                    fill="currentColor"
                    d="M19 0v19h9.5a9.5 9.5 0 1 0 0-19H19z"
                  />
                  <path
                    fill="currentColor"
                    d="M0 9.5A9.5 9.5 0 0 0 9.5 19H19V0H9.5A9.5 9.5 0 0 0 0 9.5z"
                  />
                  <path
                    fill="currentColor"
                    d="M0 28.5A9.5 9.5 0 0 0 9.5 38H19V19H9.5A9.5 9.5 0 0 0 0 28.5z"
                  />
                </svg>
              </div>
              <div>
                <CardTitle>Figma</CardTitle>
                <CardDescription>
                  Import designs and generate documentation from Figma files
                </CardDescription>
              </div>
            </div>
            {figmaIntegration?.config.connected ? (
              <div className="flex items-center gap-2">
                <span className="flex items-center gap-1 text-sm text-green-600">
                  <Check className="h-4 w-4" />
                  Connected
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleDisconnect("FIGMA")}
                >
                  Disconnect
                </Button>
              </div>
            ) : (
              <Button onClick={() => setShowFigmaDialog(true)}>Connect</Button>
            )}
          </div>
        </CardHeader>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-black flex items-center justify-center">
                <svg viewBox="0 0 24 24" className="h-6 w-6 text-white">
                  <path
                    fill="currentColor"
                    d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"
                  />
                </svg>
              </div>
              <div>
                <CardTitle>GitHub</CardTitle>
                <CardDescription>
                  Import code documentation from your GitHub repositories
                </CardDescription>
              </div>
            </div>
            {githubIntegration?.config.connected ? (
              <div className="flex items-center gap-2">
                <span className="flex items-center gap-1 text-sm text-green-600">
                  <Check className="h-4 w-4" />
                  Connected
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleDisconnect("GITHUB")}
                >
                  Disconnect
                </Button>
              </div>
            ) : (
              <Button
                onClick={handleConnectGitHub}
                disabled={connectingType === "GITHUB"}
              >
                {connectingType === "GITHUB" ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Connecting...
                  </>
                ) : (
                  "Connect"
                )}
              </Button>
            )}
          </div>
        </CardHeader>
      </Card>

      <Dialog open={showFigmaDialog} onOpenChange={setShowFigmaDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Connect Figma</DialogTitle>
            <DialogDescription>
              Enter your Figma personal access token to connect your account.
              You can generate one in your Figma account settings.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="figma-token">Personal Access Token</Label>
              <Input
                id="figma-token"
                type="password"
                placeholder="figd_..."
                value={figmaToken}
                onChange={(e) => setFigmaToken(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowFigmaDialog(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleConnectFigma}
              disabled={!figmaToken || connectingType === "FIGMA"}
            >
              {connectingType === "FIGMA" ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Connecting...
                </>
              ) : (
                "Connect"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
