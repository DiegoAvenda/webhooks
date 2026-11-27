import { createRootRoute, Outlet } from '@tanstack/react-router'
import { AlertTriangle, RotateCcw } from 'lucide-react'
import { RootLayout } from '../../shared/components/layout/RootLayout'
import { Button } from '../../shared/components/ui/button'

export const rootRoute = createRootRoute({
  component: RootLayoutWrapper,
  errorComponent: ({ error, reset }) => (
    <RootLayout>
      <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full border border-red-500/30 bg-red-500/10">
          <AlertTriangle className="h-6 w-6 text-red-400" />
        </div>
        <div className="space-y-1">
          <h2 className="text-sm font-semibold text-foreground">
            Something went wrong
          </h2>
          <p className="font-mono text-xs text-red-400 max-w-md">
            {error instanceof Error ? error.message : 'Unexpected application error'}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={reset} className="gap-1.5">
          <RotateCcw className="h-3.5 w-3.5" />
          Recover
        </Button>
      </div>
    </RootLayout>
  ),
  notFoundComponent: () => (
    <div className="flex h-full items-center justify-center text-muted-foreground">
      <p className="font-mono text-sm">404 — Route not found</p>
    </div>
  ),
})

function RootLayoutWrapper() {
  return (
    <RootLayout>
      <Outlet />
    </RootLayout>
  )
}
