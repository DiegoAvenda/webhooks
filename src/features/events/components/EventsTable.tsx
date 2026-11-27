import * as React from 'react'
import {
  flexRender,
} from '@tanstack/react-table'
import {
  getCoreRowModel,
  type LegacyColumnDef,
  useLegacyTable,
} from '@tanstack/react-table/legacy'
import { useVirtualizer } from '@tanstack/react-virtual'
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react'
import { Badge, getStatusVariant } from '../../../shared/components/ui/badge'
import { Button } from '../../../shared/components/ui/button'
import { cn, formatLatency, formatRelativeTime } from '../../../shared/lib/utils'
import type { ApiEvent } from '../../../mocks/types'

const ROW_HEIGHT = 44

const getLatencyBarColor = (ms: number): string => {
  if (ms >= 1000) return 'bg-red-500'
  if (ms >= 350) return 'bg-amber-500'
  return 'bg-green-500'
}

const getMethodColor = (method: string): string => {
  switch (method) {
    case 'POST':
      return 'text-blue-400 bg-blue-500/10 border-blue-500/30'
    case 'PUT':
      return 'text-amber-400 bg-amber-500/10 border-amber-500/30'
    case 'DELETE':
      return 'text-red-400 bg-red-500/10 border-red-500/30'
    default:
      return 'text-muted-foreground bg-muted border-border'
  }
}

interface EventsTableProps {
  readonly events: ApiEvent[]
  readonly selectedEventId?: string
  readonly isLoading: boolean
  readonly isError: boolean
  readonly chaosMode: boolean
  readonly hasNextPage: boolean
  readonly isFetchingNextPage: boolean
  readonly scrollContainerRef: React.RefObject<HTMLDivElement | null>
  readonly onSelectEvent: (eventId: string | undefined) => void
  readonly onScrollOffsetChange: (offset: number) => void
  readonly onFetchNextPage: () => void
  readonly onRetry: () => void
}

