import {
  ProviderModelMismatchError,
  UnknownModelError,
  createReportRequestSchema,
  intakeRequestSchema,
  leadInputSchema,
  reportIdSchema,
  type CreateLeadResponse,
  type CreateReportResponse,
  type DbHealthResponse,
  type HealthResponse,
  type PublicReportResponse,
} from '@credex/shared'
import express, { type Express, type NextFunction, type Request, type Response } from 'express'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { connectToDatabase, pingDatabase } from './database.js'
import { createReportStore, type ReportStore } from './db/reports.js'
import { createEmailService } from './services/email.js'
import { createIntakeService, type IntakeOutcome } from './services/intake.js'
import { escapeXml, formatReportShareMeta, renderReportOgSvg } from './services/og.js'

export interface AppDependencies {
  pingDatabase?: (() => Promise<void>) | undefined
  clientDistPath?: string | undefined
  reportStore?: ReportStore | undefined
  intakeService?:
    | {
        extractWorkload: (input: {
          description: string
          clientIp: string
        }) => Promise<IntakeOutcome>
      }
    | undefined
  emailService?:
    | {
        sendReportEmail: (input: {
          to: string
          report: PublicReportResponse
        }) => Promise<{ sent: boolean; status: 'sent' | 'disabled' | 'failed' }>
      }
    | undefined
}

const defaultClientDistPath = fileURLToPath(new URL('../../client/dist/', import.meta.url))

function getDefaultReportStore(): ReportStore {
  return createReportStore(connectToDatabase().pool)
}

function getDefaultIntakeService() {
  return createIntakeService({
    spendExecutor: {
      query: async (text, values) => {
        const result = await connectToDatabase().pool.query(text, values)
        return { rows: result.rows as Array<{ day?: string; spend_usd: string }> }
      },
    },
    rateLimitExecutor: connectToDatabase().pool,
  })
}

function getPublicBaseUrl(request: Request): string {
  const configured = process.env.PUBLIC_BASE_URL?.trim().replace(/\/+$/, '')
  if (configured) {
    return configured
  }
  const host = request.get('host') ?? 'localhost:3000'
  return `${request.protocol}://${host}`
}

