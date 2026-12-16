import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import { schema } from './db/schema.js'

export interface DatabaseConfig {
  connectionString: string
  ssl: { rejectUnauthorized: boolean } | false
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

  const sslMode = parsedUrl.searchParams.get('sslmode')
  const ssl = sslMode === 'disable' ? false : { rejectUnauthorized: true }

  return {
    connectionString: databaseUrl,
    ssl,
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
