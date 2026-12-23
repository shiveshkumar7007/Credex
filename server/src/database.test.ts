import net from 'node:net'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  closeDatabaseConnection,
  connectToDatabase,
  getDatabaseConfig,
  pingDatabase,
} from './database.js'

async function withBlackholeServer<T>(run: (port: number) => Promise<T>): Promise<T> {
  const sockets = new Set<net.Socket>()
  const server = net.createServer((socket) => {
    // Keep TCP connection open without replying so pg's connectionTimeoutMillis fires deterministically.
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
  vi.restoreAllMocks()
})

describe('getDatabaseConfig', () => {
  it('throws when DATABASE_URL is missing or blank', () => {
    expect(() => getDatabaseConfig({})).toThrow('DATABASE_URL is required')
    expect(() => getDatabaseConfig({ DATABASE_URL: '   ' })).toThrow('DATABASE_URL is required')
  })

  it('rejects non-postgres URLs without leaking the value', () => {
    expect(() => getDatabaseConfig({ DATABASE_URL: 'not-a-url' })).toThrow(
      'DATABASE_URL must be a valid PostgreSQL URL',
    )
    expect(() =>
      getDatabaseConfig({ DATABASE_URL: 'mongodb+srv://user:secret@cluster.example.net/db' }),
    ).toThrow('DATABASE_URL must use postgres:// or postgresql://')
  })

  it('enables verified TLS by default, normalizes sslmode aliases to verify-full, allows explicit sslmode=disable, and sets bounded pool timeouts', () => {
    const neonConfig = getDatabaseConfig({
      DATABASE_URL:
        'postgresql://user:pass@ep-cool-host.us-east-2.aws.neon.tech/credex?sslmode=require&channel_binding=require',
    })
    expect(neonConfig).toEqual({
      connectionString:
        'postgresql://user:pass@ep-cool-host.us-east-2.aws.neon.tech/credex?sslmode=verify-full&channel_binding=require',
      ssl: { rejectUnauthorized: true },
      connectionTimeoutMillis: 5_000,
      idleTimeoutMillis: 30_000,
      max: 10,
    })

    for (const alias of ['prefer', 'verify-ca', 'REQUIRE']) {
      const normalized = getDatabaseConfig({
        DATABASE_URL: `postgresql://user:pass@ep-cool-host.us-east-2.aws.neon.tech/credex?sslmode=${alias}`,
      })
      expect(new URL(normalized.connectionString).searchParams.get('sslmode')).toBe('verify-full')
      expect(normalized.ssl).toEqual({ rejectUnauthorized: true })
    }

    const localConfig = getDatabaseConfig({
      DATABASE_URL: 'postgres://postgres:postgres@127.0.0.1:5432/credex?sslmode=disable',
    })
    expect(localConfig.ssl).toBe(false)
    expect(new URL(localConfig.connectionString).searchParams.get('sslmode')).toBe('disable')
  })
})

describe('connectToDatabase pool hardening', () => {
  it('registers an idle pool error listener that logs only the error name', () => {
    vi.stubEnv('DATABASE_URL', 'postgres://user:secret@127.0.0.1:5432/credex?sslmode=disable')
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined)

    const { pool } = connectToDatabase()
    expect(pool.listenerCount('error')).toBeGreaterThanOrEqual(1)

    pool.emit('error', new Error('simulated idle failure'))
    expect(errorSpy).toHaveBeenCalledTimes(1)
    expect(errorSpy.mock.calls[0]?.[0]).toContain('Error')
    expect(errorSpy.mock.calls[0]?.[0]).not.toContain('secret')
  })

  it('times out unresponsive database hosts within ~5 seconds', async () => {
    await withBlackholeServer(async (port) => {
      vi.stubEnv('DATABASE_URL', `postgres://user:secret@127.0.0.1:${port}/credex?sslmode=disable`)
      const startedAt = Date.now()
      await expect(pingDatabase()).rejects.toThrow()
      const elapsedMs = Date.now() - startedAt
      expect(elapsedMs).toBeGreaterThanOrEqual(4_000)
      expect(elapsedMs).toBeLessThan(12_000)
    })
  }, 20_000)
})
