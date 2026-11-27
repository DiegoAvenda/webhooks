import { z } from 'zod'
import type { EventType, RetryStrategy } from '../../mocks/types'

export const SELECTABLE_EVENT_TYPES: readonly EventType[] = [
  'payment.succeeded',
  'payment.failed',
  'payment.refunded',
  'invoice.payment_failed',
  'invoice.paid',
  'invoice.created',
  'invoice.finalized',
  'customer.created',
  'customer.updated',
  'subscription.created',
  'subscription.updated',
  'subscription.deleted',
  'user.created',
  'checkout.session.completed',
  'charge.dispute.created',
  'charge.refunded',
  'payout.paid',
  'webhook.delivery.failed',
]

export const endpointFormSchema = z
  .object({
    url: z
      .string()
      .trim()
      .url('Enter a valid URL')
      .refine((val) => val.startsWith('https://'), {
        message: 'Destination URL must use HTTPS (https://)',
      }),
    description: z.string().trim().max(200, 'Max 200 characters').optional(),
    customHeaders: z.array(
      z.object({
        key: z.string().trim(),
        value: z.string().trim(),
      }),
    ),
    eventTypes: z
      .array(z.string())
      .min(1, 'Select at least one subscribed event type'),
    retryType: z.enum(['fixed', 'exponential']),
    maxRetries: z.number().int().min(1, 'Min 1 retry').max(10, 'Max 10 retries'),
    delayMs: z.number().int().optional(),
    initialDelayMs: z.number().int().optional(),
    backoffMultiplier: z.number().optional(),
  })
  .superRefine((data, ctx) => {
    // Validate custom headers: non-empty & case-insensitive unique keys
    const seenKeys = new Set<string>()
    data.customHeaders.forEach((header, idx) => {
      if (!header.key) {
        ctx.addIssue({
          code: 'custom',
          message: 'Header key is required',
          path: ['customHeaders', idx, 'key'],
        })
      } else {
        const lower = header.key.toLowerCase()
        if (seenKeys.has(lower)) {
          ctx.addIssue({
            code: 'custom',
            message: 'Header keys must be unique',
            path: ['customHeaders', idx, 'key'],
          })
        }
        seenKeys.add(lower)
      }

      if (!header.value) {
        ctx.addIssue({
          code: 'custom',
          message: 'Header value is required',
          path: ['customHeaders', idx, 'value'],
        })
      }
    })

    // Validate conditional retry strategy fields
    if (data.retryType === 'fixed') {
      if (data.delayMs === undefined || Number.isNaN(data.delayMs) || data.delayMs < 100 || data.delayMs > 300_000) {
        ctx.addIssue({
          code: 'custom',
          message: 'Fixed delay must be between 100ms and 300,000ms',
          path: ['delayMs'],
        })
      }
    } else {
      if (
        data.initialDelayMs === undefined ||
        Number.isNaN(data.initialDelayMs) ||
        data.initialDelayMs < 100 ||
        data.initialDelayMs > 60_000
      ) {
        ctx.addIssue({
          code: 'custom',
          message: 'Initial delay must be between 100ms and 60,000ms',
          path: ['initialDelayMs'],
        })
      }
      if (
        data.backoffMultiplier === undefined ||
        Number.isNaN(data.backoffMultiplier) ||
        data.backoffMultiplier < 1.1 ||
        data.backoffMultiplier > 10
      ) {
        ctx.addIssue({
          code: 'custom',
          message: 'Backoff multiplier must be between 1.1 and 10',
          path: ['backoffMultiplier'],
        })
      }
    }
  })

export type EndpointFormValues = z.infer<typeof endpointFormSchema>

export const toRetryStrategyPayload = (values: EndpointFormValues): RetryStrategy => {
  if (values.retryType === 'fixed') {
    return {
      type: 'fixed',
      maxRetries: values.maxRetries,
      delayMs: values.delayMs ?? 5000,
    }
  }
  return {
    type: 'exponential',
    maxRetries: values.maxRetries,
    initialDelayMs: values.initialDelayMs ?? 1000,
    backoffMultiplier: values.backoffMultiplier ?? 2,
  }
}
