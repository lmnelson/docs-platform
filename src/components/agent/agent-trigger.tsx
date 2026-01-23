"use client"

import * as React from "react"
import { Bot } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface AgentTriggerProps {
  onClick: () => void
  isOpen: boolean
}

export function AgentTrigger({ onClick, isOpen }: AgentTriggerProps) {
  if (isOpen) return null

  return (
    <Button
      onClick={onClick}
      size="icon"
      className={cn(
        "fixed bottom-4 right-4 z-40 h-12 w-12 rounded-full shadow-lg",
        "bg-primary hover:bg-primary/90 text-primary-foreground"
      )}
    >
      <Bot className="h-5 w-5" />
    </Button>
  )
}
