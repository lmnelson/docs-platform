import {
  BedrockRuntimeClient,
  InvokeModelCommand,
  InvokeModelWithResponseStreamCommand,
} from "@aws-sdk/client-bedrock-runtime"

const bedrockClient = new BedrockRuntimeClient({
  region: process.env.AWS_REGION || "us-east-1",
})

const modelId =
  process.env.AWS_BEDROCK_MODEL_ID || "anthropic.claude-3-5-sonnet-20241022-v2:0"

export interface GenerateOptions {
  prompt: string
  systemPrompt?: string
  maxTokens?: number
  temperature?: number
}

export interface GenerateResult {
  content: string
  usage: {
    inputTokens: number
    outputTokens: number
  }
}

export async function generateText(
  options: GenerateOptions
): Promise<GenerateResult> {
  const { prompt, systemPrompt, maxTokens = 4096, temperature = 0.7 } = options

  const messages = [
    {
      role: "user",
      content: prompt,
    },
  ]

  const body = JSON.stringify({
    anthropic_version: "bedrock-2023-05-31",
    max_tokens: maxTokens,
    temperature,
    system: systemPrompt,
    messages,
  })

  const command = new InvokeModelCommand({
    modelId,
    contentType: "application/json",
    accept: "application/json",
    body: new TextEncoder().encode(body),
  })

  const response = await bedrockClient.send(command)
  const responseBody = JSON.parse(new TextDecoder().decode(response.body))

  return {
    content: responseBody.content[0].text,
    usage: {
      inputTokens: responseBody.usage.input_tokens,
      outputTokens: responseBody.usage.output_tokens,
    },
  }
}

export async function* generateTextStream(
  options: GenerateOptions
): AsyncGenerator<string, void, unknown> {
  const { prompt, systemPrompt, maxTokens = 4096, temperature = 0.7 } = options

  const messages = [
    {
      role: "user",
      content: prompt,
    },
  ]

  const body = JSON.stringify({
    anthropic_version: "bedrock-2023-05-31",
    max_tokens: maxTokens,
    temperature,
    system: systemPrompt,
    messages,
  })

  const command = new InvokeModelWithResponseStreamCommand({
    modelId,
    contentType: "application/json",
    accept: "application/json",
    body: new TextEncoder().encode(body),
  })

  const response = await bedrockClient.send(command)

  if (response.body) {
    for await (const event of response.body) {
      if (event.chunk?.bytes) {
        const chunk = JSON.parse(new TextDecoder().decode(event.chunk.bytes))
        if (chunk.type === "content_block_delta" && chunk.delta?.text) {
          yield chunk.delta.text
        }
      }
    }
  }
}
