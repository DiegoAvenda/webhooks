import type { ApiEvent, EventType, HttpMethod, EventStatus, LatencyBreakdown, AttemptEntry, WebhookEndpoint, RetryStrategy } from './types'

// ─── Deterministic PRNG (mulberry32) ──────────────────────────────────────────
const mulberry32 = (seed: number) => {
  let s = seed
  return () => {
    s |= 0
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const rand = mulberry32(0xdeadbeef)

const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)] as T

const randInt = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min

// ─── Seed Data ────────────────────────────────────────────────────────────────
const EVENT_TYPES: readonly EventType[] = [
  'payment.succeeded',
  'payment.failed',
  'payment.refunded',
  'invoice.payment_failed',
  'invoice.paid',
  'invoice.created',
  'invoice.updated',
  'invoice.finalized',
  'customer.created',
  'customer.updated',
  'customer.deleted',
  'subscription.created',
  'subscription.updated',
  'subscription.deleted',
  'subscription.trial_will_end',
  'user.created',
  'user.updated',
  'user.deleted',
  'checkout.session.completed',
  'charge.dispute.created',
  'charge.refunded',
  'transfer.created',
  'payout.paid',
  'product.created',
  'product.updated',
  'price.created',
  'price.updated',
  'webhook.delivery.failed',
]

const METHODS: readonly HttpMethod[] = ['POST', 'PUT', 'DELETE', 'POST', 'POST'] // POST weighted
const STATUSES: readonly EventStatus[] = [200, 200, 200, 200, 200, 201, 201, 400, 401, 422, 429, 500, 502, 504]

const ENDPOINTS = [
  'https://api.yourapp.com/webhooks',
  'https://hooks.yourapp.com/events',
  'https://ingest.yourapp.com/v1/events',
  'https://webhook.site/abc123',
  'https://api.yourapp.io/v2/hooks',
]

const USER_AGENTS = [
  'Stripe/1.0 (+https://stripe.com/docs/webhooks)',
  'GitHub-Hookshot/abc1234',
  'Shopify-Webhooks/1.0',
  'SendGrid Event API',
  'Twilio/1.0',
]

const generateLatency = (status: EventStatus): LatencyBreakdown => {
  const isError = status >= 400
  const dns = randInt(1, 15)
  const tls = randInt(10, 60)
  const ttfb = isError ? randInt(500, 3000) : randInt(50, 400)
  const transfer = randInt(5, 80)
  return { dns, tls, ttfb, transfer, total: dns + tls + ttfb + transfer }
}

const generateRequestBody = (type: EventType): Record<string, unknown> => {
  const baseEvent = {
    id: `evt_${Math.random().toString(36).slice(2, 11)}`,
    object: 'event',
    type,
    created: Math.floor(Date.now() / 1000),
    livemode: false,
    api_version: '2024-06-20',
  }

  if (type.startsWith('payment')) {
    return {
      ...baseEvent,
      data: {
        object: {
          id: `pi_${Math.random().toString(36).slice(2, 16)}`,
          object: 'payment_intent',
          amount: randInt(100, 100000),
          currency: pick(['usd', 'eur', 'gbp', 'jpy']),
          status: type === 'payment.succeeded' ? 'succeeded' : 'requires_payment_method',
          customer: `cus_${Math.random().toString(36).slice(2, 11)}`,
          payment_method: `pm_${Math.random().toString(36).slice(2, 11)}`,
        },
      },
    }
  }

  if (type.startsWith('invoice')) {
    return {
      ...baseEvent,
      data: {
        object: {
          id: `in_${Math.random().toString(36).slice(2, 16)}`,
          object: 'invoice',
          amount_due: randInt(1000, 50000),
          amount_paid: type === 'invoice.paid' ? randInt(1000, 50000) : 0,
          currency: 'usd',
          customer: `cus_${Math.random().toString(36).slice(2, 11)}`,
          subscription: `sub_${Math.random().toString(36).slice(2, 11)}`,
          status: type.includes('paid') ? 'paid' : 'open',
        },
      },
    }
  }

  if (type.startsWith('subscription')) {
    return {
      ...baseEvent,
      data: {
        object: {
          id: `sub_${Math.random().toString(36).slice(2, 16)}`,
          object: 'subscription',
          status: type === 'subscription.deleted' ? 'canceled' : 'active',
          customer: `cus_${Math.random().toString(36).slice(2, 11)}`,
          plan: { id: `price_${Math.random().toString(36).slice(2, 11)}`, amount: randInt(999, 9999), currency: 'usd' },
          current_period_end: Math.floor(Date.now() / 1000) + 2592000,
        },
      },
    }
  }

  return {
    ...baseEvent,
    data: {
      object: {
        id: `obj_${Math.random().toString(36).slice(2, 16)}`,
        email: `user${randInt(1, 9999)}@example.com`,
        name: pick(['Alice Johnson', 'Bob Smith', 'Carol Williams', 'David Brown', 'Eve Davis']),
        created: Math.floor(Date.now() / 1000),
      },
    },
  }
}

