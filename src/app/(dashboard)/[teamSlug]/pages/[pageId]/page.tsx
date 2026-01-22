"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Save, Loader2 } from "lucide-react"
import { MarkdownEditor } from "@/components/editor/MarkdownEditor"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useToast } from "@/hooks/use-toast"

interface PageEditorProps {
  params: Promise<{ teamSlug: string; pageId: string }>
}

export default function PageEditor({ params }: PageEditorProps) {
  const router = useRouter()
  const { toast } = useToast()
  const [resolvedParams, setResolvedParams] = React.useState<{
    teamSlug: string
    pageId: string
  } | null>(null)
  const [page, setPage] = React.useState<{
    id: string
    title: string
    content: string
  } | null>(null)
  const [isLoading, setIsLoading] = React.useState(true)
  const [isSaving, setIsSaving] = React.useState(false)
  const [isGenerating, setIsGenerating] = React.useState(false)
  const [hasChanges, setHasChanges] = React.useState(false)

  React.useEffect(() => {
    params.then(setResolvedParams)
  }, [params])

  React.useEffect(() => {
    if (!resolvedParams) return

    const { pageId } = resolvedParams

    async function fetchPage() {
      try {
        const response = await fetch(`/api/pages/${pageId}`)
        if (response.ok) {
          const data = await response.json()
          setPage(data)
        }
      } catch (error) {
        console.error("Failed to fetch page:", error)
        toast({
          title: "Error",
          description: "Failed to load page",
          variant: "destructive",
        })
      } finally {
        setIsLoading(false)
      }
    }

    fetchPage()
  }, [resolvedParams, toast])

  async function handleSave() {
    if (!page || !resolvedParams) return

    setIsSaving(true)
    try {
      const response = await fetch(`/api/pages/${resolvedParams.pageId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: page.title,
          content: page.content,
        }),
      })

      if (response.ok) {
        setHasChanges(false)
        toast({
          title: "Saved",
          description: "Your changes have been saved",
        })
        router.refresh()
      } else {
        throw new Error("Failed to save")
      }
    } catch (error) {
      console.error("Failed to save page:", error)
      toast({
        title: "Error",
        description: "Failed to save changes",
        variant: "destructive",
      })
    } finally {
      setIsSaving(false)
    }
  }

  async function handleGenerateWithAI() {
    if (!resolvedParams) return

    setIsGenerating(true)
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamSlug: resolvedParams.teamSlug,
          pageId: resolvedParams.pageId,
          prompt: `Generate documentation content for a page titled "${page?.title}". Include an introduction, key concepts, and practical examples.`,
        }),
      })

      if (response.ok) {
        const data = await response.json()
        setPage((prev) =>
          prev ? { ...prev, content: prev.content + "\n\n" + data.content } : prev
        )
        setHasChanges(true)
        toast({
          title: "Generated",
          description: "AI-generated content has been added",
        })
      } else {
        throw new Error("Failed to generate")
      }
    } catch (error) {
      console.error("Failed to generate content:", error)
      toast({
        title: "Error",
        description: "Failed to generate content. Make sure AI is configured.",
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

  if (!page) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-muted-foreground">Page not found</p>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center gap-4 p-4 border-b">
        <Input
          value={page.title}
          onChange={(e) => {
            setPage({ ...page, title: e.target.value })
            setHasChanges(true)
          }}
          className="text-lg font-semibold max-w-md"
          placeholder="Page title"
        />
        <div className="ml-auto flex items-center gap-2">
          {hasChanges && (
            <span className="text-sm text-muted-foreground">Unsaved changes</span>
          )}
          <Button onClick={handleSave} disabled={isSaving || !hasChanges}>
            {isSaving ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            Save
          </Button>
        </div>
      </div>
      <div className="flex-1 overflow-auto p-4">
        <MarkdownEditor
          content={page.content}
          onChange={(content) => {
            setPage({ ...page, content })
            setHasChanges(true)
          }}
          onGenerateWithAI={handleGenerateWithAI}
          isGenerating={isGenerating}
        />
      </div>
    </div>
  )
}
