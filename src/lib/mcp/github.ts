import { db } from "@/lib/db"
import { decrypt } from "./secrets"
import { withMCPClient } from "./client"

export interface GitHubRepository {
  name: string
  fullName: string
  description?: string
  url: string
  defaultBranch: string
}

export interface GitHubFile {
  path: string
  name: string
  type: "file" | "dir"
  size?: number
}

export interface GitHubFileContent {
  path: string
  content: string
  encoding: string
}

export async function getGitHubAccessToken(
  teamId: string
): Promise<string | null> {
  const integration = await db.integration.findUnique({
    where: {
      teamId_type: {
        teamId,
        type: "GITHUB",
      },
    },
  })

  if (!integration) return null

  const config = integration.config as { encryptedToken?: string }
  if (!config.encryptedToken) return null

  return decrypt(config.encryptedToken)
}

export async function listRepositories(
  teamId: string
): Promise<GitHubRepository[]> {
  const accessToken = await getGitHubAccessToken(teamId)
  if (!accessToken) return []

  try {
    return await withMCPClient(
      {
        name: "github-mcp-client",
        command: "npx",
        args: ["-y", "@modelcontextprotocol/server-github"],
        env: {
          GITHUB_PERSONAL_ACCESS_TOKEN: accessToken,
        },
      },
      async (client) => {
        const result = await client.callTool("list_repositories", {})

        const data = result as {
          content?: Array<{ text?: string }>
        }

        if (data.content?.[0]?.text) {
          const repos = JSON.parse(data.content[0].text)
          return repos.map(
            (r: {
              name: string
              full_name: string
              description?: string
              html_url: string
              default_branch: string
            }) => ({
              name: r.name,
              fullName: r.full_name,
              description: r.description,
              url: r.html_url,
              defaultBranch: r.default_branch,
            })
          )
        }

        return []
      }
    )
  } catch (error) {
    console.error("Error listing GitHub repositories:", error)
    return []
  }
}

export async function getRepositoryContents(
  teamId: string,
  owner: string,
  repo: string,
  path = ""
): Promise<GitHubFile[]> {
  const accessToken = await getGitHubAccessToken(teamId)
  if (!accessToken) return []

  try {
    return await withMCPClient(
      {
        name: "github-mcp-client",
        command: "npx",
        args: ["-y", "@modelcontextprotocol/server-github"],
        env: {
          GITHUB_PERSONAL_ACCESS_TOKEN: accessToken,
        },
      },
      async (client) => {
        const result = await client.callTool("get_file_contents", {
          owner,
          repo,
          path,
        })

        const data = result as {
          content?: Array<{ text?: string }>
        }

        if (data.content?.[0]?.text) {
          const contents = JSON.parse(data.content[0].text)
          if (Array.isArray(contents)) {
            return contents.map(
              (f: { path: string; name: string; type: string; size?: number }) => ({
                path: f.path,
                name: f.name,
                type: f.type === "dir" ? "dir" : "file",
                size: f.size,
              })
            )
          }
        }

        return []
      }
    )
  } catch (error) {
    console.error("Error getting repository contents:", error)
    return []
  }
}

export async function getFileContent(
  teamId: string,
  owner: string,
  repo: string,
  path: string
): Promise<GitHubFileContent | null> {
  const accessToken = await getGitHubAccessToken(teamId)
  if (!accessToken) return null

  try {
    return await withMCPClient(
      {
        name: "github-mcp-client",
        command: "npx",
        args: ["-y", "@modelcontextprotocol/server-github"],
        env: {
          GITHUB_PERSONAL_ACCESS_TOKEN: accessToken,
        },
      },
      async (client) => {
        const result = await client.callTool("get_file_contents", {
          owner,
          repo,
          path,
        })

        const data = result as {
          content?: Array<{ text?: string }>
        }

        if (data.content?.[0]?.text) {
          const fileData = JSON.parse(data.content[0].text)
          if (fileData.content) {
            return {
              path: fileData.path,
              content: Buffer.from(fileData.content, "base64").toString("utf-8"),
              encoding: "utf-8",
            }
          }
        }

        return null
      }
    )
  } catch (error) {
    console.error("Error getting file content:", error)
    return null
  }
}

export async function searchCode(
  teamId: string,
  query: string,
  owner?: string,
  repo?: string
): Promise<Array<{ path: string; repository: string; matches: string[] }>> {
  const accessToken = await getGitHubAccessToken(teamId)
  if (!accessToken) return []

  try {
    return await withMCPClient(
      {
        name: "github-mcp-client",
        command: "npx",
        args: ["-y", "@modelcontextprotocol/server-github"],
        env: {
          GITHUB_PERSONAL_ACCESS_TOKEN: accessToken,
        },
      },
      async (client) => {
        let searchQuery = query
        if (owner && repo) {
          searchQuery += ` repo:${owner}/${repo}`
        }

        const result = await client.callTool("search_code", {
          query: searchQuery,
        })

        const data = result as {
          content?: Array<{ text?: string }>
        }

        if (data.content?.[0]?.text) {
          const searchResults = JSON.parse(data.content[0].text)
          return (searchResults.items || []).map(
            (item: {
              path: string
              repository: { full_name: string }
              text_matches?: Array<{ fragment: string }>
            }) => ({
              path: item.path,
              repository: item.repository.full_name,
              matches: (item.text_matches || []).map((m) => m.fragment),
            })
          )
        }

        return []
      }
    )
  } catch (error) {
    console.error("Error searching code:", error)
    return []
  }
}
