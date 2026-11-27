# Webhook Inspector Console

A production-grade B2B SaaS **Real-Time API Observability & Webhook Inspector Console** (inspired by Stripe Event Logs and Axiom), engineered to run **100% client-side** with zero external backend dependencies via **Mock Service Worker (MSW)** in browser mode.

---

## Core Architecture & Features

- **100% Client-Side Stateful Engine (`src/mocks/`)**: Deterministic `mulberry32` PRNG seeds **10,000** realistic webhook events across 28 event types, 5 endpoints, and 14 HTTP status codes, with cursor-based pagination, live-tail polling (`/api/events/poll`), and stateful webhook replay (`/api/events/:id/replay` with 1.5s latency and a 25% simulated HTTP 502 failure rate).
- **Global Chaos Mode (`src/app/stores/chaos.ts`)**: Top-bar toggle injects an `x-chaos-mode: true` header on all requests. MSW responds with a **+2000ms artificial delay** and a **30% forced HTTP 500 error rate** to test loading skeletons, retry backoff, and error recovery live.
- **60fps Virtualized Data Grid (`src/features/events/components/EventsTable.tsx`)**: Powered by `@tanstack/react-table` + `@tanstack/react-virtual` inside a fixed-height scroll container (`44px` rows, `overscan: 6`) keeping fewer than 35 DOM rows mounted regardless of dataset size, with `ArrowUp` / `ArrowDown` / `Escape` keyboard navigation.
- **Smart Live-Tail Buffer (`src/app/stores/liveTail.ts`)**: Polls `/api/events/poll` every `1500ms`. When the user is scrolled down (`scrollOffset > 40px`) or inspecting an event (`?eventId=...`), incoming events are queued in Zustand and surfaced via a floating **`↑ {count} new events`** pill to prevent layout shift. Clicking the pill flushes the queue into the TanStack Query cache and smoothly scrolls to the top.
- **Event Inspector Drawer & Optimistic Replay (`src/features/events/components/EventInspectorDrawer.tsx`)**: Displays full metadata, a segmented **Latency Breakdown** bar (DNS, TLS, TTFB, Transfer), copyable Request/Response/Headers tabs, Attempt History timeline, and an optimistic **Replay Webhook** mutation with clean cache rollback and failure recording on HTTP 502.
- **Endpoint & Retry Policy Builder (`src/features/endpoints/components/EndpointFormModal.tsx`)**: Built with `react-hook-form` + `zod` featuring HTTPS URL validation, `useFieldArray` custom headers (with case-insensitive uniqueness validation), multi-select event types, and `zod.superRefine()` conditional validation for **Fixed Delay** vs. **Exponential Backoff**.
- **Strict Functional Paradigm**: Pure functions, custom hooks, and discriminated unions only — **zero ES6 classes** and **zero `any` types** under TypeScript strict mode.

---

## State Boundaries: URL State vs. Server Cache vs. Client Ephemeral State

A core architectural invariant of this application is keeping each category of state in its single authoritative layer:

| State Layer | Tooling | Source of Truth For | Why It Lives Here |
|---|---|---|---|
| **URL State** | `@tanstack/react-router` + `zod` | `status[]`, `method`, `minLatency`, `search`, `eventId` | Shareable, reload-safe, deep-linkable. Reloading `/events?status=500&minLatency=800&eventId=evt_00042` immediately hydrates filters, triggers matching queries, and opens the Inspector Drawer. |
| **Server Cache** | `@tanstack/react-query` | Paginated event stream (`useInfiniteQuery`), single-event deep-link fallback, webhook endpoints, optimistic replay mutations | Owns async lifecycle, cursor pagination, background retries (skipping 4xx), and deterministic cache updates/rollbacks (`queryClient.setQueryData`). |
| **Client Ephemeral State** | `zustand` | `chaosMode` toggle, `isLiveTailActive`, `pendingEvents` queue, `scrollOffset` | High-frequency or UI-only state (`scrollOffset`, buffered live-tail queue) that should never pollute browser history or trigger server refetches. |

---

## Folder Structure

```text
src/
├── app/            # TanStack Router tree, QueryClient config, Zustand stores, Providers
├── features/
│   ├── events/     # Search schema, infinite/replay API hooks, FilterToolbar, Virtualized Table, Inspector Drawer
│   └── endpoints/  # Zod endpoint schema, EndpointFormModal (RHF + useFieldArray), EndpointsPage
├── mocks/          # MSW browser worker, 10,000-event deterministic seed, in-memory DB, route handlers
└── shared/         # Reusable Radix/shadcn UI primitives, Chaos-aware fetch, formatting helpers
```

---

## Getting Started

```bash
# Install dependencies
pnpm install

# Start development server (MSW initializes automatically)
pnpm dev
```

Open `http://localhost:5173` and check the browser console for `[MSW] Mocking enabled.`.

---

## Verification & Quality Commands

```bash
# TypeScript strict check
pnpm tsc --noEmit

# Production static build
pnpm build

# Unit tests (Vitest)
pnpm test

# E2E tests (Playwright)
pnpm test:e2e

# Linting & formatting (Biome)
pnpm check
```