const generateResponseBody = (status: EventStatus): Record<string, unknown> => {
  if (status >= 200 && status < 300) {
    return { received: true, id: `resp_${Math.random().toString(36).slice(2, 11)}` }
  }
  if (status === 400) return { error: 'bad_request', message: 'Invalid payload structure', code: 'invalid_payload' }
  if (status === 401) return { error: 'unauthorized', message: 'Invalid webhook signature', code: 'invalid_signature' }
  if (status === 422) return { error: 'unprocessable_entity', message: 'Missing required field: type', code: 'validation_error' }
  if (status === 429) return { error: 'rate_limited', message: 'Too many requests', retry_after: 60 }
  if (status === 500) return { error: 'internal_server_error', message: 'An unexpected error occurred', trace_id: `trace_${Math.random().toString(36).slice(2, 11)}` }
  if (status === 502) return { error: 'bad_gateway', message: 'Upstream connection timeout', upstream: 'origin-server-01', timeout_ms: 30000 }
  if (status === 504) return { error: 'gateway_timeout', message: 'The upstream server did not respond in time', timeout_ms: 60000 }
  return { error: 'unknown', message: 'An error occurred' }
}

const generateAttempts = (status: EventStatus, timestamp: string): AttemptEntry[] => {
  const count = status >= 400 ? randInt(1, 3) : 1
  return Array.from({ length: count }, (_, i) => ({
    id: `attempt_${Math.random().toString(36).slice(2, 11)}`,
    timestamp: new Date(new Date(timestamp).getTime() - (count - 1 - i) * 30000).toISOString(),
    status,
    latency: randInt(50, 2000),
    error: status >= 400 ? generateResponseBody(status)['message'] as string : undefined,
  }))
}

// ─── Main Seed Generator ──────────────────────────────────────────────────────
const SEED_SIZE = 10_000
const BASE_TIME = new Date('2026-11-25T00:00:00Z').getTime()

export const seedEvents = (): ApiEvent[] => {
  // Re-seed rand for deterministic output
  const deterministicRand = mulberry32(0xdeadbeef)
  const dpick = <T>(arr: readonly T[]): T => arr[Math.floor(deterministicRand() * arr.length)] as T
  const drandInt = (min: number, max: number) => Math.floor(deterministicRand() * (max - min + 1)) + min
  const drandLatency = (status: EventStatus): LatencyBreakdown => {
    const isError = status >= 400
    const dns = drandInt(1, 15)
    const tls = drandInt(10, 60)
    const ttfb = isError ? drandInt(500, 3000) : drandInt(50, 400)
    const transfer = drandInt(5, 80)
    return { dns, tls, ttfb, transfer, total: dns + tls + ttfb + transfer }
  }

  return Array.from({ length: SEED_SIZE }, (_, i) => {
    const status = dpick(STATUSES)
    const type = dpick(EVENT_TYPES)
    // Spread events over last 30 days
    const timestamp = new Date(BASE_TIME - drandInt(0, 30 * 24 * 60 * 60 * 1000)).toISOString()
    const latency = drandLatency(status)
    const id = `evt_${String(i).padStart(5, '0')}_${Math.abs(Math.sin(i) * 0xffffff | 0).toString(16)}`

    return {
      id,
      type,
      method: dpick(METHODS),
      status,
      latency,
      endpoint: dpick(ENDPOINTS),
      timestamp,
      requestHeaders: {
        'content-type': 'application/json',
        'user-agent': dpick(USER_AGENTS),
        'stripe-signature': `t=${Date.now()},v1=${Math.random().toString(36).slice(2, 50)}`,
        'x-webhook-id': id,
      },
      requestBody: {
        id,
        object: 'event',
        type,
        created: Math.floor(new Date(timestamp).getTime() / 1000),
        livemode: false,
        api_version: '2024-06-20',
        data: {
          object: {
            id: `obj_${i.toString(16)}`,
            amount: drandInt(100, 100000),
            currency: dpick(['usd', 'eur', 'gbp']),
            status: status < 400 ? 'succeeded' : 'failed',
          },
        },
      },
      responseBody: generateResponseBody(status),
      attempts: (() => {
        const count = status >= 400 ? drandInt(1, 3) : 1
        return Array.from({ length: count }, (_, j) => ({
          id: `atm_${i.toString(16)}_${j}`,
          timestamp: new Date(new Date(timestamp).getTime() + j * 30000).toISOString(),
          status,
          latency: latency.total,
          error: status >= 400 ? (generateResponseBody(status)['message'] as string) : undefined,
        }))
      })(),
    } satisfies ApiEvent
  })
}

