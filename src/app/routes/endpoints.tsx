import { createRoute } from '@tanstack/react-router'
import { rootRoute } from './__root'
import { EndpointsPage } from '../../features/endpoints/EndpointsPage'

export const endpointsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/endpoints',
  component: EndpointsPage,
})
