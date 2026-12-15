import { config } from 'dotenv'
import { fileURLToPath } from 'node:url'
import app from './app.js'
import { closeDatabaseConnection, connectToDatabase } from './database.js'

config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) })

const port = Number.parseInt(process.env.PORT ?? '3000', 10)

async function startServer(): Promise<void> {
  await connectToDatabase()
  console.log('Connected to MongoDB.')

  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`Credex API listening on port ${port}`)
  })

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

void startServer().catch(async (error: unknown) => {
  const errorName = error instanceof Error ? error.name : 'UnknownError'
  console.error(
    `MongoDB connection failed (${errorName}). Check the URI and Atlas network access list.`,
  )
  await closeDatabaseConnection()
  process.exitCode = 1
})