export const EventsTable = ({
  events,
  selectedEventId,
  isLoading,
  isError,
  chaosMode,
  hasNextPage,
  isFetchingNextPage,
  scrollContainerRef,
  onSelectEvent,
  onScrollOffsetChange,
  onFetchNextPage,
  onRetry,
}: EventsTableProps) => {
  const columns = React.useMemo<LegacyColumnDef<ApiEvent>[]>(
    () => [
      {
        id: 'status',
        accessorKey: 'status',
        header: 'Status',
        size: 100,
        cell: (info) => {
          const ev = info.row.original
          const isRetrying = ev.replayStatus === 'retrying'
          return (
            <Badge variant={getStatusVariant(ev.status, ev.replayStatus)}>
              {isRetrying ? 'RETRY' : ev.status}
            </Badge>
          )
        },
      },
      {
        id: 'type',
        accessorKey: 'type',
        header: 'Event Type',
        size: 240,
        cell: (info) => (
          <span className="truncate font-mono text-xs font-medium text-foreground">
            {info.row.original.type}
          </span>
        ),
      },
      {
        id: 'method',
        accessorKey: 'method',
        header: 'Method',
        size: 90,
        cell: (info) => {
          const method = info.row.original.method
          return (
            <span
              className={cn(
                'inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold',
                getMethodColor(method),
              )}
            >
              {method}
            </span>
          )
        },
      },
      {
        id: 'latency',
        accessorFn: (row) => row.latency.total,
        header: 'Latency',
        size: 160,
        cell: (info) => {
          const ms = info.row.original.latency.total
          const pct = Math.min(100, Math.max(4, Math.round((ms / 3000) * 100)))
          return (
            <div className="flex items-center gap-2 w-full">
              <span className="w-14 shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
                {formatLatency(ms)}
              </span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                <div
                  className={cn('h-full rounded-full transition-all', getLatencyBarColor(ms))}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          )
        },
      },
      {
        id: 'id',
        accessorKey: 'id',
        header: 'Event ID',
        size: 220,
        cell: (info) => (
          <span className="font-mono-event truncate text-muted-foreground">
            {info.row.original.id}
          </span>
        ),
      },
      {
        id: 'timestamp',
        accessorKey: 'timestamp',
        header: 'Time',
        size: 110,
        cell: (info) => {
          const ts = info.row.original.timestamp
          return (
            <span
              title={ts}
              className="font-mono text-xs text-muted-foreground tabular-nums"
            >
              {formatRelativeTime(ts)}
            </span>
          )
        },
      },
    ],
    [],
  )

  const table = useLegacyTable({
    data: events,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (row) => row.id,
  })

  const { rows } = table.getRowModel()

  const rowVirtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollContainerRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 6,
  })

  const virtualRows = rowVirtualizer.getVirtualItems()
  const totalSize = rowVirtualizer.getTotalSize()

  // ── Scroll handler: update Live-Tail offset & trigger infinite load ────
  const handleScroll = React.useCallback(
    (e: React.UIEvent<HTMLDivElement>) => {
      const el = e.currentTarget
      onScrollOffsetChange(el.scrollTop)

      const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
      if (distanceFromBottom < 400 && hasNextPage && !isFetchingNextPage) {
        onFetchNextPage()
      }
    },
    [onScrollOffsetChange, hasNextPage, isFetchingNextPage, onFetchNextPage],
  )

  // ── Keyboard navigation (ArrowUp / ArrowDown / Escape) ─────────────────
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }

      if (e.key === 'Escape' && selectedEventId) {
        e.preventDefault()
        onSelectEvent(undefined)
        return
      }

      if (rows.length === 0) return

      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        const currentIndex = selectedEventId
          ? rows.findIndex((r) => r.original.id === selectedEventId)
          : -1

        const nextIndex =
          e.key === 'ArrowDown'
            ? Math.min(rows.length - 1, currentIndex + 1)
            : Math.max(0, currentIndex === -1 ? 0 : currentIndex - 1)

        const targetRow = rows[nextIndex]
        if (targetRow) {
          onSelectEvent(targetRow.original.id)
          rowVirtualizer.scrollToIndex(nextIndex, { align: 'auto' })
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [rows, selectedEventId, onSelectEvent, rowVirtualizer])

  // ── Loading Skeleton ───────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="flex flex-1 flex-col overflow-hidden">
        <div className="grid grid-cols-[100px_1.5fr_90px_160px_1.4fr_110px] items-center border-b border-border bg-card/60 px-4 py-2 text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
          <span>Status</span>
          <span>Event Type</span>
          <span>Method</span>
          <span>Latency</span>
          <span>Event ID</span>
          <span className="text-right">Time</span>
        </div>
        <div className="flex-1 overflow-hidden p-2 space-y-1.5">
          {Array.from({ length: 16 }, (_, i) => (
            <div
              key={i}
              className="grid grid-cols-[100px_1.5fr_90px_160px_1.4fr_110px] items-center gap-3 rounded px-2 h-10 bg-card/40 animate-pulse"
            >
              <div className="h-5 w-12 rounded-full bg-secondary" />
              <div className="h-4 w-36 rounded bg-secondary" />
              <div className="h-5 w-12 rounded bg-secondary" />
              <div className="h-2.5 w-28 rounded-full bg-secondary" />
              <div className="h-4 w-40 rounded bg-secondary" />
              <div className="h-4 w-12 ml-auto rounded bg-secondary" />
            </div>
          ))}
        </div>
      </div>
    )
  }

  // ── Error State ────────────────────────────────────────────────────────
  if (isError) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full border border-red-500/30 bg-red-500/10">
          <AlertCircle className="h-6 w-6 text-red-400" />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-medium text-red-400">Failed to load event stream</p>
          <p className="text-xs text-muted-foreground max-w-sm">
            {chaosMode
              ? 'Chaos Mode injected an upstream 500 error. Retry to test resilience.'
              : 'An unexpected network error occurred while querying /api/events.'}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={onRetry} className="gap-1.5">
          <RefreshCw className="h-3.5 w-3.5" />
          Retry Request
        </Button>
      </div>
    )
  }

  // ── Empty State ────────────────────────────────────────────────────────
  if (rows.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center">
        <p className="font-mono text-sm text-foreground">No matching events found</p>
        <p className="text-xs text-muted-foreground">
          Adjust your status, method, latency, or search filters.
        </p>
      </div>
    )
  }

  // ── Virtualized Data Grid ──────────────────────────────────────────────
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {/* Sticky Header */}
      <div className="grid shrink-0 grid-cols-[100px_1.5fr_90px_160px_1.4fr_110px] items-center gap-3 border-b border-border bg-card/80 px-4 py-2 text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
        {table.getHeaderGroups().map((headerGroup) =>
          headerGroup.headers.map((header) => (
            <div
              key={header.id}
              className={cn(header.id === 'timestamp' && 'text-right')}
            >
              {header.isPlaceholder
                ? null
                : flexRender(header.column.columnDef.header, header.getContext())}
            </div>
          )),
        )}
      </div>

      {/* Scrollable Virtual Container */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        role="grid"
        aria-label="Webhook events table"
        aria-rowcount={rows.length}
        className="scroll-container relative min-h-0 flex-1 overflow-y-auto"
      >
        <div
          style={{
            height: `${totalSize}px`,
            width: '100%',
            position: 'relative',
          }}
        >
          {virtualRows.map((virtualRow) => {
            const row = rows[virtualRow.index]
            if (!row) return null
            const ev = row.original
            const isSelected = ev.id === selectedEventId

            return (
              <div
                key={row.id}
                role="row"
                aria-rowindex={virtualRow.index + 1}
                aria-selected={isSelected}
                data-event-id={ev.id}
                onClick={() => onSelectEvent(isSelected ? undefined : ev.id)}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: `${virtualRow.size}px`,
                  transform: `translateY(${virtualRow.start}px)`,
                }}
                className={cn(
                  'grid cursor-pointer grid-cols-[100px_1.5fr_90px_160px_1.4fr_110px] items-center gap-3 border-b border-border/50 px-4 transition-colors',
                  isSelected
                    ? 'bg-primary/10 hover:bg-primary/15 ring-1 ring-inset ring-primary/30'
                    : 'hover:bg-accent/50',
                )}
              >
                {row.getVisibleCells().map((cell) => (
                  <div
                    key={cell.id}
                    className={cn(
                      'min-w-0 flex items-center',
                      cell.column.id === 'timestamp' && 'justify-end',
                    )}
                  >
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </div>
                ))}
              </div>
            )
          })}
        </div>

        {/* Infinite scroll footer */}
        {isFetchingNextPage && (
          <div className="flex items-center justify-center gap-2 py-3 text-xs text-muted-foreground font-mono">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
            Loading more events…
          </div>
        )}
      </div>
    </div>
  )
}
