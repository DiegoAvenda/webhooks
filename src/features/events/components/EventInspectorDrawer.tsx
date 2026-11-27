import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Check,
  Copy,
  Loader2,
  RotateCw,
  AlertCircle,
  Clock,
  Globe,
  CheckCircle2,
  XCircle,
} from 'lucide-react'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '../../../shared/components/ui/sheet'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../../shared/components/ui/tabs'
import { Badge, getStatusVariant } from '../../../shared/components/ui/badge'
import { Button } from '../../../shared/components/ui/button'
import { cn, formatLatency, formatRelativeTime } from '../../../shared/lib/utils'
import { fetchEventById, singleEventQueryKey } from '../api'
import type { ApiEvent } from '../../../mocks/types'

interface EventInspectorDrawerProps {
  readonly eventId?: string
  readonly cachedEvent?: ApiEvent
  readonly chaosMode: boolean
  readonly isReplaying: boolean
  readonly onClose: () => void
  readonly onReplay: (eventId: string) => void
}

const CopyButton = ({ text, label = 'Copy' }: { readonly text: string; readonly label?: string }) => {
  const [copied, setCopied] = React.useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard API fallback ignored in non-secure contexts
    }
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={() => void handleCopy()}
      className="h-7 gap-1 px-2 font-mono text-[11px] text-muted-foreground hover:text-foreground"
    >
      {copied ? (
        <>
          <Check className="h-3 w-3 text-green-400" />
          <span className="text-green-400">Copied</span>
        </>
      ) : (
        <>
          <Copy className="h-3 w-3" />
          <span>{label}</span>
        </>
      )}
    </Button>
  )
}

