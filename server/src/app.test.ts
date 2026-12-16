import type { Express } from 'express'
import { describe, expect, it } from 'vitest'
import app, { createApp } from './app.js'

async function withServer(
  expressApp: Express,
  run: (baseUrl: string) => Promise<void>,
): Promise<void> {
  const server = expressApp.listen(0, '127.0.0.1')
  await new Promise<void>((resolve) => server.once('listening', resolve))

  const address = server.address()
  if (!address || typeof address === 'string') {
    server.close()
    throw new Error('Expected the test server to listen on a TCP port')
  }

  try {
    await run(`http://127.0.0.1:${address.port}`)
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
    })
  }
}

describe('health endpoints', () => {
  it('GET /api/health returns 200 ok independently of database connectivity', async () => {
    const appWithFailingDb = createApp({
      pingDatabase: async () => {
        throw new Error('Database unreachable')
      },
    })

    await withServer(app, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/health`)
      expect(response.status).toBe(200)
      expect(await response.json()).toEqual({ status: 'ok' })
    })

    await withServer(appWithFailingDb, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/health`)
      expect(response.status).toBe(200)
      expect(await response.json()).toEqual({ status: 'ok' })
    })
  })

  it('GET /api/health/db returns 200 when database ping succeeds and 503 when it fails', async () => {
    const healthyApp = createApp({
      pingDatabase: async () => undefined,
    })
    await withServer(healthyApp, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/health/db`)
      expect(response.status).toBe(200)
      expect(await response.json()).toEqual({ status: 'ok', database: 'ok' })
    })

    const unhealthyApp = createApp({
      pingDatabase: async () => {
        throw new Error('Connection refused')
      },
    })
    await withServer(unhealthyApp, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/health/db`)
      expect(response.status).toBe(503)
      expect(await response.json()).toEqual({ status: 'error', database: 'unreachable' })
    })
  })
})
