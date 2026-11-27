import { http, HttpResponse, delay } from 'msw'
import { initDb, queryEvents, getEvent, pollEvents, replayEvent, getEndpoints, addEndpoint } from './db'
import type { EventStatus, WebhookEndpoint, RetryStrategy, CustomHeader, EventType } from './types'

// Initialize DB on first handler invocation
let initialized = false
const ensureDb = () => {
  if (!initialized) {
    initDb()
    initialized = true
  }
}

// ─── Chaos Mode helper ────────────────────────────────────────────────────────
const applyChaos = async (request: Request): Promise<Response | null> => {
  const chaosMode = request.headers.get('x-chaos-mode')
  if (chaosMode !== 'true') return null

  await delay(2000)

  if (Math.random() < 0.3) {
    return HttpResponse.json(
      { error: 'chaos_mode', message: '[CHAOS] Simulated internal server error', chaos: true },
      { status: 500 },
    )
  }
  return null
}

// ─── Handlers ─────────────────────────────────────────────────────────────────
export const handlers = [
  // GET /api/events — paginated + filtered list
  http.get('/api/events', async ({ request }) => {
    ensureDb()

    const chaosResp = await applyChaos(request)
    if (chaosResp) return chaosResp

    const url = new URL(request.url)
    const statusParam = url.searchParams.get('status')
    const methodParam = url.searchParams.get('method')
    const minLatencyParam = url.searchParams.get('minLatency')
    const searchParam = url.searchParams.get('search')
    const cursorParam = url.searchParams.get('cursor')
    const limitParam = url.searchParams.get('limit')

    const statusFilter = statusParam
      ? statusParam.split(',').map((s) => parseInt(s, 10) as EventStatus).filter(Boolean)
      : undefined

    const result = queryEvents({
      status: statusFilter,
      method: methodParam ?? undefined,
      minLatency: minLatencyParam ? parseInt(minLatencyParam, 10) : undefined,
      search: searchParam ?? undefined,
      cursor: cursorParam ?? undefined,
      limit: limitParam ? parseInt(limitParam, 10) : undefined,
    })

    return HttpResponse.json(result)
  }),

  // GET /api/events/poll — live-tail new events
  http.get('/api/events/poll', async ({ request }) => {
    ensureDb()

    const chaosResp = await applyChaos(request)
    if (chaosResp) return chaosResp

    const url = new URL(request.url)
    const since = parseInt(url.searchParams.get('since') ?? String(Date.now()), 10)

    const newEvents = pollEvents(since)
    return HttpResponse.json({ events: newEvents, timestamp: Date.now() })
  }),

  // GET /api/events/:id — single event
  http.get('/api/events/:id', async ({ request, params }) => {
    ensureDb()

    const chaosResp = await applyChaos(request)
    if (chaosResp) return chaosResp

    const { id } = params as { id: string }
    const event = getEvent(id)
    if (!event) return HttpResponse.json({ error: 'not_found', message: `Event ${id} not found` }, { status: 404 })
    return HttpResponse.json(event)
  }),

  // POST /api/events/:id/replay — simulate webhook re-dispatch
  http.post('/api/events/:id/replay', async ({ params }) => {
    ensureDb()

    const { id } = params as { id: string }

    // Simulate ~1.5s network latency
    await delay(1500)

    const result = replayEvent(id)
    if (!result) {
      return HttpResponse.json({ error: 'not_found', message: `Event ${id} not found` }, { status: 404 })
    }

    if (!result.response.success) {
      return HttpResponse.json(
        {
          error: 'upstream_timeout',
          message: result.response.error,
          eventId: id,
          attempt: result.response.attempt,
        },
        { status: 502 },
      )
    }

    return HttpResponse.json(result.response, { status: 200 })
  }),

  // GET /api/endpoints
  http.get('/api/endpoints', async ({ request }) => {
    ensureDb()

    const chaosResp = await applyChaos(request)
    if (chaosResp) return chaosResp

    return HttpResponse.json({ data: getEndpoints() })
  }),

  // POST /api/endpoints
  http.post('/api/endpoints', async ({ request }) => {
    ensureDb()

    const body = await request.json() as {
      url: string
      description: string
      eventTypes: EventType[]
      retryStrategy: RetryStrategy
      customHeaders: CustomHeader[]
    }

    const newEndpoint: WebhookEndpoint = {
      id: `ep_${Date.now().toString(36)}`,
      url: body.url,
      description: body.description,
      eventTypes: body.eventTypes,
      retryStrategy: body.retryStrategy,
      customHeaders: body.customHeaders,
      createdAt: new Date().toISOString(),
      isActive: true,
    }

    addEndpoint(newEndpoint)
    return HttpResponse.json(newEndpoint, { status: 201 })
  }),
]
