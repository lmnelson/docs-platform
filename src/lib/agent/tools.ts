// Tool definitions for the autonomous agent

export interface ToolDefinition {
  name: string
  description: string
  input_schema: {
    type: "object"
    properties: Record<string, unknown>
    required?: string[]
  }
}

export const figmaTools: ToolDefinition[] = [
  {
    name: "figma_list_files",
    description: "List recent Figma files accessible to the team. Use this to discover what design files are available.",
    input_schema: {
      type: "object",
      properties: {
        project_id: {
          type: "string",
          description: "Optional project ID to filter files",
        },
      },
    },
  },
  {
    name: "figma_get_file",
    description: "Get details about a Figma file including its structure, components, and styles. Use the file key from a Figma URL (the part after /file/ or /design/).",
    input_schema: {
      type: "object",
      properties: {
        file_key: {
          type: "string",
          description: "The Figma file key (e.g., 'abc123' from figma.com/file/abc123/...)",
        },
      },
      required: ["file_key"],
    },
  },
  {
    name: "figma_get_variables",
    description: "Get design tokens/variables from a Figma file including colors, typography, and spacing values. These are the design system tokens defined in Figma.",
    input_schema: {
      type: "object",
      properties: {
        file_key: {
          type: "string",
          description: "The Figma file key",
        },
      },
      required: ["file_key"],
    },
  },
  {
    name: "figma_get_styles",
    description: "Get published styles (colors, text styles, effects) from a Figma file.",
    input_schema: {
      type: "object",
      properties: {
        file_key: {
          type: "string",
          description: "The Figma file key",
        },
      },
      required: ["file_key"],
    },
  },
]

export const documentTools: ToolDefinition[] = [
  {
    name: "docs_list_pages",
    description: "List all documentation pages. Returns page titles, IDs, and hierarchy.",
    input_schema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "docs_read_page",
    description: "Read the content of a documentation page.",
    input_schema: {
      type: "object",
      properties: {
        page_id: {
          type: "string",
          description: "The page ID to read",
        },
      },
      required: ["page_id"],
    },
  },
  {
    name: "docs_write_page",
    description: "Create or update a documentation page with markdown content.",
    input_schema: {
      type: "object",
      properties: {
        page_id: {
          type: "string",
          description: "The page ID to update (omit to create a new page)",
        },
        title: {
          type: "string",
          description: "The page title",
        },
        content: {
          type: "string",
          description: "The markdown content for the page",
        },
      },
      required: ["title", "content"],
    },
  },
  {
    name: "docs_delete_page",
    description: "Delete a documentation page.",
    input_schema: {
      type: "object",
      properties: {
        page_id: {
          type: "string",
          description: "The page ID to delete",
        },
      },
      required: ["page_id"],
    },
  },
]

export const designTools: ToolDefinition[] = [
  {
    name: "design_get_theme",
    description: "Get the current site theme configuration including colors, typography, and layout settings.",
    input_schema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "design_update_theme",
    description: "Update the site theme. Provide a complete or partial theme configuration to update.",
    input_schema: {
      type: "object",
      properties: {
        theme: {
          type: "object",
          description: "The theme configuration to apply",
          properties: {
            colors: {
              type: "object",
              description: "Color settings (primary, background, foreground, accent, etc.)",
            },
            typography: {
              type: "object",
              description: "Typography settings (fontFamily, codeFontFamily, baseFontSize, lineHeight)",
            },
            layout: {
              type: "object",
              description: "Layout settings (sidebarWidth, contentMaxWidth, spacing)",
            },
            components: {
              type: "object",
              description: "Component settings (borderRadius, codeBlockStyle)",
            },
          },
        },
      },
      required: ["theme"],
    },
  },
]

export const allTools: ToolDefinition[] = [
  ...figmaTools,
  ...documentTools,
  ...designTools,
]
