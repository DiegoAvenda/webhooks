import { create } from 'zustand'

interface ChaosState {
  readonly chaosMode: boolean
  readonly toggleChaosMode: () => void
  readonly setChaosMode: (enabled: boolean) => void
}

export const useChaosStore = create<ChaosState>()((set) => ({
  chaosMode: false,
  toggleChaosMode: () => set((s) => ({ chaosMode: !s.chaosMode })),
  setChaosMode: (enabled) => set({ chaosMode: enabled }),
}))
