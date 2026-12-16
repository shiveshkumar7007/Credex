import type { DbHealthResponse, HealthResponse } from '@credex/shared'
import express, { type Express, type NextFunction, type Request, type Response } from 'express'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { pingDatabase } from './database.js'

export interface AppDependencies {
  pingDatabase?: (() => Promise<void>) | undefined
  clientDistPath?: string | undefined
}

const defaultClientDistPath = fileURLToPath(new URL('../../client/dist/', import.meta.url))

export function createApp(dependencies: AppDependencies = {}): Express {
  const app = express()
  const checkDatabase = dependencies.pingDatabase ?? pingDatabase
  const clientDistPath = dependencies.clientDistPath ?? defaultClientDistPath
  const indexHtmlPath = path.join(clientDistPath, 'index.html')

  app.set('trust proxy', 1)

  app.use((_request, response, next) => {
    response.setHeader('X-Content-Type-Options', 'nosniff')
    response.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
    response.setHeader('X-Frame-Options', 'DENY')
    next()
  })

  app.use(express.json({ limit: '20kb' }))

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

  app.use('/api', (_request, response) => {
    response.status(404).json({ error: 'Not found' })
  })

  app.use(express.static(clientDistPath))
  app.get(/^(?!\/api(?:\/|$)).*/, (_request, response, next) => {
    if (!fs.existsSync(indexHtmlPath)) {
      response.status(503).json({ error: 'Client build is not available' })
      return
    }
    response.sendFile(indexHtmlPath, (error) => {
      if (error) {
        next(error)
      }
    })
  })

  app.use((error: unknown, request: Request, response: Response, next: NextFunction) => {
    void next
    if (
      error instanceof SyntaxError &&
      'status' in error &&
      (error as { status?: unknown }).status === 400 &&
      'body' in error
    ) {
      response.status(400).json({ error: 'Invalid JSON request body' })
      return
    }

    const errorName = error instanceof Error ? error.name : 'UnknownError'
    console.error(`Unhandled request error on ${request.method} (${errorName}).`)
    if (!response.headersSent) {
      response.status(500).json({ error: 'Internal server error' })
    }
  })

  return app
}

const app = createApp()

export default app
