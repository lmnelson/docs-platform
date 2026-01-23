"use client"

import * as React from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Plus, FileText, Save, Loader2, Upload } from "lucide-react"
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
      <aside className="w-[250px] shrink-0 border-r p-4 overflow-y-auto">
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
                  ? "bg-primary/10 text-primary font-medium"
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
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto py-8 px-6">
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
              <Textarea
                value={selectedPage.content}
                onChange={(e) => {
                  setSelectedPage({ ...selectedPage, content: e.target.value })
                  setHasChanges(true)
                }}
                placeholder="Start writing your documentation in Markdown..."
                className="min-h-[500px] w-full font-mono text-sm resize-none border-0 focus-visible:ring-0 shadow-none p-0"
              />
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
      </div>

      {/* Right Column - Actions */}
      <aside className="w-[200px] shrink-0 border-l p-4">
        <div className="flex flex-col gap-2">
          <Button
            variant="outline"
            onClick={handleSave}
            disabled={isSaving || !hasChanges || !selectedPage}
            className="w-full"
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Save className="h-4 w-4 mr-2" />
            )}
            Save
          </Button>
          <Button
            onClick={handlePublish}
            disabled={isPublishing}
            className="w-full"
          >
            {isPublishing ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Upload className="h-4 w-4 mr-2" />
            )}
            Publish
          </Button>
        </div>
        <p className="text-xs text-muted-foreground mt-4">
          Press <kbd className="px-1 py-0.5 bg-muted rounded text-[10px]">Cmd+K</kbd> to open the AI agent
        </p>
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
