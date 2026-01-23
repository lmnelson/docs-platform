// shadcn/ui component registry for the site builder
// These components are available for the agent to use when generating layouts

export interface ComponentDefinition {
  name: string
  description: string
  category: "layout" | "display" | "input" | "feedback" | "navigation"
  props: Record<string, {
    type: string
    description: string
    required?: boolean
    default?: string
  }>
  example: string
}

export const shadcnComponents: ComponentDefinition[] = [
  // Layout Components
  {
    name: "Card",
    description: "A card container with header, content, and footer sections",
    category: "layout",
    props: {
      className: { type: "string", description: "Additional CSS classes" },
    },
    example: `<Card>
  <CardHeader>
    <CardTitle>Title</CardTitle>
    <CardDescription>Description</CardDescription>
  </CardHeader>
  <CardContent>Content here</CardContent>
  <CardFooter>Footer actions</CardFooter>
</Card>`,
  },
  {
    name: "Tabs",
    description: "Tabbed interface for organizing content",
    category: "layout",
    props: {
      defaultValue: { type: "string", description: "Default active tab", required: true },
    },
    example: `<Tabs defaultValue="tab1">
  <TabsList>
    <TabsTrigger value="tab1">Tab 1</TabsTrigger>
    <TabsTrigger value="tab2">Tab 2</TabsTrigger>
  </TabsList>
  <TabsContent value="tab1">Content 1</TabsContent>
  <TabsContent value="tab2">Content 2</TabsContent>
</Tabs>`,
  },
  {
    name: "Accordion",
    description: "Expandable content sections",
    category: "layout",
    props: {
      type: { type: "'single' | 'multiple'", description: "Allow single or multiple open items" },
      collapsible: { type: "boolean", description: "Allow collapsing all items" },
    },
    example: `<Accordion type="single" collapsible>
  <AccordionItem value="item-1">
    <AccordionTrigger>Section 1</AccordionTrigger>
    <AccordionContent>Content 1</AccordionContent>
  </AccordionItem>
</Accordion>`,
  },
  {
    name: "Separator",
    description: "Visual divider between content",
    category: "layout",
    props: {
      orientation: { type: "'horizontal' | 'vertical'", description: "Divider direction", default: "horizontal" },
    },
    example: `<Separator />`,
  },

  // Display Components
  {
    name: "Badge",
    description: "Small status indicator or label",
    category: "display",
    props: {
      variant: { type: "'default' | 'secondary' | 'destructive' | 'outline'", description: "Visual style" },
    },
    example: `<Badge variant="secondary">New</Badge>`,
  },
  {
    name: "Avatar",
    description: "User profile image with fallback",
    category: "display",
    props: {
      src: { type: "string", description: "Image URL" },
      alt: { type: "string", description: "Alt text" },
      fallback: { type: "string", description: "Fallback initials" },
    },
    example: `<Avatar>
  <AvatarImage src="/avatar.jpg" alt="User" />
  <AvatarFallback>JD</AvatarFallback>
</Avatar>`,
  },
  {
    name: "Alert",
    description: "Highlighted message or notification",
    category: "display",
    props: {
      variant: { type: "'default' | 'destructive'", description: "Alert style" },
    },
    example: `<Alert>
  <AlertTitle>Note</AlertTitle>
  <AlertDescription>This is an important message.</AlertDescription>
</Alert>`,
  },
  {
    name: "Table",
    description: "Data table with headers and rows",
    category: "display",
    props: {},
    example: `<Table>
  <TableHeader>
    <TableRow>
      <TableHead>Name</TableHead>
      <TableHead>Status</TableHead>
    </TableRow>
  </TableHeader>
  <TableBody>
    <TableRow>
      <TableCell>Item 1</TableCell>
      <TableCell>Active</TableCell>
    </TableRow>
  </TableBody>
</Table>`,
  },

  // Input Components
  {
    name: "Button",
    description: "Interactive button with multiple variants",
    category: "input",
    props: {
      variant: { type: "'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link'", description: "Button style" },
      size: { type: "'default' | 'sm' | 'lg' | 'icon'", description: "Button size" },
    },
    example: `<Button variant="default" size="default">Click me</Button>`,
  },
  {
    name: "Input",
    description: "Text input field",
    category: "input",
    props: {
      type: { type: "string", description: "Input type (text, email, password, etc.)" },
      placeholder: { type: "string", description: "Placeholder text" },
    },
    example: `<Input type="email" placeholder="Enter your email" />`,
  },
  {
    name: "Textarea",
    description: "Multi-line text input",
    category: "input",
    props: {
      placeholder: { type: "string", description: "Placeholder text" },
      rows: { type: "number", description: "Number of visible rows" },
    },
    example: `<Textarea placeholder="Enter description" rows={4} />`,
  },
  {
    name: "Select",
    description: "Dropdown selection",
    category: "input",
    props: {
      placeholder: { type: "string", description: "Placeholder text" },
    },
    example: `<Select>
  <SelectTrigger>
    <SelectValue placeholder="Select option" />
  </SelectTrigger>
  <SelectContent>
    <SelectItem value="opt1">Option 1</SelectItem>
    <SelectItem value="opt2">Option 2</SelectItem>
  </SelectContent>
</Select>`,
  },
  {
    name: "Checkbox",
    description: "Toggle checkbox",
    category: "input",
    props: {
      checked: { type: "boolean", description: "Checked state" },
    },
    example: `<div className="flex items-center space-x-2">
  <Checkbox id="terms" />
  <Label htmlFor="terms">Accept terms</Label>
</div>`,
  },
  {
    name: "Switch",
    description: "Toggle switch",
    category: "input",
    props: {
      checked: { type: "boolean", description: "Checked state" },
    },
    example: `<div className="flex items-center space-x-2">
  <Switch id="mode" />
  <Label htmlFor="mode">Dark mode</Label>
</div>`,
  },

  // Feedback Components
  {
    name: "Dialog",
    description: "Modal dialog overlay",
    category: "feedback",
    props: {
      open: { type: "boolean", description: "Open state" },
    },
    example: `<Dialog>
  <DialogTrigger asChild>
    <Button>Open Dialog</Button>
  </DialogTrigger>
  <DialogContent>
    <DialogHeader>
      <DialogTitle>Title</DialogTitle>
      <DialogDescription>Description</DialogDescription>
    </DialogHeader>
    <DialogFooter>
      <Button>Save</Button>
    </DialogFooter>
  </DialogContent>
</Dialog>`,
  },
  {
    name: "Tooltip",
    description: "Hover tooltip",
    category: "feedback",
    props: {
      content: { type: "string", description: "Tooltip text" },
    },
    example: `<TooltipProvider>
  <Tooltip>
    <TooltipTrigger>Hover me</TooltipTrigger>
    <TooltipContent>Tooltip text</TooltipContent>
  </Tooltip>
</TooltipProvider>`,
  },
  {
    name: "Progress",
    description: "Progress indicator",
    category: "feedback",
    props: {
      value: { type: "number", description: "Progress value (0-100)" },
    },
    example: `<Progress value={60} />`,
  },
  {
    name: "Skeleton",
    description: "Loading placeholder",
    category: "feedback",
    props: {
      className: { type: "string", description: "Size and shape classes" },
    },
    example: `<Skeleton className="h-4 w-[200px]" />`,
  },

  // Navigation Components
  {
    name: "NavigationMenu",
    description: "Top navigation with dropdowns",
    category: "navigation",
    props: {},
    example: `<NavigationMenu>
  <NavigationMenuList>
    <NavigationMenuItem>
      <NavigationMenuTrigger>Menu</NavigationMenuTrigger>
      <NavigationMenuContent>
        <NavigationMenuLink>Link 1</NavigationMenuLink>
      </NavigationMenuContent>
    </NavigationMenuItem>
  </NavigationMenuList>
</NavigationMenu>`,
  },
  {
    name: "Breadcrumb",
    description: "Breadcrumb navigation",
    category: "navigation",
    props: {},
    example: `<Breadcrumb>
  <BreadcrumbList>
    <BreadcrumbItem>
      <BreadcrumbLink href="/">Home</BreadcrumbLink>
    </BreadcrumbItem>
    <BreadcrumbSeparator />
    <BreadcrumbItem>
      <BreadcrumbPage>Current</BreadcrumbPage>
    </BreadcrumbItem>
  </BreadcrumbList>
</Breadcrumb>`,
  },
  {
    name: "DropdownMenu",
    description: "Dropdown menu with actions",
    category: "navigation",
    props: {},
    example: `<DropdownMenu>
  <DropdownMenuTrigger asChild>
    <Button variant="outline">Open</Button>
  </DropdownMenuTrigger>
  <DropdownMenuContent>
    <DropdownMenuLabel>Actions</DropdownMenuLabel>
    <DropdownMenuSeparator />
    <DropdownMenuItem>Edit</DropdownMenuItem>
    <DropdownMenuItem>Delete</DropdownMenuItem>
  </DropdownMenuContent>
</DropdownMenu>`,
  },
]

