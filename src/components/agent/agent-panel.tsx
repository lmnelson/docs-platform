"use client"

import * as React from "react"
import { Loader2, Send, Bot, Wrench, MessageSquare, CheckCircle, AlertCircle, X, Minimize2, Maximize2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import { cn } from "@/lib/utils"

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

interface AgentPanelProps {
  teamSlug: string
  isOpen: boolean
  onClose: () => void
}

export function AgentPanel({ teamSlug, isOpen, onClose }: AgentPanelProps) {
  const { toast } = useToast()

  const [prompt, setPrompt] = React.useState("")
  const [isRunning, setIsRunning] = React.useState(false)
  const [messages, setMessages] = React.useState<Array<{ role: "user" | "assistant"; content: string; steps?: AgentStep[] }>>([])
  const [currentSessionId, setCurrentSessionId] = React.useState<string | null>(null)
  const [isExpanded, setIsExpanded] = React.useState(false)
  const messagesEndRef = React.useRef<HTMLDivElement>(null)
  const textareaRef = React.useRef<HTMLTextAreaElement>(null)

  // Auto-resize textarea
  React.useEffect(() => {
    const textarea = textareaRef.current
    if (textarea) {
      textarea.style.height = 'auto'
      textarea.style.height = `${Math.min(textarea.scrollHeight, 120)}px`
    }
  }, [prompt])

  // Scroll to bottom when messages change
  React.useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  // Focus textarea when panel opens
  React.useEffect(() => {
    if (isOpen) {
      setTimeout(() => textareaRef.current?.focus(), 100)
    }
  }, [isOpen])

  async function handleSubmit() {
    if (!prompt.trim() || isRunning) return

    const userMessage = prompt
    setPrompt("")
    setMessages(prev => [...prev, { role: "user", content: userMessage }])
    setIsRunning(true)

    try {
      const response = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamSlug,
          prompt: userMessage,
          sessionId: currentSessionId,
        }),
      })

      if (response.ok) {
        const data: AgentResult = await response.json()
        setCurrentSessionId(data.sessionId)

        // Add assistant response
        setMessages(prev => [...prev, {
          role: "assistant",
          content: data.finalResponse || (data.success ? "Done!" : data.error || "Something went wrong"),
          steps: data.steps,
        }])

        if (!data.success && data.error) {
          toast({
            title: "Agent stopped",
            description: data.error,
            variant: "destructive",
          })
        }
      } else {
        const error = await response.json()
        setMessages(prev => [...prev, {
          role: "assistant",
          content: error.error || "Something went wrong",
        }])
        toast({
          title: "Agent failed",
          description: error.error || "Something went wrong",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Agent error:", error)
      setMessages(prev => [...prev, {
        role: "assistant",
        content: "Failed to connect to agent",
      }])
      toast({
        title: "Error",
        description: "Failed to run agent",
        variant: "destructive",
      })
    } finally {
      setIsRunning(false)
    }
  }

  function startNewChat() {
    setCurrentSessionId(null)
    setMessages([])
  }

  function getStepIcon(type: AgentStep["type"]) {
    switch (type) {
      case "thinking":
        return <MessageSquare className="h-3 w-3" />
      case "tool_call":
        return <Wrench className="h-3 w-3" />
      case "tool_result":
        return <CheckCircle className="h-3 w-3" />
      case "response":
        return <Bot className="h-3 w-3" />
    }
  }

  if (!isOpen) return null

  return (
    <div
      className={cn(
        "fixed z-50 bg-background border rounded-lg shadow-2xl flex flex-col transition-all duration-200",
        isExpanded
          ? "inset-4"
          : "bottom-4 right-4 w-[420px] h-[600px] max-h-[80vh]"
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b bg-muted/30">
        <div className="flex items-center gap-2">
          <Bot className="h-5 w-5" />
          <span className="font-medium">Agent</span>
          {currentSessionId && (
            <button
              onClick={startNewChat}
              className="text-xs text-muted-foreground hover:text-foreground ml-2"
            >
              New chat
            </button>
          )}
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={() => setIsExpanded(!isExpanded)}
          >
            {isExpanded ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={onClose}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <Bot className="h-10 w-10 text-muted-foreground mb-3" />
            <p className="text-sm text-muted-foreground mb-1">
              Ask the agent to help with your docs
            </p>
            <p className="text-xs text-muted-foreground">
              It can explore Figma, write content, update themes, and build layouts
            </p>
          </div>
        ) : (
          messages.map((message, i) => (
            <div
              key={i}
              className={cn(
                "flex flex-col",
                message.role === "user" ? "items-end" : "items-start"
              )}
            >
              {message.role === "user" ? (
                <div className="bg-primary text-primary-foreground rounded-lg px-3 py-2 max-w-[85%]">
                  <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                </div>
              ) : (
                <div className="bg-muted rounded-lg px-3 py-2 max-w-[85%]">
                  {/* Show steps if available */}
                  {message.steps && message.steps.length > 0 && (
                    <details className="mb-2">
                      <summary className="text-xs text-muted-foreground cursor-pointer hover:text-foreground">
                        {message.steps.filter(s => s.type === "tool_call").length} tool calls
                      </summary>
                      <div className="mt-2 space-y-1 text-xs">
                        {message.steps.filter(s => s.type === "tool_call").map((step, j) => (
                          <div key={j} className="flex items-center gap-1 text-muted-foreground">
                            {getStepIcon(step.type)}
                            <span>{step.toolName}</span>
                          </div>
                        ))}
                      </div>
                    </details>
                  )}
                  <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                </div>
              )}
            </div>
          ))
        )}

        {isRunning && (
          <div className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span className="text-sm">Working...</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-3 border-t">
        <div className="flex items-start gap-2">
          <textarea
            ref={textareaRef}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Ask the agent..."
            className="flex-1 bg-muted rounded-lg px-3 py-2 text-sm outline-none resize-none min-h-[40px] max-h-[120px]"
            rows={1}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault()
                handleSubmit()
              }
            }}
          />
          <Button
            size="icon"
            onClick={handleSubmit}
            disabled={isRunning || !prompt.trim()}
            className="h-10 w-10 shrink-0"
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
  )
}
