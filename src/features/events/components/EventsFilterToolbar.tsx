import * as React from 'react'
import * as Popover from '@radix-ui/react-popover'
import { Search, Filter, X, ChevronDown, Clock, Loader2, AlertCircle } from 'lucide-react'
import { Badge, getStatusVariant } from '../../../shared/components/ui/badge'
import { Button } from '../../../shared/components/ui/button'
import { cn } from '../../../shared/lib/utils'
import type { EventStatus, HttpMethod } from '../../../mocks/types'
import type { EventsSearch } from '../searchSchema'

const ALL_STATUSES: readonly EventStatus[] = [200, 201, 400, 401, 422, 429, 500, 502, 504]
const METHODS: readonly HttpMethod[] = ['POST', 'PUT', 'DELETE']
const LATENCY_PRESETS = [
  { label: 'Any', value: undefined },
  { label: '≥ 200ms', value: 200 },
  { label: '≥ 500ms', value: 500 },
  { label: '≥ 1000ms', value: 1000 },
  { label: '≥ 2000ms', value: 2000 },
] as const

interface EventsFilterToolbarProps {
  readonly search: EventsSearch
  readonly totalCount?: number
  readonly loadedCount: number
  readonly isLoading: boolean
  readonly isError: boolean
  readonly onUpdateSearch: (updater: (prev: EventsSearch) => EventsSearch) => void
  readonly onClearAll: () => void
}

