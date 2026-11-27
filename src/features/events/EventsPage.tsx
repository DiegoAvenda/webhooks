import * as React from 'react'
import { useSearch, useNavigate } from '@tanstack/react-router'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { ArrowUp } from 'lucide-react'
import { useChaosStore } from '../../app/stores/chaos'
import { useLiveTailStore } from '../../app/stores/liveTail'
import {
  eventsQueryKey,
  fetchEventsPage,
  fetchPollEvents,
  prependEventsToCache,
  useReplayEventMutation,
} from './api'
import { EventsFilterToolbar } from './components/EventsFilterToolbar'
import { EventsTable } from './components/EventsTable'
import { EventInspectorDrawer } from './components/EventInspectorDrawer'
import type { EventsSearch } from './searchSchema'
import type { ApiEvent } from '../../mocks/types'

export const EventsPage = () => {
  const navigate = useNavigate({ from: '/events' })
  const search = useSearch({ from: '/events' })
  const chaosMode = useChaosStore((s) => s.chaosMode)

  const {
    isLiveTailActive,
    pendingEvents,
    lastPollTimestamp,
    pushPendingEvents,
    setLastPollTimestamp,
    flushPendingEvents,
    setScrollOffset,
  } = useLiveTailStore()

  const scrollContainerRef = React.useRef<HTMLDivElement | null>(null)

  const filters = React.useMemo(
    () => ({
      status: search.status,
      method: search.method,
      minLatency: search.minLatency,
      search: search.search,
    }),
    [search.status, search.method, search.minLatency, search.search],
  )

  // ── Infinite paginated events query ─────────────────────────────────────
  const eventsQuery = useInfiniteQuery({
    queryKey: eventsQueryKey(filters, chaosMode),
    queryFn: ({ pageParam }) => fetchEventsPage(filters, pageParam, 100),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  })

  const replayMutation = useReplayEventMutation(filters, chaosMode)

  const allEvents: ApiEvent[] = React.useMemo(
    () => eventsQuery.data?.pages.flatMap((p) => p.data) ?? [],
    [eventsQuery.data],
  )

  const totalCount = eventsQuery.data?.pages[0]?.total

  // ── Live-Tail polling (1500ms) ──────────────────────────────────────────
  useQuery({
    queryKey: ['events-poll', isLiveTailActive],
    queryFn: async () => {
      const data = await fetchPollEvents(lastPollTimestamp)
      if (data.events.length > 0) {
        const currentScroll = useLiveTailStore.getState().scrollOffset
        const shouldBuffer = currentScroll > 40 || Boolean(search.eventId)
        if (shouldBuffer) {
          pushPendingEvents(data.events)
        } else {
          prependEventsToCache(filters, chaosMode, data.events)
        }
        setLastPollTimestamp(data.timestamp)
      }
      return data
    },
    enabled: isLiveTailActive,
    refetchInterval: 1500,
    staleTime: 0,
  })

  // ── Flush buffered live-tail events ─────────────────────────────────────
  const handleFlushPending = () => {
    const flushed = flushPendingEvents()
    if (flushed.length > 0) {
      prependEventsToCache(filters, chaosMode, flushed)
    }
    scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // ── URL state helpers ───────────────────────────────────────────────────
  const handleUpdateSearch = React.useCallback(
    (updater: (prev: EventsSearch) => EventsSearch) => {
      void navigate({ search: updater, replace: true })
    },
    [navigate],
  )

  const handleClearAll = React.useCallback(() => {
    void navigate({
      search: (prev) => ({
        status: undefined,
        method: undefined,
        minLatency: undefined,
        search: undefined,
        eventId: prev.eventId,
      }),
      replace: true,
    })
  }, [navigate])

  const handleSelectEvent = React.useCallback(
    (eventId: string | undefined) => {
      void navigate({
        search: (prev) => ({ ...prev, eventId }),
        replace: true,
      })
    },
    [navigate],
  )

  const selectedEvent = React.useMemo(
    () =>
      search.eventId
        ? allEvents.find((e) => e.id === search.eventId)
        : undefined,
    [allEvents, search.eventId],
  )

  return (
    <div className="relative flex h-full flex-col overflow-hidden">
      {/* ── Filter Toolbar ──────────────────────────────────────────── */}
      <EventsFilterToolbar
        search={search}
        totalCount={totalCount}
        loadedCount={allEvents.length}
        isLoading={eventsQuery.isLoading}
        isError={eventsQuery.isError}
        onUpdateSearch={handleUpdateSearch}
        onClearAll={handleClearAll}
      />

      {/* ── Floating Live-Tail Buffer Pill ──────────────────────────── */}
      {pendingEvents.length > 0 && (
        <div className="pointer-events-none absolute left-1/2 top-16 z-30 -translate-x-1/2">
          <button
            type="button"
            onClick={handleFlushPending}
            className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-green-500/50 bg-card/95 px-4 py-1.5 font-mono text-xs font-medium text-green-400 shadow-lg backdrop-blur transition-all hover:bg-green-500/20 active:scale-95"
          >
            <ArrowUp className="h-3.5 w-3.5" />
            {pendingEvents.length} new event{pendingEvents.length > 1 ? 's' : ''}
          </button>
        </div>
      )}

      {/* ── Virtualized 60fps Table ─────────────────────────────────── */}
      <EventsTable
        events={allEvents}
        selectedEventId={search.eventId}
        isLoading={eventsQuery.isLoading}
        isError={eventsQuery.isError}
        chaosMode={chaosMode}
        hasNextPage={Boolean(eventsQuery.hasNextPage)}
        isFetchingNextPage={eventsQuery.isFetchingNextPage}
        scrollContainerRef={scrollContainerRef}
        onSelectEvent={handleSelectEvent}
        onScrollOffsetChange={setScrollOffset}
        onFetchNextPage={() => void eventsQuery.fetchNextPage()}
        onRetry={() => void eventsQuery.refetch()}
      />

      {/* ── Event Inspector Drawer ──────────────────────────────────── */}
      <EventInspectorDrawer
        eventId={search.eventId}
        cachedEvent={selectedEvent}
        chaosMode={chaosMode}
        isReplaying={replayMutation.isPending && replayMutation.variables === search.eventId}
        onClose={() => handleSelectEvent(undefined)}
        onReplay={(id) => replayMutation.mutate(id)}
      />
    </div>
  )
}
