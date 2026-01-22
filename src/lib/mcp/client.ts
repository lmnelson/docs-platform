import { Client } from "@modelcontextprotocol/sdk/client/index.js"
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js"

export interface MCPClientOptions {
  name: string
  command: string
  args?: string[]
  env?: Record<string, string>
}

export class MCPClient {
  private client: Client
  private transport: StdioClientTransport | null = null
  private connected = false

  constructor(private options: MCPClientOptions) {
    this.client = new Client(
      {
        name: options.name,
        version: "1.0.0",
      },
      {
        capabilities: {},
      }
    )
  }

  async connect(): Promise<void> {
    if (this.connected) return

    // Filter out undefined env values
    const filteredEnv = Object.fromEntries(
      Object.entries(process.env).filter((entry): entry is [string, string] => entry[1] !== undefined)
    )

    this.transport = new StdioClientTransport({
      command: this.options.command,
      args: this.options.args,
      env: {
        ...filteredEnv,
        ...this.options.env,
      },
    })

    await this.client.connect(this.transport)
    this.connected = true
  }

  async disconnect(): Promise<void> {
    if (!this.connected) return

    await this.client.close()
    this.connected = false
    this.transport = null
  }

  async callTool(
    name: string,
    args: Record<string, unknown>
  ): Promise<unknown> {
    if (!this.connected) {
      await this.connect()
    }

    const result = await this.client.callTool({ name, arguments: args })
    return result
  }

  async listTools(): Promise<
    Array<{ name: string; description?: string; inputSchema?: unknown }>
  > {
    if (!this.connected) {
      await this.connect()
    }

    const result = await this.client.listTools()
    return result.tools
  }
}

export async function withMCPClient<T>(
  options: MCPClientOptions,
  fn: (client: MCPClient) => Promise<T>
): Promise<T> {
  const client = new MCPClient(options)
  try {
    await client.connect()
    return await fn(client)
  } finally {
    await client.disconnect()
  }
}
