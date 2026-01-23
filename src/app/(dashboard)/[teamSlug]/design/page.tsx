"use client"

import * as React from "react"
import {
  Loader2,
  Upload,
  RefreshCw,
  ExternalLink,
  Monitor,
  Tablet,
  Smartphone,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import { cn } from "@/lib/utils"

interface DesignPageProps {
  params: Promise<{ teamSlug: string }>
}

type DeviceSize = "desktop" | "tablet" | "mobile"

const deviceSizes: Record<DeviceSize, { width: string; icon: React.ElementType }> = {
  desktop: { width: "100%", icon: Monitor },
  tablet: { width: "768px", icon: Tablet },
  mobile: { width: "375px", icon: Smartphone },
}

function DesignPageContent({ teamSlug }: { teamSlug: string }) {
  const { toast } = useToast()

  const [isLoading, setIsLoading] = React.useState(true)
  const [publishStatus, setPublishStatus] = React.useState<{
    published: boolean
    url?: string
    lastPublished?: string
  } | null>(null)
  const [isPublishing, setIsPublishing] = React.useState(false)
  const [deviceSize, setDeviceSize] = React.useState<DeviceSize>("desktop")
  const [iframeKey, setIframeKey] = React.useState(0)

  // Fetch publish status
  React.useEffect(() => {
    async function fetchData() {
      try {
        const response = await fetch(`/api/publish?teamSlug=${teamSlug}`)
        if (response.ok) {
          const data = await response.json()
          setPublishStatus(data)
        }
      } catch (error) {
        console.error("Failed to fetch data:", error)
      } finally {
        setIsLoading(false)
      }
    }

    fetchData()
  }, [teamSlug])

  async function handlePublish() {
    setIsPublishing(true)
    try {
      const response = await fetch("/api/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ teamSlug }),
      })

      if (response.ok) {
        const data = await response.json()
        setPublishStatus({
          published: true,
          url: data.url,
          lastPublished: data.publishedAt,
        })
        setIframeKey((prev) => prev + 1)
        toast({
          title: "Site published",
          description: `${data.pageCount} pages published successfully`,
        })
      } else {
        const error = await response.json()
        toast({
          title: "Publish failed",
          description: error.error || "Failed to publish site",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Failed to publish:", error)
      toast({
        title: "Error",
        description: "Failed to publish site",
        variant: "destructive",
      })
    } finally {
      setIsPublishing(false)
    }
  }

  function refreshPreview() {
    setIframeKey((prev) => prev + 1)
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="flex flex-col h-[calc(100vh-3.5rem)]">
      {/* Design Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b bg-muted/30">
        <div className="flex items-center gap-4">
          <h1 className="text-lg font-semibold">Design Preview</h1>
          {publishStatus?.lastPublished && (
            <span className="text-sm text-muted-foreground">
              Last published: {new Date(publishStatus.lastPublished).toLocaleString()}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {/* Device Size Toggle */}
          <div className="flex items-center border rounded-md">
            {(Object.keys(deviceSizes) as DeviceSize[]).map((size) => {
              const Icon = deviceSizes[size].icon
              return (
                <Button
                  key={size}
                  variant={deviceSize === size ? "secondary" : "ghost"}
                  size="sm"
                  onClick={() => setDeviceSize(size)}
                  className={cn(
                    "rounded-none first:rounded-l-md last:rounded-r-md",
                    size !== "desktop" && "border-l"
                  )}
                >
                  <Icon className="h-4 w-4" />
                </Button>
              )
            })}
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={refreshPreview}
          >
            <RefreshCw className="h-4 w-4 mr-1" />
            Refresh
          </Button>

          {publishStatus?.url && (
            <a
              href={publishStatus.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button variant="outline" size="sm">
                <ExternalLink className="h-4 w-4 mr-1" />
                Open
              </Button>
            </a>
          )}

          <Button
            onClick={handlePublish}
            disabled={isPublishing}
          >
            {isPublishing ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Upload className="mr-2 h-4 w-4" />
            )}
            Publish
          </Button>
        </div>
      </div>

      {/* Preview Area */}
      <div className="flex-1 relative bg-muted/50 overflow-hidden">
        <div className="h-full flex justify-center p-4">
          <div
            className={cn(
              "bg-white rounded-lg shadow-lg overflow-hidden transition-all duration-300",
              deviceSize === "desktop" ? "w-full h-full" : "h-full"
            )}
            style={{
              width: deviceSizes[deviceSize].width,
              maxWidth: "100%",
            }}
          >
            <iframe
              key={iframeKey}
              src={`/api/preview?teamSlug=${teamSlug}`}
              className="w-full h-full border-0"
              title="Site Preview"
            />
          </div>
        </div>

        {/* Hint for agent */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2">
          <p className="text-sm text-muted-foreground bg-background/80 backdrop-blur px-4 py-2 rounded-full border">
            Press <kbd className="px-1.5 py-0.5 bg-muted rounded text-xs font-mono">Cmd+K</kbd> to open the AI agent and update your design
          </p>
        </div>
      </div>
    </div>
  )
}

export default function DesignPage({ params }: DesignPageProps) {
  const [teamSlug, setTeamSlug] = React.useState<string | null>(null)

  React.useEffect(() => {
    params.then((p) => setTeamSlug(p.teamSlug))
  }, [params])

  if (!teamSlug) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return <DesignPageContent teamSlug={teamSlug} />
}
