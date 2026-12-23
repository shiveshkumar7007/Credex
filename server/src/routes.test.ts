import type { Express } from 'express'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp } from './app.js'
import type { SqlQueryExecutor } from './db/rate-limit.js'
import {
  INSERT_LEAD_SQL,
  INSERT_REPORT_SQL,
  SELECT_EXISTING_LEAD_SQL,
  SELECT_REPORT_BY_ID_SQL,
  UPDATE_LEAD_EMAIL_STATUS_SQL,
  createReportStore,
} from './db/reports.js'
import { escapeXml } from './services/og.js'

const sampleLine = {
  provider: 'openai' as const,
  modelId: 'gpt-6.2-sol',
  requestsPerMonth: 40_000,
  averageInputTokens: 1_200,
  averageOutputTokens: 350,
  taskType: 'chat' as const,
  qualityRequirement: 'good-enough' as const,
  repeatedPrefixShare: 0.6,
  batchableShare: 0.25,
  inferred: {
    provider: false,
    modelId: false,
    requestsPerMonth: false,
    averageInputTokens: false,
    averageOutputTokens: false,
    taskType: false,
    qualityRequirement: false,
    repeatedPrefixShare: false,
    batchableShare: false,
  },
}

const tempDirs: string[] = []

function makeTempClientDist(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tokenledger-dist-'))
  tempDirs.push(dir)
  fs.writeFileSync(
    path.join(dir, 'index.html'),
    '<!doctype html><html><head><meta name="description" content="Default" /><title>TokenLedger</title></head><body><div id="root"></div></body></html>',
  )
  return dir
}

function createMemoryStore() {
  const rows = new Map<
    string,
    { id: string; workload: unknown; result: unknown; created_at: string }
  >()
  const leads = new Map<string, string>()
  let seq = 0
  const executor: SqlQueryExecutor = {
    async query(text, values = []) {
      if (text === INSERT_REPORT_SQL) {
        const row = {
          id: String(values[0]),
          workload: JSON.parse(String(values[1])),
          result: JSON.parse(String(values[2])),
          created_at: '2026-12-23T12:00:00.000Z',
        }
        rows.set(row.id, row)
        return { rows: [row] }
      }
      if (text === SELECT_REPORT_BY_ID_SQL) {
        const found = rows.get(String(values[0]))
        return { rows: found ? [found] : [] }
      }
      if (text === INSERT_LEAD_SQL) {
        const key = `${String(values[1])}|${String(values[5])}|${String(values[6])}`
        if (leads.has(key)) return { rows: [] }
        leads.set(key, String(values[0]))
        return { rows: [{ id: String(values[0]), created_at: '2026-12-23T12:01:00.000Z' }] }
      }
      if (text === SELECT_EXISTING_LEAD_SQL) {
        const key = `${String(values[0])}|${String(values[1])}|${String(values[2])}`
        const found = leads.get(key)
        return { rows: found ? [{ id: found }] : [] }
      }
      if (text === UPDATE_LEAD_EMAIL_STATUS_SQL) {
        return { rows: [] }
      }
      throw new Error(`Unexpected SQL: ${text}`)
    },
  }
  return {
    store: createReportStore(executor, () => {
      seq += 1
      return `share_report_0000000${seq}`
    }),
    leads,
  }
}

async function withServer(expressApp: Express, run: (baseUrl: string) => Promise<void>) {
  const server = expressApp.listen(0, '127.0.0.1')
  await new Promise<void>((resolve) => server.once('listening', resolve))
  const address = server.address()
  if (!address || typeof address === 'string') {
    server.close()
    throw new Error('Expected TCP port')
  }
  try {
    await run(`http://127.0.0.1:${address.port}`)
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    )
  }
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()
    if (dir) fs.rmSync(dir, { recursive: true, force: true })
  }
})

