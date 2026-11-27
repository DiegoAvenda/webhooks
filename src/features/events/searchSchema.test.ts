import { describe, expect, it } from 'vitest'
import { eventsSearchSchema } from './searchSchema'

describe('eventsSearchSchema', () => {
  it('parses valid deep-link search params', () => {
    const result = eventsSearchSchema.safeParse({
      status: [500, 502],
      method: 'POST',
      minLatency: 800,
      search: 'evt_00042',
      eventId: 'evt_00042_abc',
    })
    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data).toEqual({
        status: [500, 502],
        method: 'POST',
        minLatency: 800,
        search: 'evt_00042',
        eventId: 'evt_00042_abc',
      })
    }
  })

  it('coerces single number and comma-separated status strings from URL', () => {
    const single = eventsSearchSchema.safeParse({ status: 500, minLatency: '800' })
    expect(single.success).toBe(true)
    if (single.success) {
      expect(single.data.status).toEqual([500])
      expect(single.data.minLatency).toBe(800)
    }

    const csv = eventsSearchSchema.safeParse({ status: '500,502' })
    expect(csv.success).toBe(true)
    if (csv.success) {
      expect(csv.data.status).toEqual([500, 502])
    }
  })

  it('rejects invalid HTTP status codes and methods', () => {
    const badStatus = eventsSearchSchema.safeParse({ status: [999] })
    expect(badStatus.success).toBe(false)

    const badMethod = eventsSearchSchema.safeParse({ method: 'TRACE' })
    expect(badMethod.success).toBe(false)
  })
})
