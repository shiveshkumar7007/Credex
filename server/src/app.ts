import type { DbHealthResponse, HealthResponse } from '@credex/shared'
import express, { type Express } from 'express'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { pingDatabase } from './database.js'

export interface AppDependencies {
  pingDatabase?: (() => Promise<void>) | undefined
}

const clientDistPath = fileURLToPath(new URL('../../client/dist/', import.meta.url))

export function createApp(dependencies: AppDependencies = {}): Express {
  const app = express()
  const checkDatabase = dependencies.pingDatabase ?? pingDatabase

  app.get('/api/health', (_request, response) => {
    const body: HealthResponse = { status: 'ok' }
    response.status(200).json(body)
  })

  app.get('/api/health/db', async (_request, response) => {
    try {
      await checkDatabase()
      const body: DbHealthResponse = { status: 'ok', database: 'ok' }
      response.status(200).json(body)
    } catch (error: unknown) {
      const errorName = error instanceof Error ? error.name : 'UnknownError'
      console.error(`Database health check failed (${errorName}).`)
      const body: DbHealthResponse = { status: 'error', database: 'unreachable' }
      response.status(503).json(body)
    }
  })

  app.use(express.static(clientDistPath))
  app.get(/^(?!\/api(?:\/|$)).*/, (_request, response) => {
    response.sendFile(path.join(clientDistPath, 'index.html'))
  })

  return app
}

const app = createApp()

export default app
