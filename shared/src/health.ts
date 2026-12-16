import { z } from 'zod'

export const healthResponseSchema = z.object({
  status: z.literal('ok'),
})

export const dbHealthResponseSchema = z.discriminatedUnion('status', [
  z.object({
    status: z.literal('ok'),
    database: z.literal('ok'),
  }),
  z.object({
    status: z.literal('error'),
    database: z.literal('unreachable'),
  }),
])

export type HealthResponse = z.infer<typeof healthResponseSchema>
export type DbHealthResponse = z.infer<typeof dbHealthResponseSchema>