export const seedEndpoints = (): WebhookEndpoint[] => {
  const fixedRetry: RetryStrategy = { type: 'fixed', maxRetries: 3, delayMs: 5000 }
  const expRetry: RetryStrategy = { type: 'exponential', maxRetries: 5, initialDelayMs: 1000, backoffMultiplier: 2 }

  return [
    {
      id: 'ep_001',
      url: 'https://api.yourapp.com/webhooks',
      description: 'Primary production webhook receiver',
      eventTypes: ['payment.succeeded', 'payment.failed', 'invoice.paid', 'subscription.created'],
      retryStrategy: expRetry,
      customHeaders: [{ key: 'x-api-key', value: 'secret-key-prod' }],
      createdAt: '2026-01-15T10:00:00Z',
      isActive: true,
    },
    {
      id: 'ep_002',
      url: 'https://hooks.yourapp.com/events',
      description: 'Analytics pipeline ingestion endpoint',
      eventTypes: ['user.created', 'user.updated', 'checkout.session.completed', 'charge.refunded'],
      retryStrategy: fixedRetry,
      customHeaders: [
        { key: 'authorization', value: 'Bearer analytics-token' },
        { key: 'x-source', value: 'webhook-inspector' },
      ],
      createdAt: '2026-02-20T14:30:00Z',
      isActive: true,
    },
    {
      id: 'ep_003',
      url: 'https://ingest.yourapp.com/v1/events',
      description: 'Data warehouse sink (disabled)',
      eventTypes: ['payout.paid', 'transfer.created', 'invoice.finalized'],
      retryStrategy: { type: 'exponential', maxRetries: 10, initialDelayMs: 500, backoffMultiplier: 1.5 },
      customHeaders: [],
      createdAt: '2026-03-01T09:00:00Z',
      isActive: false,
    },
  ]
}

// ─── Live event generator (for /poll) ────────────────────────────────────────
let liveEventCounter = SEED_SIZE

export const generateLiveEvent = (): ApiEvent => {
  const i = liveEventCounter++
  const status = pick(STATUSES)
  const type = pick(EVENT_TYPES)
  const timestamp = new Date().toISOString()
  const latency = generateLatency(status)
  const id = `evt_live_${i.toString(16)}_${Date.now().toString(36)}`

  return {
    id,
    type,
    method: pick(METHODS),
    status,
    latency,
    endpoint: pick(ENDPOINTS),
    timestamp,
    requestHeaders: {
      'content-type': 'application/json',
      'user-agent': pick(USER_AGENTS),
      'stripe-signature': `t=${Date.now()},v1=${Math.random().toString(36).slice(2, 50)}`,
      'x-webhook-id': id,
    },
    requestBody: generateRequestBody(type),
    responseBody: generateResponseBody(status),
    attempts: generateAttempts(status, timestamp),
  }
}
