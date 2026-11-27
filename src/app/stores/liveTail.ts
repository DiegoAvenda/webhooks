import { create } from 'zustand'
import type { ApiEvent } from '../../mocks/types'

interface LiveTailState {
  /** Whether the 1500ms polling loop is active */
  readonly isLiveTailActive: boolean
  /** Events buffered while the user is scrolled away or has a drawer open */
  readonly pendingEvents: ApiEvent[]
  /** Scroll offset of the virtualized list (px) */
  readonly scrollOffset: number
  /** Timestamp of the last successful poll */
  readonly lastPollTimestamp: number

  readonly toggleLiveTail: () => void
  readonly setLiveTailActive: (active: boolean) => void
  readonly pushPendingEvents: (events: ApiEvent[]) => void
  /**
   * Flush all buffered events and return them so the caller can inject them
   * into the TanStack Query cache.
   */
  readonly flushPendingEvents: () => ApiEvent[]
  readonly setScrollOffset: (offset: number) => void
  readonly setLastPollTimestamp: (ts: number) => void
}

export const useLiveTailStore = create<LiveTailState>()((set, get) => ({
  isLiveTailActive: false,
  pendingEvents: [],
  scrollOffset: 0,
  lastPollTimestamp: Date.now(),

  toggleLiveTail: () => set((s) => ({ isLiveTailActive: !s.isLiveTailActive })),
  setLiveTailActive: (active) => set({ isLiveTailActive: active }),

  pushPendingEvents: (events) =>
    set((s) => ({ pendingEvents: [...events, ...s.pendingEvents] })),

  flushPendingEvents: () => {
    const { pendingEvents } = get()
    set({ pendingEvents: [] })
    return pendingEvents
  },

  setScrollOffset: (offset) => set({ scrollOffset: offset }),
  setLastPollTimestamp: (ts) => set({ lastPollTimestamp: ts }),
}))
