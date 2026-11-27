import * as React from 'react'
import { TopBar } from './TopBar'

interface RootLayoutProps {
  readonly children: React.ReactNode
}

export const RootLayout = ({ children }: RootLayoutProps) => (
  <div className="flex h-screen flex-col overflow-hidden bg-background text-foreground">
    <TopBar />
    <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {children}
    </main>
  </div>
)
