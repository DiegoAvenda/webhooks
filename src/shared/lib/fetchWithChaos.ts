import { useChaosStore } from '../../app/stores/chaos'

/**
 * Chaos-aware fetch: injects `x-chaos-mode: true` header when Chaos Mode
 * is active so MSW can apply the 2 s delay + 30 % forced 500 error rate.
 */
export const fetchWithChaos = async (
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> => {
  const chaosMode = useChaosStore.getState().chaosMode
  const headers = new Headers(init?.headers)
  if (chaosMode) headers.set('x-chaos-mode', 'true')
  const response = await fetch(input, { ...init, headers })
  return response
}
