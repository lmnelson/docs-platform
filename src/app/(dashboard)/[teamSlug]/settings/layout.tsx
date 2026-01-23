interface SettingsLayoutProps {
  children: React.ReactNode
}

export default function SettingsLayout({ children }: SettingsLayoutProps) {
  return (
    <div className="h-[calc(100vh-3.5rem)] overflow-auto">
      <div className="container max-w-3xl mx-auto py-8 px-4">
        {children}
      </div>
    </div>
  )
}
