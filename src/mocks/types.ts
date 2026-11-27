// Domain types for the MSW in-memory engine
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH'

export type EventType =
  | 'payment.succeeded'
  | 'payment.failed'
  | 'payment.refunded'
  | 'invoice.payment_failed'
  | 'invoice.paid'
  | 'invoice.created'
  | 'invoice.updated'
  | 'invoice.finalized'
  | 'customer.created'
  | 'customer.updated'
  | 'customer.deleted'
  | 'subscription.created'
  | 'subscription.updated'
  | 'subscription.deleted'
  | 'subscription.trial_will_end'
  | 'user.created'
  | 'user.updated'
  | 'user.deleted'
  | 'checkout.session.completed'
  | 'charge.dispute.created'
  | 'charge.refunded'
  | 'transfer.created'
  | 'payout.paid'
  | 'product.created'
  | 'product.updated'
  | 'price.created'
  | 'price.updated'
  | 'webhook.delivery.failed'

export type EventStatus =
  | 200
  | 201
  | 400
  | 401
  | 422
  | 429
  | 500
  | 502
  | 504

export type ReplayStatus = 'retrying' | 'success' | 'failed'

export interface LatencyBreakdown {
  readonly dns: number
  readonly tls: number
  readonly ttfb: number
  readonly transfer: number
  readonly total: number
}

export interface AttemptEntry {
  readonly id: string
  readonly timestamp: string
  readonly status: EventStatus
  readonly latency: number
  readonly error?: string
}

export interface ApiEvent {
  readonly id: string
  readonly type: EventType
  readonly method: HttpMethod
  readonly status: EventStatus
  readonly latency: LatencyBreakdown
  readonly endpoint: string
  readonly timestamp: string
  readonly requestHeaders: Record<string, string>
  readonly requestBody: Record<string, unknown>
  readonly responseBody: Record<string, unknown>
  readonly attempts: AttemptEntry[]
  readonly replayStatus?: ReplayStatus
}

export interface WebhookEndpoint {
  readonly id: string
  readonly url: string
  readonly description: string
  readonly eventTypes: EventType[]
  readonly retryStrategy: RetryStrategy
  readonly customHeaders: CustomHeader[]
  readonly createdAt: string
  readonly isActive: boolean
}

export interface CustomHeader {
  readonly key: string
  readonly value: string
}

export type RetryStrategy =
  | {
      readonly type: 'fixed'
      readonly maxRetries: number
      readonly delayMs: number
    }
  | {
      readonly type: 'exponential'
      readonly maxRetries: number
      readonly initialDelayMs: number
      readonly backoffMultiplier: number
    }

export interface PaginatedResponse<T> {
  readonly data: T[]
  readonly nextCursor: string | null
  readonly hasMore: boolean
  readonly total: number
}

export interface ReplayResponse {
  readonly success: boolean
  readonly eventId: string
  readonly attempt: AttemptEntry
  readonly error?: string
}
