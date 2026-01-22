"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  ChevronRight,
  ChevronDown,
  FileText,
  Plus,
  MoreHorizontal,
  Trash2,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

type Page = {
  id: string
  title: string
  slug: string
  parentId: string | null
  order: number
}

interface PageTreeProps {
  pages: Page[]
  teamSlug: string
  userRole: "ADMIN" | "EDITOR"
}

interface TreeNode extends Page {
  children: TreeNode[]
}

function buildTree(pages: Page[]): TreeNode[] {
  const map = new Map<string, TreeNode>()
  const roots: TreeNode[] = []

  pages.forEach((page) => {
    map.set(page.id, { ...page, children: [] })
  })

  pages.forEach((page) => {
    const node = map.get(page.id)!
    if (page.parentId) {
      const parent = map.get(page.parentId)
      if (parent) {
        parent.children.push(node)
      }
    } else {
      roots.push(node)
    }
  })

  const sortNodes = (nodes: TreeNode[]) => {
    nodes.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title))
    nodes.forEach((node) => sortNodes(node.children))
  }

  sortNodes(roots)
  return roots
}

export function PageTree({ pages, teamSlug, userRole: _userRole }: PageTreeProps) {
  const router = useRouter()
  const pathname = usePathname()
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set())
  const [showNewPageDialog, setShowNewPageDialog] = React.useState(false)
  const [newPageParentId, setNewPageParentId] = React.useState<string | null>(null)
  const [isLoading, setIsLoading] = React.useState(false)

  const tree = React.useMemo(() => buildTree(pages), [pages])

  const toggleExpanded = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  async function handleCreatePage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setIsLoading(true)

    const formData = new FormData(event.currentTarget)
    const title = formData.get("title") as string

    try {
      const response = await fetch("/api/pages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          teamSlug,
          parentId: newPageParentId,
        }),
      })

      if (response.ok) {
        const page = await response.json()
        setShowNewPageDialog(false)
        setNewPageParentId(null)
        router.push(`/${teamSlug}/pages/${page.id}`)
        router.refresh()
      }
    } catch (error) {
      console.error("Failed to create page:", error)
    } finally {
      setIsLoading(false)
    }
  }

  async function handleDeletePage(pageId: string) {
    if (!confirm("Are you sure you want to delete this page?")) {
      return
    }

    try {
      const response = await fetch(`/api/pages/${pageId}`, {
        method: "DELETE",
      })

      if (response.ok) {
        router.refresh()
      }
    } catch (error) {
      console.error("Failed to delete page:", error)
    }
  }

  function openNewPageDialog(parentId: string | null = null) {
    setNewPageParentId(parentId)
    setShowNewPageDialog(true)
  }

  function renderNode(node: TreeNode, depth = 0) {
    const hasChildren = node.children.length > 0
    const isExpanded = expanded.has(node.id)
    const isActive = pathname === `/${teamSlug}/pages/${node.id}`

    return (
      <div key={node.id}>
        <div
          className={cn(
            "group flex items-center gap-1 rounded-md px-2 py-1.5 text-sm hover:bg-accent",
            isActive && "bg-accent"
          )}
          style={{ paddingLeft: `${depth * 12 + 8}px` }}
        >
          <button
            onClick={() => toggleExpanded(node.id)}
            className={cn(
              "h-4 w-4 shrink-0",
              !hasChildren && "invisible"
            )}
          >
            {hasChildren &&
              (isExpanded ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              ))}
          </button>
          <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
          <Link
            href={`/${teamSlug}/pages/${node.id}`}
            className="flex-1 truncate"
          >
            {node.title}
          </Link>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 opacity-0 group-hover:opacity-100"
              >
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => openNewPageDialog(node.id)}>
                <Plus className="mr-2 h-4 w-4" />
                Add subpage
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => handleDeletePage(node.id)}
                className="text-destructive"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {hasChildren && isExpanded && (
          <div>
            {node.children.map((child) => renderNode(child, depth + 1))}
          </div>
        )}
      </div>
    )
  }

  return (
    <>
      <div className="space-y-1">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold uppercase text-muted-foreground">
            Pages
          </span>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={() => openNewPageDialog(null)}
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        {tree.length === 0 ? (
          <p className="text-sm text-muted-foreground px-2">
            No pages yet. Create your first page.
          </p>
        ) : (
          tree.map((node) => renderNode(node))
        )}
      </div>

      <Dialog open={showNewPageDialog} onOpenChange={setShowNewPageDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create new page</DialogTitle>
            <DialogDescription>
              Add a new documentation page{" "}
              {newPageParentId ? "under the selected page" : "to your team"}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreatePage}>
            <div className="space-y-4 py-2 pb-4">
              <div className="space-y-2">
                <Label htmlFor="title">Page title</Label>
                <Input
                  id="title"
                  name="title"
                  placeholder="Getting Started"
                  required
                  disabled={isLoading}
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowNewPageDialog(false)}
                disabled={isLoading}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isLoading}>
                {isLoading ? "Creating..." : "Create"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
