"use client"

import * as React from "react"
import { Loader2, Search, FileText, Palette, Type, Grid3X3, ArrowRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { useToast } from "@/hooks/use-toast"
import { cn } from "@/lib/utils"

interface DesignSystemPageProps {
  params: Promise<{ teamSlug: string }>
}

interface VariableCollection {
  name: string
  modes: string[]
  variables: Variable[]
}

interface Variable {
  name: string
  type: string
  value: unknown
  description?: string
}

interface ComponentNode {
  id: string
  name: string
  type: string
  children?: ComponentNode[]
}

function DesignSystemPageContent({ teamSlug }: { teamSlug: string }) {
  const { toast } = useToast()

  const [isLoading, setIsLoading] = React.useState(true)
  const [isFigmaConnected, setIsFigmaConnected] = React.useState(false)
  const [figmaUrl, setFigmaUrl] = React.useState("")
  const [isFetching, setIsFetching] = React.useState(false)
  const [designSystemData, setDesignSystemData] = React.useState<{
    variables: unknown
    metadata: unknown
  } | null>(null)
  const [activeTab, setActiveTab] = React.useState<"variables" | "components">("variables")

  // Check Figma connection
  React.useEffect(() => {
    async function checkConnection() {
      try {
        const response = await fetch(`/api/integrations?teamSlug=${teamSlug}`)
        if (response.ok) {
          const data = await response.json()
          const figma = data.integrations?.find((i: { type: string }) => i.type === "FIGMA")
          setIsFigmaConnected(figma?.config?.connected || false)
        }
      } catch (error) {
        console.error("Failed to check connection:", error)
      } finally {
        setIsLoading(false)
      }
    }
    checkConnection()
  }, [teamSlug])

  function extractFileKey(url: string): string | null {
    // Extract file key from Figma URL
    // https://www.figma.com/design/ABC123/File-Name or
    // https://www.figma.com/file/ABC123/File-Name
    const match = url.match(/figma\.com\/(design|file)\/([a-zA-Z0-9]+)/)
    return match ? match[2] : null
  }

  async function handleFetchDesignSystem() {
    const fileKey = extractFileKey(figmaUrl)
    if (!fileKey) {
      toast({
        title: "Invalid URL",
        description: "Please enter a valid Figma file URL",
        variant: "destructive",
      })
      return
    }

    setIsFetching(true)
    try {
      const response = await fetch("/api/figma/design-system", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamSlug,
          fileKey,
        }),
      })

      if (response.ok) {
        const data = await response.json()
        setDesignSystemData(data)
        toast({
          title: "Design system loaded",
          description: "Successfully fetched design system data from Figma",
        })
      } else {
        const error = await response.json()
        toast({
          title: "Failed to load",
          description: error.error || "Could not fetch design system",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error fetching design system:", error)
      toast({
        title: "Error",
        description: "Failed to fetch design system",
        variant: "destructive",
      })
    } finally {
      setIsFetching(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!isFigmaConnected) {
    return (
      <div className="container max-w-3xl mx-auto py-8 px-4">
        <Card>
          <CardHeader>
            <CardTitle>Connect Figma</CardTitle>
            <CardDescription>
              Connect your Figma account to browse and document your design system.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              onClick={() => {
                window.location.href = `/${teamSlug}/settings/team`
              }}
            >
              Go to Settings
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="container max-w-5xl mx-auto py-8 px-4">
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight">Design System</h1>
        <p className="text-muted-foreground mt-1">
          Import and document your Figma design system artifacts.
        </p>
      </div>

      {/* Figma URL Input */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-lg">Import from Figma</CardTitle>
          <CardDescription>
            Paste a Figma file URL to fetch variables, styles, and components.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <Input
              placeholder="https://www.figma.com/design/..."
              value={figmaUrl}
              onChange={(e) => setFigmaUrl(e.target.value)}
              className="flex-1"
            />
            <Button onClick={handleFetchDesignSystem} disabled={isFetching || !figmaUrl}>
              {isFetching ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
              <span className="ml-2">Fetch</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Design System Data */}
      {designSystemData && (
        <>
          {/* Tabs */}
          <div className="flex gap-2 mb-4">
            <Button
              variant={activeTab === "variables" ? "default" : "outline"}
              size="sm"
              onClick={() => setActiveTab("variables")}
            >
              <Palette className="h-4 w-4 mr-2" />
              Variables & Styles
            </Button>
            <Button
              variant={activeTab === "components" ? "default" : "outline"}
              size="sm"
              onClick={() => setActiveTab("components")}
            >
              <Grid3X3 className="h-4 w-4 mr-2" />
              Components
            </Button>
          </div>

          {/* Content */}
          <Card>
            <CardContent className="pt-6">
              {activeTab === "variables" && (
                <div>
                  <h3 className="font-semibold mb-4">Variables & Styles</h3>
                  <pre className="bg-muted p-4 rounded-lg overflow-auto text-xs max-h-[500px]">
                    {JSON.stringify(designSystemData.variables, null, 2)}
                  </pre>
                </div>
              )}
              {activeTab === "components" && (
                <div>
                  <h3 className="font-semibold mb-4">Components</h3>
                  <pre className="bg-muted p-4 rounded-lg overflow-auto text-xs max-h-[500px]">
                    {JSON.stringify(designSystemData.metadata, null, 2)}
                  </pre>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}

export default function DesignSystemPage({ params }: DesignSystemPageProps) {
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

  return <DesignSystemPageContent teamSlug={teamSlug} />
}
