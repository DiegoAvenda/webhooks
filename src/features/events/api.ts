import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { queryClient } from '../../app/queryClient'
import { fetchWithChaos } from '../../shared/lib/fetchWithChaos'
import type {
  ApiEvent,
  AttemptEntry,
  PaginatedResponse,
  ReplayResponse,
} from '../../mocks/types'
import type { EventsSearch } from './searchSchema'

export interface EventsQueryFilters {
  readonly status?: EventsSearch['status']
  readonly method?: EventsSearch['method']
  readonly minLatency?: EventsSearch['minLatency']
  readonly search?: EventsSearch['search']
}

export const eventsQueryKey = (filters: EventsQueryFilters, chaosMode: boolean) =>
  ['events', filters, chaosMode] as const

export const singleEventQueryKey = (eventId: string, chaosMode: boolean) =>
  ['event', eventId, chaosMode] as const

export const fetchEventsPage = async (
  filters: EventsQueryFilters,
  cursor?: string,
  limit = 100,
): Promise<PaginatedResponse<ApiEvent>> => {
  const params = new URLSearchParams({ limit: String(limit) })
  if (filters.status && filters.status.length > 0) {
    params.set('status', filters.status.join(','))
  }
  if (filters.method) {
    params.set('method', filters.method)
  }
  if (filters.minLatency !== undefined) {
    params.set('minLatency', String(filters.minLatency))
  }
  if (filters.search) {
    params.set('search', filters.search)
  }
  if (cursor) {
    params.set('cursor', cursor)
  }

  const res = await fetchWithChaos(`/api/events?${params.toString()}`)
  if (!res.ok) {
    throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status })
  }
  return res.json() as Promise<PaginatedResponse<ApiEvent>>
}

export const fetchEventById = async (eventId: string): Promise<ApiEvent> => {
  const res = await fetchWithChaos(`/api/events/${encodeURIComponent(eventId)}`)
  if (!res.ok) {
    throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status })
  }
  return res.json() as Promise<ApiEvent>
}

export const fetchPollEvents = async (
  since: number,
): Promise<{ events: ApiEvent[]; timestamp: number }> => {
  const res = await fetchWithChaos(`/api/events/poll?since=${since}`)
  if (!res.ok) {
    return { events: [], timestamp: Date.now() }
  }
  return res.json() as Promise<{ events: ApiEvent[]; timestamp: number }>
}

interface InfiniteEventsData {
  pages: PaginatedResponse<ApiEvent>[]
  pageParams: (string | undefined)[]
}

const matchesFilters = (event: ApiEvent, filters: EventsQueryFilters): boolean => {
  if (filters.status && filters.status.length > 0 && !filters.status.includes(event.status)) {
    return false
  }
  if (filters.method && event.method !== filters.method) {
    return false
  }
  if (filters.minLatency !== undefined && event.latency.total < filters.minLatency) {
    return false
  }
  if (filters.search) {
    const q = filters.search.toLowerCase()
    const hit =
      event.id.toLowerCase().includes(q) ||
      event.type.toLowerCase().includes(q) ||
      event.endpoint.toLowerCase().includes(q)
    if (!hit) return false
  }
  return true
}

export const prependEventsToCache = (
  filters: EventsQueryFilters,
  chaosMode: boolean,
  incoming: ApiEvent[],
): void => {
  const matching = incoming.filter((ev) => matchesFilters(ev, filters))
  if (matching.length === 0) return

  queryClient.setQueryData<InfiniteEventsData>(
    eventsQueryKey(filters, chaosMode),
    (old) => {
      if (!old || old.pages.length === 0) return old
      const existingIds = new Set(old.pages.flatMap((p) => p.data.map((e) => e.id)))
      const uniqueNew = matching.filter((e) => !existingIds.has(e.id))
      if (uniqueNew.length === 0) return old

      const [firstPage, ...restPages] = old.pages
      if (!firstPage) return old

      return {
        ...old,
        pages: [
          {
            ...firstPage,
            data: [...uniqueNew, ...firstPage.data],
            total: firstPage.total + uniqueNew.length,
          },
          ...restPages,
        ],
      }
    },
  )
}

