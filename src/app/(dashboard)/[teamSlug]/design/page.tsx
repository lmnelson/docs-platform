"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import {
  Loader2,
  Upload,
  RefreshCw,
  ExternalLink,
  Send,
  Monitor,
  Tablet,
  Smartphone,
  Check,
  X,
  ChevronDown,
  Palette,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import { cn } from "@/lib/utils"
import type { ThemeConfig } from "@/lib/theme/types"

interface DesignPageProps {
  params: Promise<{ teamSlug: string }>
}

type DeviceSize = "desktop" | "tablet" | "mobile"
type AIProvider = "anthropic" | "gemini"

const deviceSizes: Record<DeviceSize, { width: string; icon: React.ElementType }> = {
  desktop: { width: "100%", icon: Monitor },
  tablet: { width: "768px", icon: Tablet },
  mobile: { width: "375px", icon: Smartphone },
}

const providerLabels: Record<AIProvider, string> = {
  anthropic: "Claude",
  gemini: "Gemini",
}

function DesignPageContent({ teamSlug }: { teamSlug: string }) {
  const router = useRouter()
  const { toast } = useToast()

  const [isLoading, setIsLoading] = React.useState(true)
  const [publishStatus, setPublishStatus] = React.useState<{
    published: boolean
    url?: string
    lastPublished?: string
  } | null>(null)
  const [isPublishing, setIsPublishing] = React.useState(false)
  const [designPrompt, setDesignPrompt] = React.useState("")
  const [isGenerating, setIsGenerating] = React.useState(false)
  const [deviceSize, setDeviceSize] = React.useState<DeviceSize>("desktop")
  const [iframeKey, setIframeKey] = React.useState(0)

  // AI Provider state
  const [availableProviders, setAvailableProviders] = React.useState<AIProvider[]>([])
  const [selectedProvider, setSelectedProvider] = React.useState<AIProvider>("anthropic")
  const [showProviderMenu, setShowProviderMenu] = React.useState(false)

  // Theme state
  const [currentTheme, setCurrentTheme] = React.useState<ThemeConfig | null>(null)
  const [draftTheme, setDraftTheme] = React.useState<ThemeConfig | null>(null)
  const [generatedExplanation, setGeneratedExplanation] = React.useState<string | null>(null)

  // Integrations state
  const [isFigmaConnected, setIsFigmaConnected] = React.useState(false)

  // Figma tokens state
  const [figmaTokens, setFigmaTokens] = React.useState<{
    colors?: Record<string, { value: string; description?: string }>
    typography?: Record<string, { value: string; description?: string }>
    spacing?: Record<string, { value: string; description?: string }>
  } | null>(null)
  const [figmaFileUrl, setFigmaFileUrl] = React.useState("")
  const [isLoadingTokens, setIsLoadingTokens] = React.useState(false)
  const [showTokensPanel, setShowTokensPanel] = React.useState(false)
  const designTextareaRef = React.useRef<HTMLTextAreaElement>(null)

  // Auto-resize design textarea
  React.useEffect(() => {
    const textarea = designTextareaRef.current
    if (textarea) {
      textarea.style.height = 'auto'
      textarea.style.height = `${Math.min(textarea.scrollHeight, 200)}px`
    }
  }, [designPrompt])

  // Fetch publish status, design config, and integrations
  React.useEffect(() => {
    async function fetchData() {
      try {
        const [publishRes, designRes, integrationsRes] = await Promise.all([
          fetch(`/api/publish?teamSlug=${teamSlug}`),
          fetch(`/api/design/generate?teamSlug=${teamSlug}`),
          fetch(`/api/integrations?teamSlug=${teamSlug}`),
        ])

        if (publishRes.ok) {
          const data = await publishRes.json()
          setPublishStatus(data)
        }

        if (designRes.ok) {
          const data = await designRes.json()
          setCurrentTheme(data.theme)
          setDraftTheme(data.draftTheme)
          if (data.availableProviders?.length > 0) {
            setAvailableProviders(data.availableProviders)
            setSelectedProvider(data.availableProviders[0])
          }
        }

        if (integrationsRes.ok) {
          const data = await integrationsRes.json()
          const figma = data.integrations?.find((i: { type: string }) => i.type === "FIGMA")
          setIsFigmaConnected(figma?.config?.connected || false)
        }
      } catch (error) {
        console.error("Failed to fetch data:", error)
      } finally {
        setIsLoading(false)
      }
    }

    fetchData()
  }, [teamSlug])

  function extractFileKey(url: string): string | null {
    const match = url.match(/figma\.com\/(design|file)\/([a-zA-Z0-9]+)/)
    return match ? match[2] : null
  }

  async function handleLoadFigmaTokens() {
    const fileKey = extractFileKey(figmaFileUrl)
    if (!fileKey) {
      toast({
        title: "Invalid URL",
        description: "Please enter a valid Figma file URL",
        variant: "destructive",
      })
      return
    }

    setIsLoadingTokens(true)
    try {
      const response = await fetch("/api/figma/tokens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamSlug,
          fileKey,
        }),
      })

      if (response.ok) {
        const data = await response.json()
        setFigmaTokens(data.tokens)
        setShowTokensPanel(true)
        toast({
          title: "Tokens loaded",
          description: "Figma design tokens are now available for theme generation",
        })
      } else {
        const error = await response.json()
        toast({
          title: "Failed to load tokens",
          description: error.error || "Could not fetch Figma tokens",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error loading Figma tokens:", error)
      toast({
        title: "Error",
        description: "Failed to load Figma tokens",
        variant: "destructive",
      })
    } finally {
      setIsLoadingTokens(false)
    }
  }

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
        // Clear draft theme after publish since it's now applied
        if (draftTheme) {
          setCurrentTheme(draftTheme)
          setDraftTheme(null)
        }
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

  async function handleDesignSubmit() {
    if (!designPrompt.trim()) return

    setIsGenerating(true)
    setGeneratedExplanation(null)
    try {
      const response = await fetch("/api/design/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamSlug,
          prompt: designPrompt,
          provider: selectedProvider,
          applyAsDraft: true,
          figmaTokens: figmaTokens,
        }),
      })

      if (response.ok) {
        const data = await response.json()
        setDraftTheme(data.theme)
        setGeneratedExplanation(data.explanation)
        setDesignPrompt("")
        // Refresh preview to show new theme
        setIframeKey((prev) => prev + 1)
        toast({
          title: "Design generated",
          description: "Preview updated with your new design.",
        })
      } else {
        const error = await response.json()
        toast({
          title: "Generation failed",
          description: error.error || "Failed to generate design",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Failed to generate design:", error)
      toast({
        title: "Error",
        description: "Failed to generate design",
        variant: "destructive",
      })
    } finally {
      setIsGenerating(false)
    }
  }

  async function handleApplyTheme() {
    try {
      const response = await fetch("/api/design/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamSlug,
          action: "apply",
        }),
      })

      if (response.ok) {
        const data = await response.json()
        setCurrentTheme(data.theme)
        setDraftTheme(null)
        setGeneratedExplanation(null)
        toast({
          title: "Theme saved",
          description: "Click Publish to apply changes to your live site.",
        })
      } else {
        const error = await response.json()
        toast({
          title: "Failed to save theme",
          description: error.error,
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Failed to save theme:", error)
      toast({
        title: "Error",
        description: "Failed to save theme",
        variant: "destructive",
      })
    }
  }

  async function handleDiscardDraft() {
    try {
      const response = await fetch("/api/design/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamSlug,
          action: "discard",
        }),
      })

      if (response.ok) {
        setDraftTheme(null)
        setGeneratedExplanation(null)
        // Refresh preview to show previous theme
        setIframeKey((prev) => prev + 1)
        toast({
          title: "Draft discarded",
        })
      }
    } catch (error) {
      console.error("Failed to discard draft:", error)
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
      <div className="flex items-center justify-between p-4 border-b bg-muted/30">
        <div className="flex items-center gap-4">
          <h1 className="text-lg font-semibold">Design Preview</h1>
          {publishStatus?.lastPublished && (
            <span className="text-sm text-muted-foreground">
              Last published: {new Date(publishStatus.lastPublished).toLocaleString()}
            </span>
          )}
          {draftTheme && (
            <span className="text-sm text-amber-600 font-medium">
              Unsaved draft theme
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
            className="bg-blue-500 hover:bg-blue-600 text-white"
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

        {/* Floating Design Input */}
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 w-full max-w-xl px-4">
          {/* Figma Tokens Panel */}
          {isFigmaConnected && showTokensPanel && (
            <div className="mb-2 bg-background border rounded-lg shadow-lg p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium flex items-center gap-2">
                  <Palette className="h-4 w-4" />
                  Figma Tokens
                </span>
                <button
                  onClick={() => setShowTokensPanel(false)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {figmaTokens ? (
                <div className="space-y-2">
                  {figmaTokens.colors && Object.keys(figmaTokens.colors).length > 0 && (
                    <div>
                      <span className="text-xs text-muted-foreground">Colors</span>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {Object.entries(figmaTokens.colors).slice(0, 12).map(([name, { value }]) => (
                          <div
                            key={name}
                            className="w-6 h-6 rounded border"
                            style={{ backgroundColor: value }}
                            title={`${name}: ${value}`}
                          />
                        ))}
                        {Object.keys(figmaTokens.colors).length > 12 && (
                          <span className="text-xs text-muted-foreground self-center ml-1">
                            +{Object.keys(figmaTokens.colors).length - 12} more
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-muted-foreground">
                      These tokens will be used when generating themes.
                    </p>
                    <button
                      onClick={() => {
                        setFigmaTokens(null)
                        setFigmaFileUrl("")
                      }}
                      className="text-xs text-muted-foreground hover:text-foreground underline"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={figmaFileUrl}
                    onChange={(e) => setFigmaFileUrl(e.target.value)}
                    placeholder="Paste Figma file URL..."
                    className="flex-1 text-sm bg-muted rounded px-2 py-1 outline-none"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault()
                        handleLoadFigmaTokens()
                      }
                    }}
                  />
                  <button
                    onClick={handleLoadFigmaTokens}
                    disabled={isLoadingTokens || !figmaFileUrl}
                    className="text-sm px-2 py-1 bg-primary text-primary-foreground rounded hover:bg-primary/90 disabled:opacity-50"
                  >
                    {isLoadingTokens ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      "Load"
                    )}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Draft Theme Actions */}
          {draftTheme && (
            <div className="mb-2 flex items-center justify-end gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={handleDiscardDraft}
                className="h-7"
              >
                <X className="h-3 w-3 mr-1" />
                Discard
              </Button>
              <Button
                size="sm"
                onClick={handleApplyTheme}
                className="h-7"
              >
                <Check className="h-3 w-3 mr-1" />
                Save
              </Button>
            </div>
          )}

          <div className="flex items-start gap-2 bg-background border rounded-lg shadow-lg p-2">
            {/* Provider Select */}
            {availableProviders.length > 0 && (
              <div className="relative mt-1">
                <button
                  onClick={() => setShowProviderMenu(!showProviderMenu)}
                  className="flex items-center gap-1 px-2 py-1.5 text-sm border rounded-md hover:bg-muted transition-colors"
                >
                  {providerLabels[selectedProvider]}
                  <ChevronDown className="h-3 w-3" />
                </button>
                {showProviderMenu && (
                  <>
                    <div
                      className="fixed inset-0 z-10"
                      onClick={() => setShowProviderMenu(false)}
                    />
                    <div className="absolute left-0 bottom-full mb-1 bg-background border rounded-md shadow-lg z-20 py-1 min-w-[120px]">
                      {availableProviders.map((provider) => (
                        <button
                          key={provider}
                          onClick={() => {
                            setSelectedProvider(provider)
                            setShowProviderMenu(false)
                          }}
                          className={cn(
                            "w-full px-3 py-1.5 text-sm text-left hover:bg-muted transition-colors",
                            selectedProvider === provider && "font-medium"
                          )}
                        >
                          {providerLabels[provider]}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Figma indicator - clickable to toggle tokens panel */}
            {isFigmaConnected && (
              <button
                onClick={() => setShowTokensPanel(!showTokensPanel)}
                className={cn(
                  "flex items-center px-2 py-1 rounded hover:bg-muted transition-colors mt-1",
                  figmaTokens && "bg-muted"
                )}
                title={figmaTokens ? "Figma tokens loaded - click to manage" : "Load Figma tokens"}
              >
                <svg viewBox="0 0 38 57" className={cn("h-4 w-4", figmaTokens ? "text-foreground" : "text-muted-foreground")}>
                  <path fill="currentColor" d="M19 28.5a9.5 9.5 0 1 1 19 0 9.5 9.5 0 0 1-19 0z" />
                  <path fill="currentColor" d="M0 47.5A9.5 9.5 0 0 1 9.5 38H19v9.5a9.5 9.5 0 1 1-19 0z" />
                  <path fill="currentColor" d="M19 0v19h9.5a9.5 9.5 0 1 0 0-19H19z" />
                  <path fill="currentColor" d="M0 9.5A9.5 9.5 0 0 0 9.5 19H19V0H9.5A9.5 9.5 0 0 0 0 9.5z" />
                  <path fill="currentColor" d="M0 28.5A9.5 9.5 0 0 0 9.5 38H19V19H9.5A9.5 9.5 0 0 0 0 28.5z" />
                </svg>
                {figmaTokens && (
                  <span className="ml-1 text-xs text-muted-foreground">Tokens</span>
                )}
              </button>
            )}

            <textarea
              ref={designTextareaRef}
              value={designPrompt}
              onChange={(e) => setDesignPrompt(e.target.value)}
              placeholder={
                figmaTokens
                  ? "Describe your design (using loaded Figma tokens)..."
                  : isFigmaConnected
                    ? "Describe your design (click Figma icon to load tokens)..."
                    : "Describe your design..."
              }
              className="w-[500px] bg-transparent text-sm outline-none px-2 resize-none min-h-[36px] max-h-[200px] py-2"
              rows={1}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault()
                  handleDesignSubmit()
                }
              }}
            />

            <Button
              size="sm"
              onClick={handleDesignSubmit}
              disabled={isGenerating || !designPrompt.trim() || availableProviders.length === 0}
              className="mt-1"
            >
              {isGenerating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </div>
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
