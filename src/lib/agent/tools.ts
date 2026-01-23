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
    description: "List Figma files in a specific project. Requires a project_id. If you don't have a project_id, ask the user for a Figma file URL instead and use figma_get_file with the file key.",
    input_schema: {
      type: "object",
      properties: {
        project_id: {
          type: "string",
          description: "The Figma project ID (required)",
        },
      },
      required: ["project_id"],
    },
  },
  {
    name: "figma_extract_file_key",
    description: "Extract a file key from a Figma URL. Use this when the user provides a Figma URL like 'https://www.figma.com/design/abc123/...' or 'https://www.figma.com/file/abc123/...'",
    input_schema: {
      type: "object",
      properties: {
        url: {
          type: "string",
          description: "The Figma URL to extract the file key from",
        },
      },
      required: ["url"],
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
  {
    name: "figma_get_images",
    description: "Get rendered images (PNG) of specific nodes/components from a Figma file. Returns URLs to the rendered images. Use figma_get_file first to find node IDs of components you want to render.",
    input_schema: {
      type: "object",
      properties: {
        file_key: {
          type: "string",
          description: "The Figma file key",
        },
        node_ids: {
          type: "array",
          items: { type: "string" },
          description: "Array of node IDs to render (e.g., ['1:2', '3:4']). Get these from figma_get_file.",
        },
        scale: {
          type: "number",
          description: "Image scale (1-4). Default is 2 for retina quality.",
        },
      },
      required: ["file_key", "node_ids"],
    },
  },
  {
    name: "figma_create_embed",
    description: "Create an embeddable Figma iframe from a URL. Returns markdown/HTML that can be inserted into documentation pages. Use this when users want to embed interactive Figma designs in their docs.",
    input_schema: {
      type: "object",
      properties: {
        url: {
          type: "string",
          description: "The Figma URL to embed (file, frame, or prototype URL)",
        },
        node_id: {
          type: "string",
          description: "Optional specific node/frame ID to embed (e.g., '1:234'). If not provided, embeds the entire file.",
        },
        width: {
          type: "string",
          description: "Embed width (default: '100%')",
        },
        height: {
          type: "string",
          description: "Embed height (default: '450')",
        },
      },
      required: ["url"],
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

export const siteBuilderTools: ToolDefinition[] = [
  {
    name: "site_list_components",
    description: "List all available shadcn/ui components that can be used to build pages. Returns component names, descriptions, and usage examples.",
    input_schema: {
      type: "object",
      properties: {
        category: {
          type: "string",
          description: "Filter by category: 'layout', 'display', 'input', 'feedback', 'navigation'. Omit to list all.",
        },
      },
    },
  },
  {
    name: "site_list_sections",
    description: "List available pre-built section templates (hero, features, pricing, FAQ, etc.) that can be customized.",
    input_schema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "site_create_template",
    description: "Create a custom page template or section using shadcn/ui components. Generate React/JSX code with Tailwind CSS styling.",
    input_schema: {
      type: "object",
      properties: {
        name: {
          type: "string",
          description: "Template name (e.g., 'landing-page', 'docs-layout')",
        },
        type: {
          type: "string",
          description: "Template type: 'LAYOUT' (full page), 'SECTION' (reusable section), or 'COMPONENT' (UI component)",
        },
        description: {
          type: "string",
          description: "Description of the template's purpose",
        },
        code: {
          type: "string",
          description: "The JSX/React code for the template using shadcn/ui components and Tailwind CSS",
        },
        props: {
          type: "object",
          description: "Props schema defining dynamic data the template accepts",
        },
      },
      required: ["name", "type", "code"],
    },
  },
  {
    name: "site_list_templates",
    description: "List all custom templates created for this site.",
    input_schema: {
      type: "object",
      properties: {
        type: {
          type: "string",
          description: "Filter by type: 'LAYOUT', 'SECTION', 'COMPONENT'. Omit to list all.",
        },
      },
    },
  },
  {
    name: "site_get_template",
    description: "Get the full code and details of a specific template.",
    input_schema: {
      type: "object",
      properties: {
        template_id: {
          type: "string",
          description: "The template ID to retrieve",
        },
      },
      required: ["template_id"],
    },
  },
  {
    name: "site_update_template",
    description: "Update an existing template's code or properties.",
    input_schema: {
      type: "object",
      properties: {
        template_id: {
          type: "string",
          description: "The template ID to update",
        },
        code: {
          type: "string",
          description: "Updated JSX/React code",
        },
        description: {
          type: "string",
          description: "Updated description",
        },
        props: {
          type: "object",
          description: "Updated props schema",
        },
      },
      required: ["template_id"],
    },
  },
  {
    name: "site_activate_template",
    description: "Set a template as the active layout for the site. Only one layout can be active at a time.",
    input_schema: {
      type: "object",
      properties: {
        template_id: {
          type: "string",
          description: "The template ID to activate",
        },
      },
      required: ["template_id"],
    },
  },
  {
    name: "site_delete_template",
    description: "Delete a custom template.",
    input_schema: {
      type: "object",
      properties: {
        template_id: {
          type: "string",
          description: "The template ID to delete",
        },
      },
      required: ["template_id"],
    },
  },
]

export const allTools: ToolDefinition[] = [
  ...figmaTools,
  ...documentTools,
  ...designTools,
  ...siteBuilderTools,
]
