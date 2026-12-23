import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import type { Express } from 'express'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp } from './app.js'
import { createReportStore } from './db/reports.js'
import { INSERT_LEAD_SQL, INSERT_REPORT_SQL, SELECT_REPORT_BY_ID_SQL } from './db/reports.js'
import type { SqlQueryExecutor } from './db/rate-limit.js'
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
        return { rows: [{ id: String(values[0]), created_at: '2026-12-23T12:01:00.000Z' }] }
      }
      throw new Error(`Unexpected SQL: ${text}`)
    },
  }
  return createReportStore(executor, () => {
    seq += 1
    return `share_report_0000000${seq}`
  })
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

describe('Day 4 API routes and crawler OG injection', () => {
  it('saves a report, serves public JSON without PII, renders OG SVG, injects meta on /r/:id, and records leads', async () => {
    const clientDistPath = makeTempClientDist()
    const reportStore = createMemoryStore()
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
      const created = (await createRes.json()) as { id: string; sharePath: string }
      expect(created.sharePath).toBe(`/r/${created.id}`)

      const leadRes = await fetch(`${baseUrl}/api/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'private@company.com',
          company: 'Acme Inc',
          role: 'VP Eng',
          spendBand: '5k-25k',
          reportId: created.id,
        }),
      })
      expect(leadRes.status).toBe(201)
      expect(await leadRes.json()).toMatchObject({
        saved: true,
        emailSent: true,
        emailStatus: 'sent',
      })

      const publicRes = await fetch(`${baseUrl}/api/reports/${created.id}`)
      expect(publicRes.status).toBe(200)
      const publicText = await publicRes.text()
      expect(publicText).not.toContain('private@company.com')

      const ogRes = await fetch(`${baseUrl}/api/reports/${created.id}/og.svg`)
      expect(ogRes.status).toBe(200)
      expect(ogRes.headers.get('content-type')).toContain('image/svg+xml')
      const svg = await ogRes.text()
      expect(svg).toContain('<svg')
      expect(svg).toContain('TokenLedger')
      expect(svg).not.toContain('private@company.com')

      const shareRes = await fetch(`${baseUrl}/r/${created.id}`)
      expect(shareRes.status).toBe(200)
      const html = await shareRes.text()
      expect(html).toContain('property="og:title"')
      expect(html).toContain(
        `property="og:image" content="${baseUrl}/api/reports/${created.id}/og.svg"`,
      )
      expect(html).toContain('name="twitter:card" content="summary_large_image"')

      const missingShare = await fetch(`${baseUrl}/r/unknown_report_00001`)
      expect(missingShare.status).toBe(404)
      expect(await missingShare.text()).toContain('Report not found | TokenLedger')

      const badIntake = await fetch(`${baseUrl}/api/intake`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: 'short' }),
      })
      expect(badIntake.status).toBe(400)

      const disabledIntake = await fetch(`${baseUrl}/api/intake`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          description: 'We run 40k customer chats per month on GPT-6.2 Sol.',
        }),
      })
      expect(disabledIntake.status).toBe(503)
    })
  })

  it('escapes XML special characters in OG/meta strings', () => {
    expect(escapeXml("<script>\"alert&'x'</script>")).toBe(
      '&lt;script&gt;&quot;alert&amp;&apos;x&apos;&lt;/script&gt;',
    )
  })
})
