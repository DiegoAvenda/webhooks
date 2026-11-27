import { createRoute } from '@tanstack/react-router'
import { rootRoute } from './__root'
import { eventsSearchSchema } from '../../features/events/searchSchema'
import type { EventsSearch } from '../../features/events/searchSchema'
import { EventsPage } from '../../features/events/EventsPage'

export const eventsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/events',
  validateSearch: (raw: Record<string, unknown>): EventsSearch => {
    const result = eventsSearchSchema.safeParse(raw)
    return result.success ? result.data : {}
  },
  component: EventsPage,
})
