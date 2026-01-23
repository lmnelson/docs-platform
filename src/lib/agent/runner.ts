// Agent runner - handles the agentic loop with Claude

import Anthropic from "@anthropic-ai/sdk"
import { allTools } from "./tools"
import { executeTool } from "./executor"
import { db } from "@/lib/db"

const anthropic = new Anthropic()

export interface StoredMessage {
  role: "user" | "assistant"
  content: string | Anthropic.ContentBlock[]
  timestamp: number
}

export interface AgentStep {
  type: "thinking" | "tool_call" | "tool_result" | "response"
  content: string
  toolName?: string
  toolInput?: Record<string, unknown>
  toolResult?: unknown
  timestamp: number
}

export interface AgentContext {
  teamId: string
  userId: string
  sessionId?: string
}

export interface AgentRunResult {
  success: boolean
  steps: AgentStep[]
  finalResponse: string
  error?: string
  sessionId: string
}

const SYSTEM_PROMPT = `You are an autonomous agent helping manage a documentation platform. You have access to tools that let you:

1. **Explore Figma** - List files, get file details, fetch design tokens/variables, and get styles
2. **Manage Documentation** - List, read, create, update, and delete documentation pages
3. **Update Design** - Get and update the site's theme (colors, typography, layout)

When given a task:
1. First understand what's needed by exploring the current state (list pages, check Figma files, etc.)
2. Plan your approach
3. Execute step by step, using tools as needed
4. Verify your work by reading back what you created/updated

Be thorough but efficient. When documenting design systems from Figma:
- Fetch the actual tokens/variables and styles
- Create well-structured markdown documentation
- Include actual color values, typography specs, spacing scales
- Organize content logically (colors page, typography page, etc.)

When updating themes:
- Reference actual Figma values when available
- Maintain WCAG AA contrast ratios
- Apply changes as draft themes so the user can preview before publishing

Always explain what you're doing and why. If you encounter errors, try to work around them or explain what went wrong.`

export async function runAgent(
  prompt: string,
  ctx: AgentContext,
  onStep?: (step: AgentStep) => void,
  maxIterations = 20
): Promise<AgentRunResult> {
  const steps: AgentStep[] = []

  // Load or create session
  let session = ctx.sessionId
    ? await db.agentSession.findUnique({ where: { id: ctx.sessionId } })
    : null

  if (!session) {
    session = await db.agentSession.create({
      data: {
        teamId: ctx.teamId,
        title: prompt.slice(0, 100),
        messages: [],
      },
    })
  }

  // Build messages from session history
  const storedMessages = (session.messages as unknown as StoredMessage[]) || []
  const messages: Anthropic.MessageParam[] = storedMessages.map((m) => ({
    role: m.role,
    content: m.content,
  }))

  // Add new user message
  messages.push({ role: "user", content: prompt })

  const addStep = (step: AgentStep) => {
    steps.push(step)
    onStep?.(step)
  }

  try {
    for (let i = 0; i < maxIterations; i++) {
      // Call Claude with tools
      const response = await anthropic.messages.create({
        model: "claude-sonnet-4-20250514",
        max_tokens: 4096,
        system: SYSTEM_PROMPT,
        tools: allTools.map((t) => ({
          name: t.name,
          description: t.description,
          input_schema: t.input_schema as Anthropic.Tool["input_schema"],
        })),
        messages,
      })

      // Process response content blocks
      const assistantContent: Anthropic.ContentBlock[] = []
      let hasToolUse = false

      for (const block of response.content) {
        assistantContent.push(block)

        if (block.type === "text") {
          addStep({
            type: "thinking",
            content: block.text,
            timestamp: Date.now(),
          })
        } else if (block.type === "tool_use") {
          hasToolUse = true
          addStep({
            type: "tool_call",
            content: `Calling ${block.name}`,
            toolName: block.name,
            toolInput: block.input as Record<string, unknown>,
            timestamp: Date.now(),
          })
        }
      }

      // Add assistant message to history
      messages.push({ role: "assistant", content: assistantContent })

      // If no tool use, we're done
      if (!hasToolUse || response.stop_reason === "end_turn") {
        const textContent = response.content
          .filter((b: Anthropic.ContentBlock): b is Anthropic.TextBlock => b.type === "text")
          .map((b: Anthropic.TextBlock) => b.text)
          .join("\n")

        addStep({
          type: "response",
          content: textContent,
          timestamp: Date.now(),
        })

        // Save session with updated messages
        const newStoredMessages: StoredMessage[] = [
          ...storedMessages,
          { role: "user", content: prompt, timestamp: Date.now() },
          { role: "assistant", content: textContent, timestamp: Date.now() },
        ]
        await db.agentSession.update({
          where: { id: session.id },
          data: { messages: newStoredMessages as unknown as object },
        })

        return {
          success: true,
          steps,
          finalResponse: textContent,
          sessionId: session.id,
        }
      }

      // Execute tool calls
      const toolResults: Anthropic.ToolResultBlockParam[] = []

      for (const block of response.content) {
        if (block.type === "tool_use") {
          const result = await executeTool(
            block.name,
            block.input as Record<string, unknown>,
            ctx
          )

          const resultContent = result.success
            ? JSON.stringify(result.result, null, 2)
            : `Error: ${result.error}`

          addStep({
            type: "tool_result",
            content: resultContent,
            toolName: block.name,
            toolResult: result.success ? result.result : result.error,
            timestamp: Date.now(),
          })

          toolResults.push({
            type: "tool_result",
            tool_use_id: block.id,
            content: resultContent,
            is_error: !result.success,
          })
        }
      }

      // Add tool results to messages
      messages.push({ role: "user", content: toolResults })
    }

    // Max iterations reached
    return {
      success: false,
      steps,
      finalResponse: "Agent reached maximum iterations without completing the task.",
      error: "Max iterations reached",
      sessionId: session.id,
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error)
    addStep({
      type: "response",
      content: `Error: ${errorMessage}`,
      timestamp: Date.now(),
    })

    return {
      success: false,
      steps,
      finalResponse: `Agent encountered an error: ${errorMessage}`,
      error: errorMessage,
      sessionId: session.id,
    }
  }
}
