import { generateText, generateTextStream } from "./bedrock"
import { fetchFigmaFile } from "@/lib/mcp/figma"
import { getFileContent } from "@/lib/mcp/github"

const DOCUMENTATION_SYSTEM_PROMPT = `You are an expert technical writer specializing in creating clear, comprehensive documentation. Your task is to generate well-structured documentation content.

Guidelines:
- Use clear, concise language
- Include practical examples where appropriate
- Organize content with proper headings (H2, H3)
- Use bullet points and numbered lists for clarity
- Include code blocks with proper syntax highlighting when showing code
- Write in a professional but approachable tone
- Focus on helping the reader understand and use the subject matter effectively`

export interface GenerateDocsOptions {
  teamId: string
  prompt: string
  context?: {
    figmaFileKey?: string
    githubRepo?: { owner: string; repo: string; path: string }
  }
}

export interface GenerateDocsResult {
  content: string
  sources: Array<{
    type: "figma" | "github" | "prompt"
    name: string
  }>
}

async function gatherContext(
  teamId: string,
  context?: GenerateDocsOptions["context"]
): Promise<{ contextText: string; sources: GenerateDocsResult["sources"] }> {
  const sources: GenerateDocsResult["sources"] = []
  let contextText = ""

  if (!context) {
    return { contextText, sources }
  }

  // Fetch Figma context
  if (context.figmaFileKey) {
    const figmaSpecs = await fetchFigmaFile(teamId, context.figmaFileKey)
    if (figmaSpecs) {
      contextText += `\n\n## Figma Design Context\n`
      contextText += `Design Name: ${figmaSpecs.name}\n\n`

      if (figmaSpecs.components.length > 0) {
        contextText += `### Components\n`
        figmaSpecs.components.forEach((comp) => {
          contextText += `- ${comp.name} (${comp.type})\n`
        })
      }

      if (figmaSpecs.styles.length > 0) {
        contextText += `\n### Styles\n`
        figmaSpecs.styles.forEach((style) => {
          contextText += `- ${style.name}: ${style.type}\n`
        })
      }

      sources.push({
        type: "figma",
        name: figmaSpecs.name,
      })
    }
  }

  // Fetch GitHub context
  if (context.githubRepo) {
    const { owner, repo, path } = context.githubRepo
    const fileContent = await getFileContent(teamId, owner, repo, path)
    if (fileContent) {
      contextText += `\n\n## Code Context\n`
      contextText += `File: ${fileContent.path}\n\n`
      contextText += "```\n" + fileContent.content + "\n```\n"

      sources.push({
        type: "github",
        name: `${owner}/${repo}/${path}`,
      })
    }
  }

  return { contextText, sources }
}

export async function generateDocumentation(
  options: GenerateDocsOptions
): Promise<GenerateDocsResult> {
  const { teamId, prompt, context } = options

  const { contextText, sources } = await gatherContext(teamId, context)

  let fullPrompt = prompt

  if (contextText) {
    fullPrompt = `${prompt}\n\nUse the following context to inform your documentation:\n${contextText}`
  }

  sources.push({ type: "prompt", name: "User prompt" })

  const result = await generateText({
    prompt: fullPrompt,
    systemPrompt: DOCUMENTATION_SYSTEM_PROMPT,
    maxTokens: 4096,
    temperature: 0.7,
  })

  return {
    content: result.content,
    sources,
  }
}

export async function* generateDocumentationStream(
  options: GenerateDocsOptions
): AsyncGenerator<string, GenerateDocsResult["sources"], unknown> {
  const { teamId, prompt, context } = options

  const { contextText, sources } = await gatherContext(teamId, context)

  let fullPrompt = prompt

  if (contextText) {
    fullPrompt = `${prompt}\n\nUse the following context to inform your documentation:\n${contextText}`
  }

  sources.push({ type: "prompt", name: "User prompt" })

  for await (const chunk of generateTextStream({
    prompt: fullPrompt,
    systemPrompt: DOCUMENTATION_SYSTEM_PROMPT,
    maxTokens: 4096,
    temperature: 0.7,
  })) {
    yield chunk
  }

  return sources
}

export async function generateFromFigma(
  teamId: string,
  fileKey: string,
  additionalPrompt?: string
): Promise<GenerateDocsResult> {
  const figmaSpecs = await fetchFigmaFile(teamId, fileKey)

  if (!figmaSpecs) {
    throw new Error("Could not fetch Figma file")
  }

  const prompt = `Generate comprehensive UI documentation for the design "${figmaSpecs.name}".

Include:
1. Overview of the design system/component library
2. Component documentation with:
   - Purpose and use cases
   - Props/variants if applicable
   - Implementation guidelines
3. Style guide documentation
4. Usage examples

${additionalPrompt || ""}`

  return generateDocumentation({
    teamId,
    prompt,
    context: { figmaFileKey: fileKey },
  })
}

export async function generateFromCode(
  teamId: string,
  owner: string,
  repo: string,
  path: string,
  additionalPrompt?: string
): Promise<GenerateDocsResult> {
  const fileContent = await getFileContent(teamId, owner, repo, path)

  if (!fileContent) {
    throw new Error("Could not fetch file content")
  }

  const prompt = `Generate technical documentation for the code in "${path}".

Include:
1. Overview of what the code does
2. API documentation (functions, classes, methods)
3. Usage examples
4. Any important notes or caveats

${additionalPrompt || ""}`

  return generateDocumentation({
    teamId,
    prompt,
    context: { githubRepo: { owner, repo, path } },
  })
}
