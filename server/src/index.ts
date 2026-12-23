import { config } from 'dotenv'
import { fileURLToPath } from 'node:url'
import app from './app.js'
import { getProductionConfigWarnings } from './config.js'
import { closeDatabaseConnection, pingDatabase } from './database.js'

config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) })

const port = Number.parseInt(process.env.PORT ?? '3000', 10)

async function verifyDatabaseStartup(): Promise<void> {
  // Retry once so a sleeping serverless Postgres compute (e.g. Neon free tier) can wake cleanly.
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      await pingDatabase()
      console.log('Connected to Postgres.')
      return
    } catch (error: unknown) {
      if (attempt === 1) {
        await new Promise<void>((resolve) => setTimeout(resolve, 1_000))
        continue
      }
      const errorName = error instanceof Error ? error.name : 'UnknownError'
      console.error(
        `Postgres connection failed (${errorName}). Server started without database connectivity; check DATABASE_URL and database network settings.`,
      )
    }
  }
}

function startServer(): void {
  for (const warning of getProductionConfigWarnings()) {
    console.warn(`Config warning: ${warning}`)
  }

  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`TokenLedger API listening on port ${port}`)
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
