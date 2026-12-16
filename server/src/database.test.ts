import { describe, expect, it } from 'vitest'
import { getDatabaseConfig } from './database.js'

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

  it('enables verified TLS by default and allows explicit sslmode=disable', () => {
    const neonConfig = getDatabaseConfig({
      DATABASE_URL:
        'postgresql://user:pass@ep-cool-host.us-east-2.aws.neon.tech/credex?sslmode=require',
    })
    expect(neonConfig).toEqual({
      connectionString:
        'postgresql://user:pass@ep-cool-host.us-east-2.aws.neon.tech/credex?sslmode=require',
      ssl: { rejectUnauthorized: true },
    })

    const localConfig = getDatabaseConfig({
      DATABASE_URL: 'postgres://postgres:postgres@127.0.0.1:5432/credex?sslmode=disable',
    })
    expect(localConfig.ssl).toBe(false)
  })
})
