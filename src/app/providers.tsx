import * as React from 'react'
import { RouterProvider } from '@tanstack/react-router'
import { QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'sonner'
import { TooltipProvider } from '../shared/components/ui/tooltip'
import { router } from './router'
import { queryClient } from './queryClient'

export const Providers = ({ children }: { readonly children?: React.ReactNode }) => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider delayDuration={300}>
      {children}
      <Toaster
        theme="dark"
        position="bottom-right"
        toastOptions={{
          classNames: {
            toast: 'bg-card border border-border text-foreground',
            error: 'border-red-500/40 bg-red-500/10',
            success: 'border-green-500/40 bg-green-500/10',
          },
        }}
      />
    </TooltipProvider>
  </QueryClientProvider>
)

export const AppRouter = () => (
  <Providers>
    <RouterProvider router={router} />
  </Providers>
)
