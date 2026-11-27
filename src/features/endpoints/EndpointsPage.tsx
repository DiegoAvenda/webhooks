import * as React from 'react'
import { Plus, Webhook } from 'lucide-react'
import { Button } from '../../shared/components/ui/button'
import { Badge } from '../../shared/components/ui/badge'
import { useQuery } from '@tanstack/react-query'
import { fetchWithChaos } from '../../shared/lib/fetchWithChaos'
import { useChaosStore } from '../../app/stores/chaos'
import type { WebhookEndpoint } from '../../mocks/types'
import { EndpointFormModal } from './components/EndpointFormModal'

const fetchEndpoints = async () => {
  const res = await fetchWithChaos('/api/endpoints')
  if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status })
  const json = (await res.json()) as { data: WebhookEndpoint[] }
  return json.data
}

export const EndpointsPage = () => {
  const [modalOpen, setModalOpen] = React.useState(false)
  const chaosMode = useChaosStore((s) => s.chaosMode)
  const { data: endpoints = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['endpoints', chaosMode],
    queryFn: fetchEndpoints,
  })

  return (
    <div className="flex h-full flex-col gap-0">
      {/* ── Header ───────────────────────────────────────────────────── */}
      <div className="flex shrink-0 items-center justify-between border-b border-border bg-card/50 px-4 py-3">
        <div className="flex items-center gap-2">
          <Webhook className="h-4 w-4 text-muted-foreground" />
          <h1 className="text-sm font-semibold">Webhook Endpoints</h1>
          {!isLoading && (
            <Badge variant="secondary" className="font-mono text-xs">
              {endpoints.length}
            </Badge>
          )}
        </div>
        <Button size="sm" className="gap-1.5 text-xs" onClick={() => setModalOpen(true)}>
          <Plus className="h-3.5 w-3.5" />
          New Endpoint
        </Button>
      </div>

      {/* ── Endpoint List ─────────────────────────────────────────────── */}
      <div className="scroll-container flex-1 overflow-y-auto p-4 space-y-3">
        {isLoading && (
          <div className="space-y-3">
            {Array.from({ length: 3 }, (_, i) => (
              <div
                key={i}
                className="h-24 rounded-lg border border-border bg-card animate-pulse"
              />
            ))}
          </div>
        )}

        {isError && (
          <div className="flex flex-col items-center gap-3 py-16 text-center">
            <p className="text-sm text-red-400">Failed to load endpoints</p>
            <Button variant="outline" size="sm" onClick={() => void refetch()}>
              Retry
            </Button>
          </div>
        )}

        {!isLoading && !isError && endpoints.map((ep) => (
          <div
            key={ep.id}
            className="rounded-lg border border-border bg-card p-4 hover:border-border/80 transition-colors"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-xs text-foreground break-all">{ep.url}</span>
                  <Badge variant={ep.isActive ? 'status2xx' : 'secondary'} className="shrink-0">
                    {ep.isActive ? 'active' : 'disabled'}
                  </Badge>
                </div>
                {ep.description && (
                  <p className="mt-1 text-xs text-muted-foreground">{ep.description}</p>
                )}
                <div className="mt-2 flex flex-wrap gap-1">
                  {ep.eventTypes.slice(0, 4).map((type) => (
                    <Badge key={type} variant="outline" className="text-[10px] px-1.5">
                      {type}
                    </Badge>
                  ))}
                  {ep.eventTypes.length > 4 && (
                    <Badge variant="outline" className="text-[10px] px-1.5">
                      +{ep.eventTypes.length - 4} more
                    </Badge>
                  )}
                </div>
              </div>
              <div className="shrink-0 text-right space-y-0.5">
                <p className="text-[10px] font-mono text-muted-foreground">
                  {ep.retryStrategy.type === 'exponential' ? 'Exponential' : 'Fixed'} retry
                </p>
                <p className="text-[10px] font-mono text-muted-foreground">
                  {ep.retryStrategy.maxRetries} retries · {ep.customHeaders.length} headers
                </p>
              </div>
            </div>
          </div>
        ))}

        {!isLoading && !isError && endpoints.length === 0 && (
          <div className="flex flex-col items-center gap-3 py-16 text-center">
            <Webhook className="h-8 w-8 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">No endpoints configured yet</p>
            <Button size="sm" className="gap-1.5" onClick={() => setModalOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Add your first endpoint
            </Button>
          </div>
        )}
      </div>

      <EndpointFormModal open={modalOpen} onOpenChange={setModalOpen} />
    </div>
  )
}
