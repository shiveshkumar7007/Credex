import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import { schema } from './db/schema.js'

const DEFAULT_CONNECTION_TIMEOUT_MS = 5_000
const DEFAULT_IDLE_TIMEOUT_MS = 30_000
const DEFAULT_POOL_MAX = 10

export interface DatabaseConfig {
  connectionString: string
  ssl: { rejectUnauthorized: boolean } | false
  connectionTimeoutMillis: number
  idleTimeoutMillis: number
  max: number
}

export interface DatabaseClient {
  pool: Pool
  db: NodePgDatabase<typeof schema>
}

let databaseClient: DatabaseClient | undefined

export function getDatabaseConfig(env: NodeJS.ProcessEnv = process.env): DatabaseConfig {
  const databaseUrl = env.DATABASE_URL?.trim()
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required')
  }

  let parsedUrl: URL
  try {
    parsedUrl = new URL(databaseUrl)
  } catch {
    throw new Error('DATABASE_URL must be a valid PostgreSQL URL')
  }

  if (parsedUrl.protocol !== 'postgres:' && parsedUrl.protocol !== 'postgresql:') {
    throw new Error('DATABASE_URL must use postgres:// or postgresql://')
  }

  const sslMode = parsedUrl.searchParams.get('sslmode')?.toLowerCase()
  const ssl = sslMode === 'disable' ? false : { rejectUnauthorized: true }

  // Normalize weaker pg aliases to verify-full to match current TLS verification
  // semantics and silence pg-connection-string v3 / pg v9 deprecation warnings.
  if (sslMode === 'prefer' || sslMode === 'require' || sslMode === 'verify-ca') {
    parsedUrl.searchParams.set('sslmode', 'verify-full')
  }

  return {
    connectionString: parsedUrl.toString(),
    ssl,
    connectionTimeoutMillis: DEFAULT_CONNECTION_TIMEOUT_MS,
    idleTimeoutMillis: DEFAULT_IDLE_TIMEOUT_MS,
    max: DEFAULT_POOL_MAX,
  }
}

export function connectToDatabase(): DatabaseClient {
  if (databaseClient) {
    return databaseClient
  }

  const config = getDatabaseConfig()
  const pool = new Pool({
    connectionString: config.connectionString,
    ssl: config.ssl,
    connectionTimeoutMillis: config.connectionTimeoutMillis,
    idleTimeoutMillis: config.idleTimeoutMillis,
    max: config.max,
  })
  pool.on('error', (error: unknown) => {
    const errorName = error instanceof Error ? error.name : 'UnknownError'
    console.error(`Postgres pool idle client error (${errorName}).`)
  })

  const db = drizzle(pool, { schema })

  databaseClient = { pool, db }
  return databaseClient
}

export async function pingDatabase(): Promise<void> {
  const { pool } = connectToDatabase()
  await pool.query('SELECT 1')
}

export async function closeDatabaseConnection(): Promise<void> {
  if (!databaseClient) {
    return
  }

  const clientToClose = databaseClient
  databaseClient = undefined
  await clientToClose.pool.end()
}