const LatencyBreakdownBar = ({ event }: { readonly event: ApiEvent }) => {
  const { dns, tls, ttfb, transfer, total } = event.latency
  const safeTotal = Math.max(total, 1)

  const segments = [
    { label: 'DNS', value: dns, color: 'bg-sky-400', pct: (dns / safeTotal) * 100 },
    { label: 'TLS', value: tls, color: 'bg-violet-400', pct: (tls / safeTotal) * 100 },
    { label: 'TTFB', value: ttfb, color: 'bg-amber-400', pct: (ttfb / safeTotal) * 100 },
    { label: 'Transfer', value: transfer, color: 'bg-emerald-400', pct: (transfer / safeTotal) * 100 },
  ]

  return (
    <div className="rounded-lg border border-border bg-background/60 p-3 space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-xs font-medium text-foreground">
          <Clock className="h-3.5 w-3.5 text-muted-foreground" />
          Latency Breakdown
        </span>
        <span className="font-mono text-xs font-semibold text-foreground tabular-nums">
          {formatLatency(total)} total
        </span>
      </div>

      {/* Stacked Segment Bar */}
      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-secondary">
        {segments.map((seg) => (
          <div
            key={seg.label}
            title={`${seg.label}: ${seg.value}ms`}
            style={{ width: `${Math.max(seg.pct, 2)}%` }}
            className={cn('h-full transition-all', seg.color)}
          />
        ))}
      </div>

      {/* Legend */}
      <div className="grid grid-cols-4 gap-2 pt-0.5">
        {segments.map((seg) => (
          <div key={seg.label} className="flex flex-col">
            <div className="flex items-center gap-1.5">
              <span className={cn('h-2 w-2 rounded-full', seg.color)} />
              <span className="font-mono text-[10px] text-muted-foreground">{seg.label}</span>
            </div>
            <span className="font-mono text-xs font-medium text-foreground tabular-nums pl-3.5">
              {seg.value}ms
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

export const EventInspectorDrawer = ({
  eventId,
  cachedEvent,
  chaosMode,
  isReplaying,
  onClose,
  onReplay,
}: EventInspectorDrawerProps) => {
  // Deep-link fallback: fetch individual event if not yet loaded in infinite pages
  const singleQuery = useQuery({
    queryKey: singleEventQueryKey(eventId ?? '', chaosMode),
    queryFn: () => fetchEventById(eventId!),
    enabled: Boolean(eventId) && !cachedEvent,
  })

  const event = cachedEvent ?? singleQuery.data
  const canReplay = event !== undefined && (event.status >= 400 || event.replayStatus === 'retrying')
  const isRetrying = event?.replayStatus === 'retrying' || isReplaying

  return (
    <Sheet open={Boolean(eventId)} onOpenChange={(open) => { if (!open) onClose() }}>
      <SheetContent className="p-0">
        <SheetHeader className="pr-10">
          <div className="flex items-center gap-2 flex-wrap">
            {event && (
              <Badge variant={getStatusVariant(event.status, event.replayStatus)}>
                {event.replayStatus === 'retrying' ? 'RETRYING' : event.status}
              </Badge>
            )}
            <SheetTitle className="font-mono text-sm">
              {event?.type ?? 'Event Inspector'}
            </SheetTitle>
          </div>
          <SheetDescription className="flex items-center gap-2 font-mono text-xs">
            <span className="truncate">{eventId}</span>
            {eventId && <CopyButton text={eventId} label="Copy ID" />}
          </SheetDescription>
        </SheetHeader>

        {/* Body */}
        <div className="scroll-container flex-1 overflow-y-auto p-6 space-y-5">
          {!event && singleQuery.isLoading && (
            <div className="flex flex-col items-center justify-center gap-3 py-16">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
              <p className="font-mono text-xs text-muted-foreground">Loading event {eventId}…</p>
            </div>
          )}

          {!event && singleQuery.isError && (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
              <AlertCircle className="h-7 w-7 text-red-400" />
              <p className="text-sm font-medium text-red-400">Could not load event</p>
              <p className="font-mono text-xs text-muted-foreground">
                {singleQuery.error instanceof Error ? singleQuery.error.message : 'Not found'}
              </p>
              <Button variant="outline" size="sm" onClick={() => void singleQuery.refetch()}>
                Retry
              </Button>
            </div>
          )}

          {event && (
            <>
              {/* Metadata Card + Replay Action */}
              <div className="rounded-lg border border-border bg-background/60 p-3.5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Globe className="h-3.5 w-3.5 shrink-0" />
                      <span className="font-mono text-xs text-foreground break-all">
                        {event.method} {event.endpoint}
                      </span>
                    </div>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {new Date(event.timestamp).toLocaleString()} ({formatRelativeTime(event.timestamp)})
                    </p>
                  </div>

                  {canReplay && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={isRetrying}
                      onClick={() => onReplay(event.id)}
                      className="shrink-0 gap-1.5 font-mono text-xs"
                    >
                      <RotateCw className={cn('h-3.5 w-3.5', isRetrying && 'animate-spin')} />
                      {isRetrying ? 'Replaying…' : 'Replay Webhook'}
                    </Button>
                  )}
                </div>
              </div>

              {/* Visual Latency Breakdown */}
              <LatencyBreakdownBar event={event} />

              {/* Payloads & Attempts Tabs */}
              <Tabs defaultValue="request" className="w-full">
                <TabsList className="w-full justify-start">
                  <TabsTrigger value="request">Request</TabsTrigger>
                  <TabsTrigger value="response">Response</TabsTrigger>
                  <TabsTrigger value="headers">Headers</TabsTrigger>
                  <TabsTrigger value="attempts">
                    Attempts ({event.attempts.length})
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="request" className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] text-muted-foreground">
                      JSON Payload
                    </span>
                    <CopyButton text={JSON.stringify(event.requestBody, null, 2)} />
                  </div>
                  <pre className="scroll-container max-h-80 overflow-auto rounded-lg border border-border bg-background p-3 font-mono text-xs text-foreground">
                    {JSON.stringify(event.requestBody, null, 2)}
                  </pre>
                </TabsContent>

                <TabsContent value="response" className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] text-muted-foreground">
                      Response Body
                    </span>
                    <CopyButton text={JSON.stringify(event.responseBody, null, 2)} />
                  </div>
                  <pre className="scroll-container max-h-80 overflow-auto rounded-lg border border-border bg-background p-3 font-mono text-xs text-foreground">
                    {JSON.stringify(event.responseBody, null, 2)}
                  </pre>
                </TabsContent>

                <TabsContent value="headers" className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] text-muted-foreground">
                      Request Headers
                    </span>
                    <CopyButton text={JSON.stringify(event.requestHeaders, null, 2)} />
                  </div>
                  <div className="rounded-lg border border-border bg-background divide-y divide-border/60">
                    {Object.entries(event.requestHeaders).map(([k, v]) => (
                      <div key={k} className="grid grid-cols-[140px_1fr] gap-2 px-3 py-2 font-mono text-xs">
                        <span className="text-muted-foreground truncate">{k}</span>
                        <span className="text-foreground break-all">{v}</span>
                      </div>
                    ))}
                  </div>
                </TabsContent>

                <TabsContent value="attempts" className="space-y-2.5">
                  {event.attempts.map((attempt, idx) => {
                    const ok = attempt.status >= 200 && attempt.status < 300
                    return (
                      <div
                        key={attempt.id}
                        className="rounded-lg border border-border bg-background p-3 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {ok ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-green-400" />
                            ) : (
                              <XCircle className="h-3.5 w-3.5 text-red-400" />
                            )}
                            <span className="font-mono text-xs font-medium">
                              Attempt #{idx + 1}
                            </span>
                            <Badge variant={getStatusVariant(attempt.status)}>
                              {attempt.status}
                            </Badge>
                          </div>
                          <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                            {formatLatency(attempt.latency)} · {formatRelativeTime(attempt.timestamp)}
                          </span>
                        </div>
                        {attempt.error && (
                          <pre className="mt-1.5 overflow-x-auto rounded bg-red-500/10 border border-red-500/20 p-2 font-mono text-[11px] text-red-300 whitespace-pre-wrap">
                            {attempt.error}
                          </pre>
                        )}
                      </div>
                    )
                  })}
                </TabsContent>
              </Tabs>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
