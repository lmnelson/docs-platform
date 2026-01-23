"use client"

import * as React from "react"
import { Loader2, Send, Bot, Wrench, MessageSquare, CheckCircle, AlertCircle, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import { cn } from "@/lib/utils"

interface AgentPageProps {
  params: Promise<{ teamSlug: string }>
}

interface AgentStep {
  type: "thinking" | "tool_call" | "tool_result" | "response"
  content: string
  toolName?: string
  toolInput?: Record<string, unknown>
  toolResult?: unknown
  timestamp: number
}

interface AgentResult {
  success: boolean
  steps: AgentStep[]
  finalResponse: string
  error?: string
  sessionId: string
}

interface AgentSession {
  id: string
  title: string | null
  createdAt: string
  updatedAt: string
}

function AgentPageContent({ teamSlug }: { teamSlug: string }) {
  const { toast } = useToast()

  const [prompt, setPrompt] = React.useState("")
  const [isRunning, setIsRunning] = React.useState(false)
  const [result, setResult] = React.useState<AgentResult | null>(null)
  const [sessions, setSessions] = React.useState<AgentSession[]>([])
  const [currentSessionId, setCurrentSessionId] = React.useState<string | null>(null)
  const [isLoadingSessions, setIsLoadingSessions] = React.useState(true)
  const stepsEndRef = React.useRef<HTMLDivElement>(null)
  const textareaRef = React.useRef<HTMLTextAreaElement>(null)

  // Auto-resize textarea
  React.useEffect(() => {
    const textarea = textareaRef.current
    if (textarea) {
      textarea.style.height = 'auto'
      textarea.style.height = `${Math.min(textarea.scrollHeight, 200)}px`
    }
  }, [prompt])

  // Load sessions on mount
  React.useEffect(() => {
    async function loadSessions() {
      try {
        const response = await fetch(`/api/agent?teamSlug=${teamSlug}`)
        if (response.ok) {
          const data = await response.json()
          setSessions(data.sessions || [])
        }
      } catch (error) {
        console.error("Failed to load sessions:", error)
      } finally {
        setIsLoadingSessions(false)
      }
    }
    loadSessions()
  }, [teamSlug])

  React.useEffect(() => {
    stepsEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [result?.steps.length])

  async function handleSubmit() {
    if (!prompt.trim() || isRunning) return

    setIsRunning(true)
    setResult(null)

    try {
      const response = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamSlug,
          prompt,
          sessionId: currentSessionId,
        }),
      })

      if (response.ok) {
        const data = await response.json()
        setResult(data)
        setCurrentSessionId(data.sessionId)

        // Update sessions list
        const existingIndex = sessions.findIndex(s => s.id === data.sessionId)
        if (existingIndex === -1) {
          setSessions(prev => [{
            id: data.sessionId,
            title: prompt.slice(0, 100),
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          }, ...prev])
        } else {
          setSessions(prev => {
            const updated = [...prev]
            updated[existingIndex] = { ...updated[existingIndex], updatedAt: new Date().toISOString() }
            return [updated[existingIndex], ...updated.filter((_, i) => i !== existingIndex)]
          })
        }

        setPrompt("")

        if (data.success) {
          toast({
            title: "Agent completed",
            description: "Task finished successfully",
          })
        } else {
          toast({
            title: "Agent stopped",
            description: data.error || "Task did not complete",
            variant: "destructive",
          })
        }
      } else {
        const error = await response.json()
        toast({
          title: "Agent failed",
          description: error.error || "Something went wrong",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Agent error:", error)
      toast({
        title: "Error",
        description: "Failed to run agent",
        variant: "destructive",
      })
    } finally {
      setIsRunning(false)
    }
  }

  function startNewSession() {
    setCurrentSessionId(null)
    setResult(null)
    setPrompt("")
  }

  function getStepIcon(type: AgentStep["type"]) {
    switch (type) {
      case "thinking":
        return <MessageSquare className="h-3 w-3 shrink-0" />
      case "tool_call":
        return <Wrench className="h-3 w-3 shrink-0" />
      case "tool_result":
        return <CheckCircle className="h-3 w-3 shrink-0" />
      case "response":
        return <Bot className="h-3 w-3 shrink-0" />
    }
  }

  function getStepLabel(step: AgentStep) {
    switch (step.type) {
      case "thinking":
        return "Thinking"
      case "tool_call":
        return step.toolName
      case "tool_result":
        return `${step.toolName} result`
      case "response":
        return "Response"
    }
  }

  if (isLoadingSessions) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="h-[calc(100vh-3.5rem)] flex">
      {/* Left Column - Session List */}
      <aside className="w-[300px] shrink-0 p-4 overflow-y-auto">
        <Button
          onClick={startNewSession}
          size="sm"
          variant="outline"
          className="w-full mb-4"
        >
          <Plus className="h-3 w-3 mr-1" />
          New Chat
        </Button>
        <div className="space-y-1">
          {sessions.map((session) => (
            <button
              key={session.id}
              onClick={() => {
                setCurrentSessionId(session.id)
                setResult(null)
              }}
              className={cn(
                "w-full flex items-center gap-2 px-2 py-1.5 rounded text-sm text-left transition-colors",
                currentSessionId === session.id
                  ? "bg-blue-50 text-blue-700 font-medium"
                  : "text-muted-foreground hover:bg-muted"
              )}
            >
              <Bot className="h-3 w-3 shrink-0" />
              <span className="truncate">{session.title || "Untitled"}</span>
            </button>
          ))}
        </div>
        {sessions.length === 0 && (
          <p className="text-xs text-muted-foreground text-center py-4">
            No conversations yet
          </p>
        )}
      </aside>

      {/* Center Column - Chat */}
      <div className="flex-1 overflow-y-auto py-8 px-6">
        <div className="max-w-[700px] mx-auto">
          {result?.steps && result.steps.length > 0 ? (
            <div className="space-y-4">
              {result.steps.map((step, i) => (
                <div key={i} className="group">
                  <div className="flex items-center gap-2 mb-1">
                    {getStepIcon(step.type)}
                    <span className="text-xs font-medium text-muted-foreground">
                      {getStepLabel(step)}
                    </span>
                  </div>

                  {step.type === "tool_call" && step.toolInput && (
                    <pre className="text-xs bg-muted rounded p-2 overflow-x-auto mb-2 text-muted-foreground">
                      {JSON.stringify(step.toolInput, null, 2)}
                    </pre>
                  )}

                  <div className={cn(
                    "text-sm whitespace-pre-wrap",
                    step.type === "response" && "text-foreground",
                    step.type === "thinking" && "text-muted-foreground",
                    step.type === "tool_result" && "text-xs text-muted-foreground bg-muted rounded p-2 overflow-x-auto"
                  )}>
                    {step.content.length > 2000 && step.type === "tool_result"
                      ? step.content.slice(0, 2000) + "..."
                      : step.content}
                  </div>
                </div>
              ))}

              {result && !isRunning && (
                <div className="flex items-center gap-2 pt-4 border-t">
                  {result.success ? (
                    <CheckCircle className="h-4 w-4 text-green-500" />
                  ) : (
                    <AlertCircle className="h-4 w-4 text-red-500" />
                  )}
                  <span className="text-sm text-muted-foreground">
                    {result.success ? "Completed" : result.error || "Failed"}
                  </span>
                </div>
              )}

              <div ref={stepsEndRef} />
            </div>
          ) : (
            <div className="flex items-center justify-center h-[500px]">
              <div className="text-center">
                <Bot className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h2 className="text-xl font-semibold mb-2">
                  {currentSessionId ? "Continue the conversation" : "Start a new task"}
                </h2>
                <p className="text-muted-foreground mb-4 max-w-md">
                  Ask the agent to explore Figma, write documentation, or update your site's design theme.
                </p>
              </div>
            </div>
          )}

          {isRunning && (
            <div className="flex items-center gap-2 text-muted-foreground py-4">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span className="text-sm">Agent is working...</span>
            </div>
          )}
        </div>

        {/* AI Input Bar - Fixed at bottom center */}
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2">
          <div className="flex items-start gap-2 bg-background border rounded-lg shadow-lg p-2">
            <textarea
              ref={textareaRef}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask the agent to do something..."
              className="w-[500px] bg-transparent text-sm outline-none px-2 resize-none min-h-[36px] max-h-[200px] py-2"
              rows={1}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault()
                  handleSubmit()
                }
              }}
            />
            <Button
              size="sm"
              onClick={handleSubmit}
              disabled={isRunning || !prompt.trim()}
              className="mt-1"
            >
              {isRunning ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>
      </div>

      {/* Right Column - Info */}
      <aside className="w-[300px] shrink-0 p-4">
        <div className="text-sm text-muted-foreground space-y-4">
          <div>
            <h3 className="font-medium text-foreground mb-1">Available Tools</h3>
            <ul className="text-xs space-y-1">
              <li>• Explore Figma files & tokens</li>
              <li>• Read & write documentation</li>
              <li>• Update site theme</li>
            </ul>
          </div>
          <div>
            <h3 className="font-medium text-foreground mb-1">Example prompts</h3>
            <ul className="text-xs space-y-1">
              <li>"Document the colors from figma.com/file/abc123"</li>
              <li>"List all my documentation pages"</li>
              <li>"Create a dark theme for the site"</li>
            </ul>
          </div>
        </div>
      </aside>
    </div>
  )
}

export default function AgentPage({ params }: AgentPageProps) {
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

  return <AgentPageContent teamSlug={teamSlug} />
}
