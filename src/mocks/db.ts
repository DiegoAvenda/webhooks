import { seedEvents, seedEndpoints, generateLiveEvent } from './seed'
import type { ApiEvent, WebhookEndpoint, PaginatedResponse, ReplayResponse, AttemptEntry, EventStatus } from './types'

// ─── In-Memory Database ───────────────────────────────────────────────────────
let db: {
  events: ApiEvent[]
  endpoints: WebhookEndpoint[]
  lastPollTime: number
} = {
  events: [],
  endpoints: [],
  lastPollTime: Date.now(),
}

export const initDb = (): void => {
  if (db.events.length > 0) return
  db = {
    events: seedEvents(),
    endpoints: seedEndpoints(),
    lastPollTime: Date.now(),
  }
}

// ─── Query Helpers ────────────────────────────────────────────────────────────
interface EventFilters {
  status?: EventStatus[]
  method?: string
  minLatency?: number
  search?: string
  cursor?: string
  limit?: number
}

export const queryEvents = (filters: EventFilters): PaginatedResponse<ApiEvent> => {
  const limit = Math.min(filters.limit ?? 50, 200)

  let items = [...db.events].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
  )

  if (filters.status && filters.status.length > 0) {
    items = items.filter((e) => filters.status!.includes(e.status))
  }
  if (filters.method) {
    items = items.filter((e) => e.method === filters.method)
  }
  if (filters.minLatency !== undefined) {
    items = items.filter((e) => e.latency.total >= filters.minLatency!)
  }
  if (filters.search) {
    const q = filters.search.toLowerCase()
    items = items.filter(
      (e) =>
        e.id.toLowerCase().includes(q) ||
        e.type.toLowerCase().includes(q) ||
        e.endpoint.toLowerCase().includes(q),
    )
  }

  let startIdx = 0
  if (filters.cursor) {
    const cursorIdx = items.findIndex((e) => e.id === filters.cursor)
    if (cursorIdx !== -1) startIdx = cursorIdx + 1
  }

  const page = items.slice(startIdx, startIdx + limit)
  const hasMore = startIdx + limit < items.length
  const nextCursor = hasMore ? page[page.length - 1]?.id ?? null : null

  return { data: page, nextCursor, hasMore, total: items.length }
}

export const getEvent = (id: string): ApiEvent | undefined => db.events.find((e) => e.id === id)

export const pollEvents = (since: number): ApiEvent[] => {
  const count = Math.floor(Math.random() * 3) + 1
  const newEvents: ApiEvent[] = Array.from({ length: count }, () => generateLiveEvent())
  db.events.unshift(...newEvents)
  db.lastPollTime = since
  return newEvents
}

export const replayEvent = (id: string): { event: ApiEvent; response: ReplayResponse } | undefined => {
  const idx = db.events.findIndex((e) => e.id === id)
  if (idx === -1) return undefined

  const isFailure = Math.random() < 0.25
  const status: EventStatus = isFailure ? 502 : 200
  const latency = Math.floor(Math.random() * 500) + 1200

  const attempt: AttemptEntry = {
    id: `atm_replay_${Date.now().toString(36)}`,
    timestamp: new Date().toISOString(),
    status,
    latency,
    error: isFailure
      ? 'Connection timeout: upstream server did not respond within 30s\n  at OutgoingMessage._storeHeader (http.js:321:11)\n  at TLSSocket.socketErrorListener (_http_client.js:390:9)'
      : undefined,
  }

  const updatedEvent: ApiEvent = {
    ...db.events[idx]!,
    status,
    attempts: [...(db.events[idx]!.attempts), attempt],
  }
  db.events[idx] = updatedEvent

  const response: ReplayResponse = {
    success: !isFailure,
    eventId: id,
    attempt,
    error: isFailure ? attempt.error : undefined,
  }

  return { event: updatedEvent, response }
}

export const getEndpoints = (): WebhookEndpoint[] => db.endpoints

export const addEndpoint = (endpoint: WebhookEndpoint): void => {
  db.endpoints.unshift(endpoint)
}
