import { expect, it } from 'vitest'
import { healthResponseSchema } from './health.js'

it('accepts the healthy status and rejects other status values', () => {
  expect(healthResponseSchema.safeParse({ status: 'ok' }).success).toBe(true)
  expect(healthResponseSchema.safeParse({ status: 'down' }).success).toBe(false)
})
