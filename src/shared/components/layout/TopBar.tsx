import { Link, useRouterState } from '@tanstack/react-router'
import { Activity, Skull, Radio, Zap } from 'lucide-react'
import { Switch } from '../ui/switch'
import { Button } from '../ui/button'
import { Tooltip, TooltipTrigger, TooltipContent } from '../ui/tooltip'
import { useChaosStore } from '../../../app/stores/chaos'
import { useLiveTailStore } from '../../../app/stores/liveTail'
import { cn } from '../../lib/utils'

const NAV_ITEMS = [
  { to: '/events', label: 'Events' },
  { to: '/endpoints', label: 'Endpoints' },
] as const

export const TopBar = () => {
  const { chaosMode, toggleChaosMode } = useChaosStore()
  const { isLiveTailActive, toggleLiveTail, pendingEvents } = useLiveTailStore()
  const routerState = useRouterState()
  const pathname = routerState.location.pathname

  return (
    <header className="flex h-12 shrink-0 items-center gap-4 border-b border-border bg-card px-4">
      {/* ── Brand ─────────────────────────────────────────────────── */}
      <div className="flex items-center gap-2">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary/10 ring-1 ring-primary/30">
          <Activity className="h-4 w-4 text-primary" />
        </div>
        <span className="font-mono text-sm font-semibold tracking-tight text-foreground">
          webhook<span className="text-primary">inspector</span>
        </span>
      </div>

      {/* ── Nav ───────────────────────────────────────────────────── */}
      <nav className="flex items-center gap-1 ml-4">
        {NAV_ITEMS.map(({ to, label }) => {
          const isActive = pathname.startsWith(to)
          return (
            <Link
              key={to}
              to={to}
              className={cn(
                'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-accent text-accent-foreground'
                  : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground',
              )}
            >
              {label}
            </Link>
          )
        })}
      </nav>

      {/* ── Spacer ────────────────────────────────────────────────── */}
      <div className="flex-1" />

      {/* ── Live-Tail toggle ──────────────────────────────────────── */}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant={isLiveTailActive ? 'default' : 'outline'}
            size="sm"
            onClick={toggleLiveTail}
            className={cn(
              'gap-1.5 font-mono text-xs',
              isLiveTailActive && 'bg-green-500/20 text-green-400 border border-green-500/40 hover:bg-green-500/30',
            )}
          >
            <Radio
              className={cn('h-3.5 w-3.5', isLiveTailActive && 'animate-pulse')}
            />
            Live-Tail
            {pendingEvents.length > 0 && (
              <span className="ml-1 rounded-full bg-green-500 px-1.5 py-0.5 text-[10px] font-bold text-black">
                {pendingEvents.length}
              </span>
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">
          {isLiveTailActive
            ? 'Live-Tail active — polling every 1.5 s'
            : 'Start Live-Tail to stream events in real time'}
        </TooltipContent>
      </Tooltip>

      {/* ── Chaos Mode toggle ─────────────────────────────────────── */}
      <Tooltip>
        <TooltipTrigger asChild>
          <div
            className={cn(
              'flex items-center gap-2 rounded-md border px-3 py-1.5 cursor-pointer transition-colors',
              chaosMode
                ? 'border-red-500/40 bg-red-500/10'
                : 'border-border bg-transparent hover:bg-accent/40',
            )}
            onClick={toggleChaosMode}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') toggleChaosMode() }}
            aria-pressed={chaosMode}
            aria-label="Toggle Chaos Mode"
          >
            <Skull
              className={cn(
                'h-3.5 w-3.5 transition-colors',
                chaosMode ? 'text-red-400' : 'text-muted-foreground',
              )}
            />
            <span
              className={cn(
                'text-xs font-medium font-mono',
                chaosMode ? 'text-red-400' : 'text-muted-foreground',
              )}
            >
              Chaos
            </span>
            <Switch
              checked={chaosMode}
              onCheckedChange={toggleChaosMode}
              className={cn(chaosMode && '[&>[data-state=checked]]:bg-red-500')}
              aria-label="Chaos Mode switch"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="max-w-56 text-center">
          <p className="font-semibold text-red-400">Chaos Mode</p>
          <p className="mt-0.5 text-muted-foreground">
            Injects +2 s delay and 30% forced 500 errors on all read requests.
            Tests skeleton states and retry resilience.
          </p>
        </TooltipContent>
      </Tooltip>

      {/* ── Status dot ────────────────────────────────────────────── */}
      <Tooltip>
        <TooltipTrigger asChild>
          <div className="flex items-center gap-1.5 pl-2 border-l border-border">
            <Zap className="h-3.5 w-3.5 text-primary" />
            <span className="text-xs text-muted-foreground font-mono">MSW</span>
            <div className="h-1.5 w-1.5 rounded-full bg-green-500" />
          </div>
        </TooltipTrigger>
        <TooltipContent side="bottom">MSW is active — all API calls are mocked</TooltipContent>
      </Tooltip>
    </header>
  )
}
