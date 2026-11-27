import { describe, expect, it } from 'vitest'
import { endpointFormSchema } from './endpointSchema'

const validBase = {
  url: 'https://api.yourapp.com/webhooks',
  description: 'Primary receiver',
  customHeaders: [{ key: 'x-api-key', value: 'secret' }],
  eventTypes: ['payment.succeeded'],
  retryType: 'exponential' as const,
  maxRetries: 5,
  initialDelayMs: 1000,
  backoffMultiplier: 2,
}

describe('endpointFormSchema', () => {
  it('accepts valid HTTPS endpoint with exponential backoff', () => {
    const res = endpointFormSchema.safeParse(validBase)
    expect(res.success).toBe(true)
  })

  it('rejects non-HTTPS URLs', () => {
    const res = endpointFormSchema.safeParse({
      ...validBase,
      url: 'http://api.yourapp.com/webhooks',
    })
    expect(res.success).toBe(false)
  })

  it('rejects duplicate custom header keys (case-insensitive)', () => {
    const res = endpointFormSchema.safeParse({
      ...validBase,
      customHeaders: [
        { key: 'X-Api-Key', value: 'a' },
        { key: 'x-api-key', value: 'b' },
      ],
    })
    expect(res.success).toBe(false)
  })

  it('requires at least 1 event type', () => {
    const res = endpointFormSchema.safeParse({
      ...validBase,
      eventTypes: [],
    })
    expect(res.success).toBe(false)
  })

  it('validates fixed delay strategy conditionally', () => {
    const validFixed = endpointFormSchema.safeParse({
      ...validBase,
      retryType: 'fixed',
      delayMs: 3000,
    })
    expect(validFixed.success).toBe(true)

    const invalidFixed = endpointFormSchema.safeParse({
      ...validBase,
      retryType: 'fixed',
      delayMs: 10,
    })
    expect(invalidFixed.success).toBe(false)
  })
})
