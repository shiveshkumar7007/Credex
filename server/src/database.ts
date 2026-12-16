import { Pool } from 'pg'

let databasePool: Pool | undefined

export function connectToDatabase(): Pool {
  const databaseUrl = process.env.DATABASE_URL
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required')
  }

  databasePool ??= new Pool({
    connectionString: databaseUrl,
    ssl: { rejectUnauthorized: true },
  })

  return databasePool
}

export async function pingDatabase(): Promise<void> {
  const pool = connectToDatabase()
  await pool.query('SELECT 1')
}

export async function closeDatabaseConnection(): Promise<void> {
  if (!databasePool) {
    return
  }

  const poolToClose = databasePool
  databasePool = undefined
  await poolToClose.end()
}