export const EventsFilterToolbar = ({
  search,
  totalCount,
  loadedCount,
  isLoading,
  isError,
  onUpdateSearch,
  onClearAll,
}: EventsFilterToolbarProps) => {
  const [searchInput, setSearchInput] = React.useState(search.search ?? '')

  // Sync local input when URL changes externally (e.g. deep-link, Clear all)
  React.useEffect(() => {
    setSearchInput(search.search ?? '')
  }, [search.search])

  // Debounce search input -> URL state
  React.useEffect(() => {
    const trimmed = searchInput.trim()
    const current = search.search ?? ''
    if (trimmed === current) return

    const timer = window.setTimeout(() => {
      onUpdateSearch((prev) => ({
        ...prev,
        search: trimmed.length > 0 ? trimmed : undefined,
      }))
    }, 250)

    return () => window.clearTimeout(timer)
  }, [searchInput, search.search, onUpdateSearch])

  const toggleStatus = (statusCode: EventStatus) => {
    onUpdateSearch((prev) => {
      const current = prev.status ?? []
      const exists = current.includes(statusCode)
      const next = exists
        ? current.filter((s) => s !== statusCode)
        : [...current, statusCode]
      return {
        ...prev,
        status: next.length > 0 ? next : undefined,
      }
    })
  }

  const toggleStatusGroup = (codes: readonly EventStatus[]) => {
    onUpdateSearch((prev) => {
      const current = prev.status ?? []
      const allSelected = codes.every((c) => current.includes(c))
      const next = allSelected
        ? current.filter((c) => !codes.includes(c))
        : Array.from(new Set([...current, ...codes]))
      return {
        ...prev,
        status: next.length > 0 ? next : undefined,
      }
    })
  }

  const hasActiveFilters =
    (search.status && search.status.length > 0) ||
    search.method !== undefined ||
    search.minLatency !== undefined ||
    (search.search !== undefined && search.search.length > 0)

  return (
    <div className="flex shrink-0 flex-col border-b border-border bg-card/50">
      {/* ── Primary Controls Row ─────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-2 px-4 py-2.5">
        {/* Search Input */}
        <div className="relative flex-1 min-w-56 max-w-sm">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search event ID, type, or endpoint…"
            aria-label="Search events"
            className="h-8 w-full rounded-md border border-input bg-background pl-8 pr-7 font-mono text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => {
                setSearchInput('')
                onUpdateSearch((prev) => ({ ...prev, search: undefined }))
              }}
              aria-label="Clear search input"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Status Multi-Select Popover */}
        <Popover.Root>
          <Popover.Trigger asChild>
            <Button
              variant="outline"
              size="sm"
              className={cn(
                'h-8 gap-1.5 font-mono text-xs',
                search.status && search.status.length > 0 && 'border-primary/50 text-foreground',
              )}
            >
              <Filter className="h-3 w-3 text-muted-foreground" />
              Status
              {search.status && search.status.length > 0 && (
                <span className="rounded bg-primary/20 px-1.5 py-0.2 text-[10px] text-primary">
                  {search.status.length}
                </span>
              )}
              <ChevronDown className="h-3 w-3 text-muted-foreground" />
            </Button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              align="start"
              sideOffset={6}
              className="z-50 w-64 rounded-lg border border-border bg-popover p-3 text-popover-foreground shadow-xl"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground">HTTP Status</span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => toggleStatusGroup([200, 201])}
                    className="rounded border border-green-500/30 bg-green-500/10 px-1.5 py-0.5 font-mono text-[10px] text-green-400 hover:bg-green-500/20"
                  >
                    2xx
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleStatusGroup([400, 401, 422, 429])}
                    className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] text-amber-400 hover:bg-amber-500/20"
                  >
                    4xx
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleStatusGroup([500, 502, 504])}
                    className="rounded border border-red-500/30 bg-red-500/10 px-1.5 py-0.5 font-mono text-[10px] text-red-400 hover:bg-red-500/20"
                  >
                    5xx
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {ALL_STATUSES.map((code) => {
                  const selected = search.status?.includes(code) ?? false
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => toggleStatus(code)}
                      className={cn(
                        'flex items-center justify-center rounded-md border px-2 py-1 font-mono text-xs transition-colors',
                        selected
                          ? 'border-primary bg-primary/15 text-foreground'
                          : 'border-border bg-background/50 text-muted-foreground hover:bg-accent',
                      )}
                    >
                      {code}
                    </button>
                  )
                })}
              </div>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>

        {/* Method Filter */}
        <div className="flex items-center rounded-md border border-input bg-background p-0.5">
          <button
            type="button"
            onClick={() => onUpdateSearch((prev) => ({ ...prev, method: undefined }))}
            className={cn(
              'rounded px-2 py-1 font-mono text-xs transition-colors',
              !search.method
                ? 'bg-accent text-accent-foreground'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            ALL
          </button>
          {METHODS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() =>
                onUpdateSearch((prev) => ({
                  ...prev,
                  method: prev.method === m ? undefined : m,
                }))
              }
              className={cn(
                'rounded px-2 py-1 font-mono text-xs transition-colors',
                search.method === m
                  ? 'bg-primary/20 text-primary'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {m}
            </button>
          ))}
        </div>

        {/* Min Latency Popover */}
        <Popover.Root>
          <Popover.Trigger asChild>
            <Button
              variant="outline"
              size="sm"
              className={cn(
                'h-8 gap-1.5 font-mono text-xs',
                search.minLatency !== undefined && 'border-amber-500/50 text-amber-400',
              )}
            >
              <Clock className="h-3 w-3" />
              {search.minLatency !== undefined ? `≥ ${search.minLatency}ms` : 'Latency'}
              <ChevronDown className="h-3 w-3 text-muted-foreground" />
            </Button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              align="start"
              sideOffset={6}
              className="z-50 w-48 rounded-lg border border-border bg-popover p-2 text-popover-foreground shadow-xl"
            >
              <div className="flex flex-col gap-1">
                {LATENCY_PRESETS.map((preset) => {
                  const active = search.minLatency === preset.value
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        onUpdateSearch((prev) => ({ ...prev, minLatency: preset.value }))
                      }
                      className={cn(
                        'flex items-center justify-between rounded-md px-2.5 py-1.5 text-left font-mono text-xs transition-colors',
                        active
                          ? 'bg-primary/20 text-primary'
                          : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                      )}
                    >
                      <span>{preset.label}</span>
                    </button>
                  )
                })}
              </div>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>

        {/* Right-side Telemetry & Count */}
        <div className="ml-auto flex items-center gap-3">
          {isLoading && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
              <span className="font-mono">Fetching…</span>
            </div>
          )}
          {isError && (
            <div className="flex items-center gap-1 text-xs text-red-400">
              <AlertCircle className="h-3.5 w-3.5" />
              <span>Query failed</span>
            </div>
          )}
          {totalCount !== undefined && (
            <span className="font-mono text-xs text-muted-foreground">
              <span className="text-foreground">{loadedCount.toLocaleString()}</span>
              {' / '}
              {totalCount.toLocaleString()} events
            </span>
          )}
        </div>
      </div>

      {/* ── Active Filter Chips Row (only when filters are active) ───── */}
      {hasActiveFilters && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-border/60 bg-background/40 px-4 py-1.5">
          <span className="text-[11px] font-mono text-muted-foreground mr-1">Filters:</span>

          {search.status?.map((s) => (
            <div
              key={s}
              className="flex items-center gap-1 rounded-full border border-border bg-card px-2 py-0.5"
            >
              <Badge variant={getStatusVariant(s)} className="text-[10px] px-1 py-0">
                {s}
              </Badge>
              <button
                type="button"
                className="text-muted-foreground hover:text-foreground"
                onClick={() => toggleStatus(s)}
                aria-label={`Remove status ${s} filter`}
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}

          {search.method && (
            <div className="flex items-center gap-1 rounded-full border border-border bg-card px-2 py-0.5">
              <span className="font-mono text-[10px] text-blue-400">{search.method}</span>
              <button
                type="button"
                className="text-muted-foreground hover:text-foreground"
                onClick={() => onUpdateSearch((prev) => ({ ...prev, method: undefined }))}
                aria-label="Remove method filter"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}

          {search.minLatency !== undefined && (
            <div className="flex items-center gap-1 rounded-full border border-border bg-card px-2 py-0.5">
              <span className="font-mono text-[10px] text-amber-400">
                latency ≥ {search.minLatency}ms
              </span>
              <button
                type="button"
                className="text-muted-foreground hover:text-foreground"
                onClick={() => onUpdateSearch((prev) => ({ ...prev, minLatency: undefined }))}
                aria-label="Remove latency filter"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}

          {search.search && (
            <div className="flex items-center gap-1 rounded-full border border-border bg-card px-2 py-0.5">
              <span className="font-mono text-[10px] text-foreground">"{search.search}"</span>
              <button
                type="button"
                className="text-muted-foreground hover:text-foreground"
                onClick={() => onUpdateSearch((prev) => ({ ...prev, search: undefined }))}
                aria-label="Remove search filter"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}

          <Button
            variant="ghost"
            size="sm"
            className="ml-auto h-6 px-2 text-xs text-muted-foreground hover:text-foreground"
            onClick={onClearAll}
          >
            Clear all
          </Button>
        </div>
      )}
    </div>
  )
}