describe('Day 4 & Day 5 API routes, OG PNG, honeypot, and crawler meta injection', () => {
  it('handles reports, honeypot, duplicate leads, PNG OG, SVG OG, /r/:id meta, and /api/intake', async () => {
    const clientDistPath = makeTempClientDist()
    const { store: reportStore, leads } = createMemoryStore()
    const emailService = {
      sendReportEmail: vi.fn(async () => ({ sent: true, status: 'sent' as const })),
    }

    const app = createApp({
      clientDistPath,
      reportStore,
      emailService,
      intakeService: {
        extractWorkload: async () => ({
          ok: false,
          status: 503,
          reason: 'ai-disabled',
          message: 'Plain-English AI intake is currently disabled on this server.',
        }),
      },
    })

    await withServer(app, async (baseUrl) => {
      const createRes = await fetch(`${baseUrl}/api/reports`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workload: [sampleLine], restrictToProviders: [] }),
      })
      expect(createRes.status).toBe(201)
      const created = (await createRes.json()) as { id: string; url: string; sharePath: string }
      expect(created.sharePath).toBe(`/r/${created.id}`)
      expect(created.url).toBe(`${baseUrl}/r/${created.id}`)

      // Honeypot returns fake success and stores nothing.
      const botRes = await fetch(`${baseUrl}/api/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'bot@spam.example',
          reportId: created.id,
          intent: 'report',
          website: 'https://spam.example',
        }),
      })
      expect(botRes.status).toBe(201)
      expect(leads.size).toBe(0)

      // Real lead saves and sends email.
      const leadRes = await fetch(`${baseUrl}/api/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'private@company.com',
          company: 'Acme Inc',
          role: 'VP Eng',
          spendBand: '5k-25k',
          reportId: created.id,
          intent: 'report',
          website: '',
        }),
      })
      expect(leadRes.status).toBe(201)
      expect(await leadRes.json()).toMatchObject({
        saved: true,
        duplicate: false,
        emailSent: true,
        emailStatus: 'sent',
      })

      // Duplicate lead returns 200 without inserting twice or re-sending email.
      const dupRes = await fetch(`${baseUrl}/api/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'private@company.com',
          reportId: created.id,
          intent: 'report',
          website: '',
        }),
      })
      expect(dupRes.status).toBe(200)
      expect(await dupRes.json()).toMatchObject({ saved: true, duplicate: true })
      expect(leads.size).toBe(1)
      expect(emailService.sendReportEmail).toHaveBeenCalledTimes(1)

      // Public JSON contains no email or company.
      const publicRes = await fetch(`${baseUrl}/api/reports/${created.id}`)
      const publicText = await publicRes.text()
      expect(publicText).not.toContain('private@company.com')
      expect(publicText).not.toContain('Acme Inc')

      // Crawler meta injection on /r/:id points og:image to /og/:id.png.
      const shareRes = await fetch(`${baseUrl}/r/${created.id}`)
      expect(shareRes.status).toBe(200)
      const html = await shareRes.text()
      expect(html).toContain(`property="og:image" content="${baseUrl}/og/${created.id}.png"`)
      expect(html).toContain('name="twitter:card" content="summary_large_image"')

      // Unknown report ID returns noindex 404.
      const missingShare = await fetch(`${baseUrl}/r/unknown_report_00001`)
      expect(missingShare.status).toBe(404)
      const missingHtml = await missingShare.text()
      expect(missingHtml).toContain('<meta name="robots" content="noindex" />')
      expect(missingHtml).toContain('Report not found | TokenLedger')

      // Intake validation and disabled fallback.
      const badIntake = await fetch(`${baseUrl}/api/intake`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: 'short' }),
      })
      expect(badIntake.status).toBe(400)
      expect(await badIntake.json()).toMatchObject({ ok: false, reason: 'invalid-input' })

      const disabledIntake = await fetch(`${baseUrl}/api/intake`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: 'We run 40k customer chats per month on GPT-6.2 Sol.' }),
      })
      expect(disabledIntake.status).toBe(503)
      expect(await disabledIntake.json()).toMatchObject({ ok: false, reason: 'ai-disabled' })

      // Config endpoint exposes safe runtime flags and catalog version.
      const configRes = await fetch(`${baseUrl}/api/config`)
      expect(configRes.status).toBe(200)
      const configJson = (await configRes.json()) as { catalogVersion?: string }
      expect(configJson.catalogVersion).toBeTruthy()

      // Read-only catalog endpoint returns 10 providers and creator/host metadata.
      const catalogRes = await fetch(`${baseUrl}/api/catalog`)
      expect(catalogRes.status).toBe(200)
      const catalogJson = (await catalogRes.json()) as {
        providerCount: number
        modelCount: number
        unverifiedCount: number
      }
      expect(catalogJson.providerCount).toBe(10)
      expect(catalogJson.modelCount).toBeGreaterThanOrEqual(30)
      expect(catalogJson.unverifiedCount).toBeGreaterThan(0)

      // Decision-grade 12-section report endpoint matches persisted snapshot.
      const decisionRes = await fetch(`${baseUrl}/api/reports/${created.id}/decision`)
      expect(decisionRes.status).toBe(200)
      const decisionJson = (await decisionRes.json()) as {
        scenarios: unknown[]
        forecast: { horizons: unknown[] }
        pricingEvidence: unknown[]
        actionPlan: unknown[]
      }
      expect(decisionJson.scenarios.length).toBe(6)
      expect(decisionJson.forecast.horizons.length).toBe(4)
      expect(decisionJson.pricingEvidence.length).toBeGreaterThan(0)
      expect(decisionJson.actionPlan.length).toBeGreaterThan(0)

      // SVG OG card uses the white & lime-green brand identity.
      const svgRes = await fetch(`${baseUrl}/api/reports/${created.id}/og.svg`)
      expect(svgRes.status).toBe(200)
      const svgText = await svgRes.text()
      expect(svgText).toContain('#C8F169')
      expect(svgText).toContain('#FFFFFF')
      expect(svgText).not.toContain('#020617')
    })
  }, 20_000)

  it('GET /og/:id.png renders a real PNG image with PNG signature, bounded size, and no PII', async () => {
    const clientDistPath = makeTempClientDist()
    const { store: reportStore } = createMemoryStore()
    const app = createApp({ clientDistPath, reportStore })

    await withServer(app, async (baseUrl) => {
      const createRes = await fetch(`${baseUrl}/api/reports`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workload: [sampleLine], restrictToProviders: [] }),
      })
      const created = (await createRes.json()) as { id: string }

      const pngRes = await fetch(`${baseUrl}/og/${created.id}.png`)
      expect(pngRes.status).toBe(200)
      expect(pngRes.headers.get('content-type')).toBe('image/png')
      expect(pngRes.headers.get('cache-control')).toContain('max-age=3600')
      const pngBuffer = Buffer.from(await pngRes.arrayBuffer())
      expect(pngBuffer.subarray(0, 8)).toEqual(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      )
      expect(pngBuffer.length).toBeGreaterThan(5_000)
      expect(pngBuffer.length).toBeLessThan(2_000_000)
      expect(pngBuffer.toString('latin1')).not.toContain('private@company.com')
      expect(pngBuffer.toString('latin1')).not.toContain('Acme Inc')
    })
  }, 30_000)

  it('enforces per-IP rate limits on POST /api/reports and POST /api/leads with Retry-After', async () => {
    const clientDistPath = makeTempClientDist()
    const { store: reportStore } = createMemoryStore()
    const blockingRateLimiter: SqlQueryExecutor = {
      async query(text) {
        if (text.includes('INSERT INTO rate_limits')) {
          return { rows: [] }
        }
        return { rows: [{ count: 30, window_start: new Date().toISOString() }] }
      },
    }
    const app = createApp({
      clientDistPath,
      reportStore,
      rateLimitExecutor: blockingRateLimiter,
      rateLimitSalt: 'test-salt',
    })

    await withServer(app, async (baseUrl) => {
      const reportRes = await fetch(`${baseUrl}/api/reports`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workload: [sampleLine], restrictToProviders: [] }),
      })
      expect(reportRes.status).toBe(429)
      expect(Number(reportRes.headers.get('retry-after'))).toBeGreaterThan(0)

      const leadRes = await fetch(`${baseUrl}/api/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'user@example.com',
          reportId: 'share_report_00000001',
          intent: 'report',
          website: '',
        }),
      })
      expect(leadRes.status).toBe(429)
      expect(Number(leadRes.headers.get('retry-after'))).toBeGreaterThan(0)
    })
  })

  it('escapes XML special characters in OG/meta strings', () => {
    expect(escapeXml("<script>\"alert&'x'</script>")).toBe(
      '&lt;script&gt;&quot;alert&amp;&apos;x&apos;&lt;/script&gt;',
    )
  })
})
