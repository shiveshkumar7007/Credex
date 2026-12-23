import type { Express } from 'express'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import app, { createApp } from './app.js'
import { closeDatabaseConnection } from './database.js'

async function withBlackholeServer<T>(run: (port: number) => Promise<T>): Promise<T> {
  const sockets = new Set<net.Socket>()
  const server = net.createServer((socket) => {
    sockets.add(socket)
    socket.on('close', () => sockets.delete(socket))
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  if (!address || typeof address === 'string') {
    server.close()
    throw new Error('Expected blackhole server TCP port')
  }

  try {
    return await run(address.port)
  } finally {
    for (const socket of sockets) {
      socket.destroy()
    }
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()))
    })
  }
}

afterEach(async () => {
  await closeDatabaseConnection()
  vi.unstubAllEnvs()
})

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

describe('server hardening and health endpoints', () => {
  it('configures trust proxy = 1 and security headers', async () => {
    expect(app.get('trust proxy')).toBe(1)

    await withServer(app, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/health`)
      expect(response.status).toBe(200)
      expect(response.headers.get('x-content-type-options')).toBe('nosniff')
      expect(response.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin')
      expect(response.headers.get('x-frame-options')).toBe('DENY')
      expect(response.headers.get('content-security-policy')).toContain("default-src 'self'")
      expect(response.headers.get('content-security-policy')).toContain("frame-ancestors 'none'")
    })
  })

  it('GET /api/health returns 200 ok independently of database connectivity', async () => {
    const appWithFailingDb = createApp({
      pingDatabase: async () => {
        throw new Error('Database unreachable')
      },
    })

    await withServer(appWithFailingDb, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/health`)
      expect(response.status).toBe(200)
      expect(await response.json()).toEqual({ status: 'ok' })
    })
  })

  it('GET /api/health/db returns 200 when healthy and 503 within 6s on an unreachable DB host', async () => {
    const healthyApp = createApp({
      pingDatabase: async () => undefined,
    })
    await withServer(healthyApp, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/api/health/db`)
      expect(response.status).toBe(200)
      expect(await response.json()).toEqual({ status: 'ok', database: 'ok' })
    })

    await withBlackholeServer(async (port) => {
      vi.stubEnv('DATABASE_URL', `postgres://user:secret@127.0.0.1:${port}/credex?sslmode=disable`)
      await withServer(app, async (baseUrl) => {
        const startedAt = Date.now()
        const dbResponse = await fetch(`${baseUrl}/api/health/db`)
        const elapsedMs = Date.now() - startedAt
        expect(dbResponse.status).toBe(503)
        expect(await dbResponse.json()).toEqual({ status: 'error', database: 'unreachable' })
        expect(elapsedMs).toBeGreaterThanOrEqual(4_000)
        expect(elapsedMs).toBeLessThan(12_000)

        const healthResponse = await fetch(`${baseUrl}/api/health`)
        expect(healthResponse.status).toBe(200)
      })
    })
  }, 20_000)

  it('returns 400 JSON on malformed JSON body and 404 JSON on unknown /api routes', async () => {
    await withServer(app, async (baseUrl) => {
      const badJsonRes = await fetch(`${baseUrl}/api/unknown`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{"broken":',
      })
      expect(badJsonRes.status).toBe(400)
      expect(await badJsonRes.json()).toEqual({ error: 'Invalid JSON request body' })

      const notFoundRes = await fetch(`${baseUrl}/api/x`)
      expect(notFoundRes.status).toBe(404)
      expect(await notFoundRes.json()).toEqual({ error: 'Not found' })
    })
  })

  it('returns a clear 503 when client build directory is missing', async () => {
    const appMissingClient = createApp({
      clientDistPath: path.join(os.tmpdir(), 'non-existent-client-dist-path-12345'),
    })
    await withServer(appMissingClient, async (baseUrl) => {
      const response = await fetch(`${baseUrl}/`)
      expect(response.status).toBe(503)
      expect(await response.json()).toEqual({ error: 'Client build is not available' })
    })
  })
})
