import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  closeDatabaseConnection,
  connectToDatabase,
  getDatabaseConfig,
  pingDatabase,
} from './database.js'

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

  it('enables verified TLS by default, allows explicit sslmode=disable, and sets bounded pool timeouts', () => {
    const neonConfig = getDatabaseConfig({
      DATABASE_URL:
        'postgresql://user:pass@ep-cool-host.us-east-2.aws.neon.tech/credex?sslmode=require',
    })
    expect(neonConfig).toEqual({
      connectionString:
        'postgresql://user:pass@ep-cool-host.us-east-2.aws.neon.tech/credex?sslmode=require',
      ssl: { rejectUnauthorized: true },
      connectionTimeoutMillis: 5_000,
      idleTimeoutMillis: 30_000,
      max: 10,
    })

    const localConfig = getDatabaseConfig({
      DATABASE_URL: 'postgres://postgres:postgres@127.0.0.1:5432/credex?sslmode=disable',
    })
    expect(localConfig.ssl).toBe(false)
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

  it('times out unreachable database hosts within ~5 seconds', async () => {
    vi.stubEnv('DATABASE_URL', 'postgres://user:secret@192.0.2.1:5432/credex?sslmode=disable')
    const startedAt = Date.now()
    await expect(pingDatabase()).rejects.toThrow()
    const elapsedMs = Date.now() - startedAt
    expect(elapsedMs).toBeLessThan(6_500)
  }, 10_000)
})
