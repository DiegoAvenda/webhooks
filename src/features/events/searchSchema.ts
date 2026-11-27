import { z } from 'zod'
import type { EventStatus, HttpMethod } from '../../mocks/types'

const HTTP_STATUS_VALUES = [200, 201, 400, 401, 422, 429, 500, 502, 504] as const
const METHOD_VALUES = ['POST', 'PUT', 'DELETE'] as const

const isEventStatus = (n: number): n is EventStatus =>
  (HTTP_STATUS_VALUES as readonly number[]).includes(n)

const coerceStatusArray = (raw: unknown): unknown => {
  if (raw === undefined || raw === null || raw === '') return undefined
  if (typeof raw === 'number') return [raw]
  if (typeof raw === 'string') {
    return raw
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => !Number.isNaN(n))
  }
  if (Array.isArray(raw)) {
    return raw.map((item) => Number(item)).filter((n) => !Number.isNaN(n))
  }
  return raw
}

export const eventsSearchSchema = z.object({
  /** Array of HTTP status codes to filter by — e.g. ?status=500,502 or ?status=500 */
  status: z
    .preprocess(
      coerceStatusArray,
      z.array(z.number().int().refine(isEventStatus)).optional(),
    )
    .optional(),
  /** HTTP method filter */
  method: z.enum(METHOD_VALUES).optional() as z.ZodOptional<z.ZodType<HttpMethod>>,
  /** Minimum total latency in ms */
  minLatency: z.coerce.number().optional(),
  /** Free-text search matching event ID, type, or endpoint */
  search: z.string().optional(),
  /** Controls which event is open in the Inspector Drawer */
  eventId: z.string().optional(),
})

export type EventsSearch = z.output<typeof eventsSearchSchema>
