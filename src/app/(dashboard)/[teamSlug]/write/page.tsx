"use client"

import * as React from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Plus, FileText, Save, Loader2, Send, ChevronDown, Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { useToast } from "@/hooks/use-toast"
import { cn } from "@/lib/utils"

interface WritePageProps {
  params: Promise<{ teamSlug: string }>
}

type Page = {
  id: string
  title: string
  content: string
  slug: string
}

type AIProvider = "anthropic" | "gemini"

const providerLabels: Record<AIProvider, string> = {
  anthropic: "Claude",
  gemini: "Gemini",
}

function WritePageContent({ teamSlug }: { teamSlug: string }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { toast } = useToast()

  const pageId = searchParams.get("page")

  const [pages, setPages] = React.useState<Page[]>([])
  const [selectedPage, setSelectedPage] = React.useState<Page | null>(null)
  const [isLoading, setIsLoading] = React.useState(true)
  const [isSaving, setIsSaving] = React.useState(false)
  const [showNewPageDialog, setShowNewPageDialog] = React.useState(false)
  const [newPageTitle, setNewPageTitle] = React.useState("")
  const [isCreating, setIsCreating] = React.useState(false)
  const [hasChanges, setHasChanges] = React.useState(false)
  const [isPublishing, setIsPublishing] = React.useState(false)

  // AI state
  const [aiPrompt, setAiPrompt] = React.useState("")
  const [isGenerating, setIsGenerating] = React.useState(false)
  const [availableProviders, setAvailableProviders] = React.useState<AIProvider[]>([])
  const [selectedProvider, setSelectedProvider] = React.useState<AIProvider>("anthropic")
  const [showProviderMenu, setShowProviderMenu] = React.useState(false)
  const [isFigmaConnected, setIsFigmaConnected] = React.useState(false)

  // Fetch AI providers and integrations
  React.useEffect(() => {
    async function fetchData() {
      try {
        const [providersRes, integrationsRes] = await Promise.all([
          fetch("/api/content/generate"),
          fetch(`/api/integrations?teamSlug=${teamSlug}`),
        ])

        if (providersRes.ok) {
          const data = await providersRes.json()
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
      }
    }
    fetchData()
  }, [teamSlug])

  // Fetch pages
  React.useEffect(() => {
    async function fetchPages() {
      try {
        const response = await fetch(`/api/pages?teamSlug=${teamSlug}`)
        if (response.ok) {
          const data = await response.json()
          setPages(data)

          // Select page from URL or first page
          if (pageId) {
            const page = data.find((p: Page) => p.id === pageId)
            if (page) setSelectedPage(page)
          } else if (data.length > 0 && !selectedPage) {
            setSelectedPage(data[0])
            router.replace(`/${teamSlug}/write?page=${data[0].id}`)
          }
        }
      } catch (error) {
        console.error("Failed to fetch pages:", error)
      } finally {
        setIsLoading(false)
      }
    }

    fetchPages()
  }, [teamSlug, pageId, router])

  // Fetch selected page content
  React.useEffect(() => {
    if (!pageId) return

    async function fetchPage() {
      try {
        const response = await fetch(`/api/pages/${pageId}`)
        if (response.ok) {
          const data = await response.json()
          setSelectedPage(data)
        }
      } catch (error) {
        console.error("Failed to fetch page:", error)
      }
    }

    fetchPage()
  }, [pageId])

  async function handleCreatePage() {
    if (!newPageTitle.trim()) return

    setIsCreating(true)
    try {
      const response = await fetch("/api/pages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newPageTitle,
          teamSlug,
        }),
      })

      if (response.ok) {
        const page = await response.json()
        setPages((prev) => [...prev, page])
        setSelectedPage(page)
        setShowNewPageDialog(false)
        setNewPageTitle("")
        router.push(`/${teamSlug}/write?page=${page.id}`)
        toast({
          title: "Page created",
          description: "Your new page is ready to edit",
        })
      }
    } catch (error) {
      console.error("Failed to create page:", error)
      toast({
        title: "Error",
        description: "Failed to create page",
        variant: "destructive",
      })
    } finally {
      setIsCreating(false)
    }
  }

  async function handleSave() {
    if (!selectedPage) return

    setIsSaving(true)
    try {
      const response = await fetch(`/api/pages/${selectedPage.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: selectedPage.title,
          content: selectedPage.content,
        }),
      })

      if (response.ok) {
        setHasChanges(false)
        setPages((prev) =>
          prev.map((p) =>
            p.id === selectedPage.id
              ? { ...p, title: selectedPage.title }
              : p
          )
        )
        toast({
          title: "Saved",
          description: "Your changes have been saved",
        })
      }
    } catch (error) {
      console.error("Failed to save:", error)
      toast({
        title: "Error",
        description: "Failed to save changes",
        variant: "destructive",
      })
    } finally {
      setIsSaving(false)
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

  function selectPage(page: Page) {
    if (hasChanges) {
      if (!confirm("You have unsaved changes. Discard them?")) {
        return
      }
    }
    setSelectedPage(page)
    setHasChanges(false)
    router.push(`/${teamSlug}/write?page=${page.id}`)
  }

  async function handleAiGenerate() {
    if (!aiPrompt.trim() || !selectedPage) return

    setIsGenerating(true)
    try {
      const response = await fetch("/api/content/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamSlug,
          prompt: aiPrompt,
          provider: selectedProvider,
          context: selectedPage.content,
        }),
      })

      if (response.ok) {
        const data = await response.json()
        // Append generated content to existing content
        const newContent = selectedPage.content
          ? `${selectedPage.content}\n\n${data.content}`
          : data.content
        setSelectedPage({ ...selectedPage, content: newContent })
        setHasChanges(true)
        setAiPrompt("")
        toast({
          title: "Content generated",
          description: "AI content has been added to your document.",
        })
      } else {
        const error = await response.json()
        toast({
          title: "Generation failed",
          description: error.error || "Failed to generate content",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Failed to generate content:", error)
      toast({
        title: "Error",
        description: "Failed to generate content",
        variant: "destructive",
      })
    } finally {
      setIsGenerating(false)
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
    <div className="h-[calc(100vh-3.5rem)] flex">
      {/* Left Column - Page List */}
      <aside className="w-[300px] shrink-0 p-4 overflow-y-auto">
        <Button
          onClick={() => setShowNewPageDialog(true)}
          size="sm"
          variant="outline"
          className="w-full mb-4"
        >
          <Plus className="h-3 w-3 mr-1" />
          New Page
        </Button>
        <div className="space-y-1">
          {pages.map((page) => (
            <button
              key={page.id}
              onClick={() => selectPage(page)}
              className={cn(
                "w-full flex items-center gap-2 px-2 py-1.5 rounded text-sm text-left transition-colors",
                selectedPage?.id === page.id
                  ? "bg-blue-50 text-blue-700 font-medium"
                  : "text-muted-foreground hover:bg-muted"
              )}
            >
              <FileText className="h-3 w-3 shrink-0" />
              <span className="truncate">{page.title}</span>
            </button>
          ))}
        </div>
        {pages.length === 0 && (
          <p className="text-xs text-muted-foreground text-center py-4">
            No pages yet
          </p>
        )}
      </aside>

      {/* Center Column - Editor */}
      <div className="flex-1 overflow-y-auto py-8 px-6">
        <div className="max-w-[700px] mx-auto">
          {selectedPage ? (
            <>
              {/* Title Input */}
              <Input
                value={selectedPage.title}
                onChange={(e) => {
                  setSelectedPage({ ...selectedPage, title: e.target.value })
                  setHasChanges(true)
                }}
                className="text-2xl font-semibold border-0 shadow-none px-0 focus-visible:ring-0 mb-4"
                placeholder="Page title"
              />

              {/* Editor Content */}
              <div className="min-h-[500px]">
                <Textarea
                  value={selectedPage.content}
                  onChange={(e) => {
                    setSelectedPage({ ...selectedPage, content: e.target.value })
                    setHasChanges(true)
                  }}
                  placeholder="Start writing your documentation in Markdown..."
                  className="min-h-[500px] w-full font-mono text-base resize-none border-0 focus-visible:ring-0 shadow-none p-0"
                />
              </div>
            </>
          ) : (
            <div className="flex items-center justify-center h-[500px]">
              <div className="text-center">
                <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h2 className="text-xl font-semibold mb-2">No page selected</h2>
                <p className="text-muted-foreground mb-4">
                  Select a page or create a new one
                </p>
                <Button
                  onClick={() => setShowNewPageDialog(true)}
                  variant="outline"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Create Page
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* AI Input Bar - Fixed at bottom center */}
        {selectedPage && availableProviders.length > 0 && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2">
            <div className="flex items-center gap-2 bg-background border rounded-lg shadow-lg p-2">
              <div className="relative">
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

              {/* Figma indicator */}
              {isFigmaConnected && (
                <div className="flex items-center px-1" title="Figma connected">
                  <svg viewBox="0 0 38 57" className="h-4 w-4 text-muted-foreground">
                    <path fill="currentColor" d="M19 28.5a9.5 9.5 0 1 1 19 0 9.5 9.5 0 0 1-19 0z" />
                    <path fill="currentColor" d="M0 47.5A9.5 9.5 0 0 1 9.5 38H19v9.5a9.5 9.5 0 1 1-19 0z" />
                    <path fill="currentColor" d="M19 0v19h9.5a9.5 9.5 0 1 0 0-19H19z" />
                    <path fill="currentColor" d="M0 9.5A9.5 9.5 0 0 0 9.5 19H19V0H9.5A9.5 9.5 0 0 0 0 9.5z" />
                    <path fill="currentColor" d="M0 28.5A9.5 9.5 0 0 0 9.5 38H19V19H9.5A9.5 9.5 0 0 0 0 28.5z" />
                  </svg>
                </div>
              )}

              <input
                type="text"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="Ask AI to write..."
                className="w-64 bg-transparent text-sm outline-none px-2"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault()
                    handleAiGenerate()
                  }
                }}
              />

              <Button
                size="sm"
                onClick={handleAiGenerate}
                disabled={isGenerating || !aiPrompt.trim()}
              >
                {isGenerating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Right Column - Actions */}
      <aside className="w-[300px] shrink-0 p-4">
        <div className="flex items-center justify-end gap-2">
          <Button
            variant="outline"
            onClick={handleSave}
            disabled={isSaving || !hasChanges || !selectedPage}
            size="sm"
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 mr-1 animate-spin" />
            ) : (
              <Save className="h-4 w-4 mr-1" />
            )}
            Save
          </Button>
          <Button
            onClick={handlePublish}
            disabled={isPublishing}
            size="sm"
            className="bg-blue-500 hover:bg-blue-600 text-white"
          >
            {isPublishing ? (
              <Loader2 className="h-4 w-4 mr-1 animate-spin" />
            ) : (
              <Upload className="h-4 w-4 mr-1" />
            )}
            Publish
          </Button>
        </div>
      </aside>

      {/* New Page Dialog */}
      <Dialog open={showNewPageDialog} onOpenChange={setShowNewPageDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create new page</DialogTitle>
            <DialogDescription>
              Give your page a title to get started.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="title">Page title</Label>
              <Input
                id="title"
                value={newPageTitle}
                onChange={(e) => setNewPageTitle(e.target.value)}
                placeholder="Getting Started"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    handleCreatePage()
                  }
                }}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowNewPageDialog(false)}
            >
              Cancel
            </Button>
            <Button onClick={handleCreatePage} disabled={isCreating || !newPageTitle.trim()}>
              {isCreating ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                "Create"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default function WritePage({ params }: WritePageProps) {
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

  return (
    <React.Suspense
      fallback={
        <div className="flex items-center justify-center h-full">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <WritePageContent teamSlug={teamSlug} />
    </React.Suspense>
  )
}