// ─── Optimistic Replay Mutation ───────────────────────────────────────────────
interface ReplayErrorPayload {
  message?: string
  attempt?: AttemptEntry
}

const postReplayEvent = async (eventId: string): Promise<ReplayResponse> => {
  const res = await fetchWithChaos(`/api/events/${encodeURIComponent(eventId)}/replay`, {
    method: 'POST',
  })
  const data = (await res.json()) as ReplayResponse & ReplayErrorPayload
  if (!res.ok) {
    const err = Object.assign(
      new Error(data.message ?? `Replay failed with HTTP ${res.status}`),
      { attempt: data.attempt },
    )
    throw err
  }
  return data
}

const mapInfiniteEvent = (
  data: InfiniteEventsData | undefined,
  eventId: string,
  updater: (ev: ApiEvent) => ApiEvent,
): InfiniteEventsData | undefined => {
  if (!data) return data
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      data: page.data.map((ev) => (ev.id === eventId ? updater(ev) : ev)),
    })),
  }
}

export const useReplayEventMutation = (
  filters: EventsQueryFilters,
  chaosMode: boolean,
) => {
  const listKey = eventsQueryKey(filters, chaosMode)

  return useMutation({
    mutationFn: postReplayEvent,
    onMutate: async (eventId: string) => {
      const itemKey = singleEventQueryKey(eventId, chaosMode)
      await queryClient.cancelQueries({ queryKey: listKey })
      await queryClient.cancelQueries({ queryKey: itemKey })

      const previousList = queryClient.getQueryData<InfiniteEventsData>(listKey)
      const previousItem = queryClient.getQueryData<ApiEvent>(itemKey)

      queryClient.setQueryData<InfiniteEventsData>(listKey, (old) =>
        mapInfiniteEvent(old, eventId, (ev) => ({
          ...ev,
          replayStatus: 'retrying',
        })),
      )

      queryClient.setQueryData<ApiEvent>(itemKey, (old) =>
        old ? { ...old, replayStatus: 'retrying' } : old,
      )

      return { previousList, previousItem, itemKey }
    },
    onError: (error: Error & { attempt?: AttemptEntry }, eventId, context) => {
      const failedAttempt: AttemptEntry = error.attempt ?? {
        id: `atm_err_${Date.now().toString(36)}`,
        timestamp: new Date().toISOString(),
        status: 502,
        latency: 1500,
        error: error.message,
      }

      // Roll back to previous status while recording the failed attempt in history
      if (context?.previousList) {
        queryClient.setQueryData<InfiniteEventsData>(
          listKey,
          mapInfiniteEvent(context.previousList, eventId, (ev) => ({
            ...ev,
            replayStatus: 'failed',
            attempts: [...ev.attempts, failedAttempt],
          })),
        )
      }

      if (context?.previousItem && context.itemKey) {
        queryClient.setQueryData<ApiEvent>(context.itemKey, {
          ...context.previousItem,
          replayStatus: 'failed',
          attempts: [...context.previousItem.attempts, failedAttempt],
        })
      }

      const shortReason = error.message.split('\n')[0] ?? 'Upstream timeout (502)'
      toast.error(`Replay failed for ${eventId}`, {
        description: shortReason,
      })
    },
    onSuccess: (data, eventId, context) => {
      queryClient.setQueryData<InfiniteEventsData>(listKey, (old) =>
        mapInfiniteEvent(old, eventId, (ev) => ({
          ...ev,
          status: 200,
          replayStatus: 'success',
          attempts: [...ev.attempts, data.attempt],
        })),
      )

      if (context?.itemKey) {
        queryClient.setQueryData<ApiEvent>(context.itemKey, (old) =>
          old
            ? {
                ...old,
                status: 200,
                replayStatus: 'success',
                attempts: [...old.attempts, data.attempt],
              }
            : old,
        )
      }

      toast.success(`Webhook replayed (${eventId})`, {
        description: `Delivered with HTTP 200 in ${data.attempt.latency}ms`,
      })
    },
  })
}
