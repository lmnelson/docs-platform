"use client"

import * as React from "react"
import { Loader2, Send, Bot, Wrench, MessageSquare, CheckCircle, AlertCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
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
}

function AgentPageContent({ teamSlug }: { teamSlug: string }) {
  const { toast } = useToast()

  const [prompt, setPrompt] = React.useState("")
  const [isRunning, setIsRunning] = React.useState(false)
  const [result, setResult] = React.useState<AgentResult | null>(null)
  const stepsEndRef = React.useRef<HTMLDivElement>(null)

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
        }),
      })

      if (response.ok) {
        const data = await response.json()
        setResult(data)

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

  function getStepIcon(type: AgentStep["type"]) {
    switch (type) {
      case "thinking":
        return <MessageSquare className="h-4 w-4 text-blue-500" />
      case "tool_call":
        return <Wrench className="h-4 w-4 text-amber-500" />
      case "tool_result":
        return <CheckCircle className="h-4 w-4 text-green-500" />
      case "response":
        return <Bot className="h-4 w-4 text-purple-500" />
    }
  }

  function getStepLabel(step: AgentStep) {
    switch (step.type) {
      case "thinking":
        return "Thinking"
      case "tool_call":
        return `Tool: ${step.toolName}`
      case "tool_result":
        return `Result: ${step.toolName}`
      case "response":
        return "Response"
    }
  }

  return (
    <div className="h-[calc(100vh-3.5rem)] flex flex-col">
      {/* Header */}
      <div className="border-b p-4 bg-muted/30">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-lg font-semibold flex items-center gap-2">
            <Bot className="h-5 w-5" />
            Agent Mode
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Give Claude a task and it will autonomously explore Figma, write documentation, and update designs.
          </p>
        </div>
      </div>

      {/* Steps Display */}
      <div className="flex-1 overflow-y-auto p-4">
        <div className="max-w-4xl mx-auto space-y-3">
          {result?.steps.map((step, i) => (
            <div
              key={i}
              className={cn(
                "rounded-lg border p-4",
                step.type === "response" && "bg-purple-50 border-purple-200",
                step.type === "tool_call" && "bg-amber-50 border-amber-200",
                step.type === "tool_result" && "bg-green-50 border-green-200",
                step.type === "thinking" && "bg-blue-50 border-blue-200"
              )}
            >
              <div className="flex items-center gap-2 mb-2">
                {getStepIcon(step.type)}
                <span className="text-sm font-medium">{getStepLabel(step)}</span>
              </div>

              {step.type === "tool_call" && step.toolInput && (
                <pre className="text-xs bg-white/50 rounded p-2 overflow-x-auto mb-2">
                  {JSON.stringify(step.toolInput, null, 2)}
                </pre>
              )}

              <div className="text-sm whitespace-pre-wrap">
                {step.content.length > 2000
                  ? step.content.slice(0, 2000) + "..."
                  : step.content}
              </div>
            </div>
          ))}

          {isRunning && (
            <div className="flex items-center gap-2 text-muted-foreground p-4">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Agent is working...</span>
            </div>
          )}

          {result && !isRunning && (
            <div
              className={cn(
                "rounded-lg border p-4",
                result.success
                  ? "bg-green-50 border-green-200"
                  : "bg-red-50 border-red-200"
              )}
            >
              <div className="flex items-center gap-2">
                {result.success ? (
                  <CheckCircle className="h-5 w-5 text-green-600" />
                ) : (
                  <AlertCircle className="h-5 w-5 text-red-600" />
                )}
                <span className="font-medium">
                  {result.success ? "Task completed" : "Task failed"}
                </span>
              </div>
              {result.error && (
                <p className="text-sm text-red-600 mt-1">{result.error}</p>
              )}
            </div>
          )}

          <div ref={stepsEndRef} />
        </div>
      </div>

      {/* Input Area */}
      <div className="border-t p-4 bg-background">
        <div className="max-w-4xl mx-auto">
          <div className="flex gap-2">
            <Textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe what you want the agent to do... (e.g., 'Document the design system from my Figma file abc123' or 'Create a theme based on the colors in my Figma')"
              className="min-h-[80px] resize-none"
              onKeyDown={(e) => {
                if (e.key === "Enter" && e.metaKey) {
                  e.preventDefault()
                  handleSubmit()
                }
              }}
            />
            <Button
              onClick={handleSubmit}
              disabled={isRunning || !prompt.trim()}
              className="self-end"
            >
              {isRunning ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            Press ⌘+Enter to submit
          </p>
        </div>
      </div>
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
