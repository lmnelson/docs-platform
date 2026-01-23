"use client"

import * as React from "react"
import { useParams } from "next/navigation"
import { AgentPanel } from "./agent-panel"
import { AgentTrigger } from "./agent-trigger"

interface AgentContextValue {
  isOpen: boolean
  open: () => void
  close: () => void
  toggle: () => void
}

const AgentContext = React.createContext<AgentContextValue | null>(null)

export function useAgent() {
  const context = React.useContext(AgentContext)
  if (!context) {
    throw new Error("useAgent must be used within AgentProvider")
  }
  return context
}

export function AgentProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = React.useState(false)
  const params = useParams()
  const teamSlug = params?.teamSlug as string | undefined

  const open = React.useCallback(() => setIsOpen(true), [])
  const close = React.useCallback(() => setIsOpen(false), [])
  const toggle = React.useCallback(() => setIsOpen(prev => !prev), [])

  // Keyboard shortcut: Cmd/Ctrl + K to toggle
  React.useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault()
        toggle()
      }
    }

    document.addEventListener("keydown", handleKeyDown)
    return () => document.removeEventListener("keydown", handleKeyDown)
  }, [toggle])

  return (
    <AgentContext.Provider value={{ isOpen, open, close, toggle }}>
      {children}
      {teamSlug && (
        <>
          <AgentTrigger onClick={open} isOpen={isOpen} />
          <AgentPanel teamSlug={teamSlug} isOpen={isOpen} onClose={close} />
        </>
      )}
    </AgentContext.Provider>
  )
}
