import { QueryClient } from '@tanstack/react-query'

const isClientError = (error: unknown): boolean => {
  if (error instanceof Error && 'status' in error) {
    const status = (error as Error & { status: number }).status
    return status >= 400 && status < 500
  }
  return false
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,          // 30 s — avoids hammering MSW on every focus
      gcTime: 5 * 60 * 1000,     // 5 min cache retention
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        if (isClientError(error)) return false
        return failureCount < 2
      },
      retryDelay: (index) => Math.min(1000 * 2 ** index, 10_000),
    },
    mutations: {
      retry: 0,
    },
  },
})
