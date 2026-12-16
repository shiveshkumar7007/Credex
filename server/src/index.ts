import { config } from 'dotenv'
import { fileURLToPath } from 'node:url'
import app from './app.js'
import { closeDatabaseConnection, pingDatabase } from './database.js'

config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) })

const port = Number.parseInt(process.env.PORT ?? '3000', 10)

async function verifyDatabaseStartup(): Promise<void> {
  try {
    await pingDatabase()
    console.log('Connected to Neon Postgres.')
  } catch (error: unknown) {
    const errorName = error instanceof Error ? error.name : 'UnknownError'
    console.error(
      `Postgres connection failed (${errorName}). Server started without database connectivity; check DATABASE_URL and Neon network settings.`,
    )
  }
}

function startServer(): void {
  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`Credex API listening on port ${port}`)
  })

  void verifyDatabaseStartup()

  const shutdown = (): void => {
    server.close(() => {
      void closeDatabaseConnection().then(
        () => {
          process.exitCode = 0
        },
        () => {
          process.exitCode = 1
        },
      )
    })
  }

  process.once('SIGINT', shutdown)
  process.once('SIGTERM', shutdown)
}

startServer()