function injectReportMetaTags(
  htmlTemplate: string,
  meta: { title: string; description: string; imageUrl: string; pageUrl: string },
): string {
  const escapedTitle = escapeXml(meta.title)
  const escapedDescription = escapeXml(meta.description)
  const escapedImageUrl = escapeXml(meta.imageUrl)
  const escapedPageUrl = escapeXml(meta.pageUrl)

  const injectedTags = [
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${escapedTitle}" />`,
    `<meta property="og:description" content="${escapedDescription}" />`,
    `<meta property="og:image" content="${escapedImageUrl}" />`,
    `<meta property="og:url" content="${escapedPageUrl}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapedTitle}" />`,
    `<meta name="twitter:description" content="${escapedDescription}" />`,
    `<meta name="twitter:image" content="${escapedImageUrl}" />`,
  ].join('\n    ')

  let html = htmlTemplate
  if (/<title>.*<\/title>/i.test(html)) {
    html = html.replace(/<title>.*<\/title>/i, `<title>${escapedTitle}</title>`)
  } else {
    html = html.replace('</head>', `  <title>${escapedTitle}</title>\n  </head>`)
  }
  if (/<meta[^>]*name=["']description["'][^>]*>/i.test(html)) {
    html = html.replace(
      /<meta[^>]*name=["']description["'][^>]*>/i,
      `<meta name="description" content="${escapedDescription}" />`,
    )
  } else {
    html = html.replace(
      '</head>',
      `  <meta name="description" content="${escapedDescription}" />\n  </head>`,
    )
  }
  return html.replace('</head>', `  ${injectedTags}\n  </head>`)
}

function getClientIp(request: Request): string {
  return request.ip || request.socket.remoteAddress || 'unknown'
}

export function createApp(dependencies: AppDependencies = {}): Express {
  const app = express()
  const checkDatabase = dependencies.pingDatabase ?? pingDatabase
  const clientDistPath = dependencies.clientDistPath ?? defaultClientDistPath
  const indexHtmlPath = path.join(clientDistPath, 'index.html')
  const emailService = dependencies.emailService ?? createEmailService()

  const resolveReportStore = (): ReportStore => dependencies.reportStore ?? getDefaultReportStore()

  const resolveIntakeService = () => dependencies.intakeService ?? getDefaultIntakeService()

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

  app.post('/api/intake', async (request, response) => {
    const parsed = intakeRequestSchema.safeParse(request.body)
    if (!parsed.success) {
      response.status(400).json({
        error: 'Describe your workload in 10 to 2,000 characters.',
        issues: parsed.error.issues,
      })
      return
    }

    try {
      const outcome = await resolveIntakeService().extractWorkload({
        description: parsed.data.description,
        clientIp: getClientIp(request),
      })

      if (!outcome.ok) {
        if (outcome.retryAfterSeconds) {
          response.setHeader('Retry-After', String(outcome.retryAfterSeconds))
        }
        response.status(outcome.status).json({
          error: outcome.message,
          reason: outcome.reason,
        })
        return
      }

      response.status(200).json(outcome.data)
    } catch (error: unknown) {
      const errorName = error instanceof Error ? error.name : 'UnknownError'
      console.error(`Intake request failed (${errorName}).`)
      response.status(503).json({
        error: 'AI intake is temporarily unavailable. Enter your workloads manually below.',
        reason: 'upstream-error',
      })
    }
  })

  app.post('/api/reports', async (request, response) => {
    const parsed = createReportRequestSchema.safeParse(request.body)
    if (!parsed.success) {
      response.status(400).json({
        error: 'Invalid workload payload.',
        issues: parsed.error.issues,
      })
      return
    }

    try {
      const saved = await resolveReportStore().createReport(parsed.data)
      const body: CreateReportResponse = saved
      response.status(201).json(body)
    } catch (error: unknown) {
      if (error instanceof UnknownModelError || error instanceof ProviderModelMismatchError) {
        response.status(400).json({ error: error.message })
        return
      }
      const errorName = error instanceof Error ? error.name : 'UnknownError'
      console.error(`Report creation failed (${errorName}).`)
      response.status(503).json({ error: 'Unable to save report right now.' })
    }
  })

  app.get('/api/reports/:id', async (request, response) => {
    const idParam = reportIdSchema.safeParse(request.params.id)
    if (!idParam.success) {
      response.status(404).json({ error: 'Report not found' })
      return
    }

    try {
      const report = await resolveReportStore().getReportById(idParam.data)
      if (!report) {
        response.status(404).json({ error: 'Report not found' })
        return
      }
      response.status(200).json(report)
    } catch (error: unknown) {
      const errorName = error instanceof Error ? error.name : 'UnknownError'
      console.error(`Report fetch failed (${errorName}).`)
      response.status(503).json({ error: 'Unable to load report right now.' })
    }
  })

  app.get('/api/reports/:id/og.svg', async (request, response) => {
    const idParam = reportIdSchema.safeParse(request.params.id)
    if (!idParam.success) {
      response.status(404).json({ error: 'Report not found' })
      return
    }

    try {
      const report = await resolveReportStore().getReportById(idParam.data)
      if (!report) {
        response.status(404).json({ error: 'Report not found' })
        return
      }
      const svg = renderReportOgSvg(report)
      response.setHeader('Content-Type', 'image/svg+xml; charset=utf-8')
      response.setHeader('Cache-Control', 'public, max-age=300')
      response.status(200).send(svg)
    } catch (error: unknown) {
      const errorName = error instanceof Error ? error.name : 'UnknownError'
      console.error(`Report OG render failed (${errorName}).`)
      response.status(503).json({ error: 'Unable to render report preview right now.' })
    }
  })

  app.post('/api/leads', async (request, response) => {
    const parsed = leadInputSchema.safeParse(request.body)
    if (!parsed.success) {
      response.status(400).json({
        error: 'Invalid lead details.',
        issues: parsed.error.issues,
      })
      return
    }

    try {
      const store = resolveReportStore()
      const report = await store.getReportById(parsed.data.reportId)
      if (!report) {
        response.status(404).json({ error: 'Referenced report not found.' })
        return
      }

      const savedLead = await store.createLead(parsed.data)
      if (!savedLead) {
        response.status(404).json({ error: 'Referenced report not found.' })
        return
      }

      const emailResult = await emailService.sendReportEmail({
        to: parsed.data.email,
        report,
      })

      const body: CreateLeadResponse = {
        leadId: savedLead.id,
        saved: true,
        emailSent: emailResult.sent,
        emailStatus: emailResult.status,
      }
      response.status(201).json(body)
    } catch (error: unknown) {
      const errorName = error instanceof Error ? error.name : 'UnknownError'
      console.error(`Lead creation failed (${errorName}).`)
      response.status(503).json({ error: 'Unable to save request right now.' })
    }
  })

  app.use('/api', (_request, response) => {
    response.status(404).json({ error: 'Not found' })
  })

  app.use(express.static(clientDistPath))

  app.get('/r/:id', async (request, response, next) => {
    if (!fs.existsSync(indexHtmlPath)) {
      response.status(503).json({ error: 'Client build is not available' })
      return
    }

    const idParam = reportIdSchema.safeParse(request.params.id)
    if (!idParam.success) {
      response.status(404).sendFile(indexHtmlPath, (error) => {
        if (error) next(error)
      })
      return
    }

    try {
      const report = await resolveReportStore().getReportById(idParam.data)
      if (!report) {
        const htmlTemplate = fs.readFileSync(indexHtmlPath, 'utf8')
        const html = injectReportMetaTags(htmlTemplate, {
          title: 'Report not found | TokenLedger',
          description: 'This TokenLedger cost report could not be found.',
          imageUrl: `${getPublicBaseUrl(request)}/favicon.svg`,
          pageUrl: `${getPublicBaseUrl(request)}/r/${idParam.data}`,
        })
        response.setHeader('Content-Type', 'text/html; charset=utf-8')
        response.status(404).send(html)
        return
      }

      const htmlTemplate = fs.readFileSync(indexHtmlPath, 'utf8')
      const baseUrl = getPublicBaseUrl(request)
      const meta = formatReportShareMeta(report)
      const html = injectReportMetaTags(htmlTemplate, {
        title: meta.title,
        description: meta.description,
        imageUrl: `${baseUrl}/api/reports/${report.id}/og.svg`,
        pageUrl: `${baseUrl}/r/${report.id}`,
      })
      response.setHeader('Content-Type', 'text/html; charset=utf-8')
      response.status(200).send(html)
    } catch (error: unknown) {
      const errorName = error instanceof Error ? error.name : 'UnknownError'
      console.error(`Report HTML meta injection failed (${errorName}).`)
      response.sendFile(indexHtmlPath, (sendError) => {
        if (sendError) next(sendError)
      })
    }
  })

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
