import { createRouter } from '@tanstack/react-router'
import { rootRoute } from './routes/__root'
import { indexRoute } from './routes/index'
import { eventsRoute } from './routes/events'
import { endpointsRoute } from './routes/endpoints'

const routeTree = rootRoute.addChildren([
  indexRoute,
  eventsRoute,
  endpointsRoute,
])

export const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  defaultStaleTime: 5_000,
  scrollRestoration: true,
})

// ─── TypeScript module augmentation ──────────────────────────────────────────
// This gives full type inference for useSearch, Link, useNavigate, etc.
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