// Section templates for common page sections
export const sectionTemplates = [
  {
    name: "Hero",
    description: "Large hero section with headline, description, and CTA",
    example: `<section className="py-20 px-4">
  <div className="max-w-4xl mx-auto text-center">
    <h1 className="text-5xl font-bold tracking-tight mb-6">
      {{headline}}
    </h1>
    <p className="text-xl text-muted-foreground mb-8">
      {{description}}
    </p>
    <div className="flex gap-4 justify-center">
      <Button size="lg">{{primaryCta}}</Button>
      <Button size="lg" variant="outline">{{secondaryCta}}</Button>
    </div>
  </div>
</section>`,
  },
  {
    name: "Features Grid",
    description: "Grid of feature cards",
    example: `<section className="py-16 px-4">
  <div className="max-w-6xl mx-auto">
    <h2 className="text-3xl font-bold text-center mb-12">{{title}}</h2>
    <div className="grid md:grid-cols-3 gap-8">
      {{#each features}}
      <Card>
        <CardHeader>
          <CardTitle>{{this.title}}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">{{this.description}}</p>
        </CardContent>
      </Card>
      {{/each}}
    </div>
  </div>
</section>`,
  },
  {
    name: "CTA Banner",
    description: "Call-to-action banner section",
    example: `<section className="py-16 px-4 bg-primary text-primary-foreground">
  <div className="max-w-4xl mx-auto text-center">
    <h2 className="text-3xl font-bold mb-4">{{headline}}</h2>
    <p className="text-lg mb-8 opacity-90">{{description}}</p>
    <Button size="lg" variant="secondary">{{cta}}</Button>
  </div>
</section>`,
  },
  {
    name: "Testimonials",
    description: "Customer testimonials section",
    example: `<section className="py-16 px-4">
  <div className="max-w-6xl mx-auto">
    <h2 className="text-3xl font-bold text-center mb-12">{{title}}</h2>
    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
      {{#each testimonials}}
      <Card>
        <CardContent className="pt-6">
          <p className="text-muted-foreground mb-4">"{{this.quote}}"</p>
          <div className="flex items-center gap-3">
            <Avatar>
              <AvatarImage src="{{this.avatar}}" />
              <AvatarFallback>{{this.initials}}</AvatarFallback>
            </Avatar>
            <div>
              <p className="font-medium">{{this.name}}</p>
              <p className="text-sm text-muted-foreground">{{this.role}}</p>
            </div>
          </div>
        </CardContent>
      </Card>
      {{/each}}
    </div>
  </div>
</section>`,
  },
  {
    name: "Pricing",
    description: "Pricing table section",
    example: `<section className="py-16 px-4">
  <div className="max-w-6xl mx-auto">
    <h2 className="text-3xl font-bold text-center mb-4">{{title}}</h2>
    <p className="text-center text-muted-foreground mb-12">{{subtitle}}</p>
    <div className="grid md:grid-cols-3 gap-8">
      {{#each plans}}
      <Card className="{{#if this.featured}}border-primary{{/if}}">
        <CardHeader>
          <CardTitle>{{this.name}}</CardTitle>
          <CardDescription>{{this.description}}</CardDescription>
          <div className="text-4xl font-bold mt-4">{{this.price}}</div>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2">
            {{#each this.features}}
            <li className="flex items-center gap-2">
              <Check className="h-4 w-4 text-primary" />
              {{this}}
            </li>
            {{/each}}
          </ul>
        </CardContent>
        <CardFooter>
          <Button className="w-full" variant="{{#if this.featured}}default{{else}}outline{{/if}}">
            {{this.cta}}
          </Button>
        </CardFooter>
      </Card>
      {{/each}}
    </div>
  </div>
</section>`,
  },
  {
    name: "FAQ",
    description: "Frequently asked questions section",
    example: `<section className="py-16 px-4">
  <div className="max-w-3xl mx-auto">
    <h2 className="text-3xl font-bold text-center mb-12">{{title}}</h2>
    <Accordion type="single" collapsible className="w-full">
      {{#each questions}}
      <AccordionItem value="item-{{@index}}">
        <AccordionTrigger>{{this.question}}</AccordionTrigger>
        <AccordionContent>{{this.answer}}</AccordionContent>
      </AccordionItem>
      {{/each}}
    </Accordion>
  </div>
</section>`,
  },
  {
    name: "Footer",
    description: "Site footer with links and info",
    example: `<footer className="border-t py-12 px-4">
  <div className="max-w-6xl mx-auto grid md:grid-cols-4 gap-8">
    <div>
      <h3 className="font-bold mb-4">{{brandName}}</h3>
      <p className="text-sm text-muted-foreground">{{tagline}}</p>
    </div>
    {{#each linkGroups}}
    <div>
      <h4 className="font-medium mb-4">{{this.title}}</h4>
      <ul className="space-y-2 text-sm text-muted-foreground">
        {{#each this.links}}
        <li><a href="{{this.href}}" className="hover:text-foreground">{{this.label}}</a></li>
        {{/each}}
      </ul>
    </div>
    {{/each}}
  </div>
</footer>`,
  },
]

export function getComponentsByCategory(category: ComponentDefinition["category"]) {
  return shadcnComponents.filter(c => c.category === category)
}

export function getComponentByName(name: string) {
  return shadcnComponents.find(c => c.name.toLowerCase() === name.toLowerCase())
}
