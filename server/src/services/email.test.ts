import { calculateEngine } from '@credex/shared'
import { describe, expect, it, vi } from 'vitest'
import { createEmailService } from './email.js'

const sampleWorkload = [
  {
    provider: 'openai' as const,
    modelId: 'gpt-6.2-sol',
    requestsPerMonth: 10_000,
    averageInputTokens: 500,
    averageOutputTokens: 200,
    taskType: 'chat' as const,
    qualityRequirement: 'good-enough' as const,
    repeatedPrefixShare: 0.2,
    batchableShare: 0,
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
  },
]

const sampleReport = {
  id: 'report_email_test_01',
  workload: sampleWorkload,
  result: calculateEngine(sampleWorkload),
  createdAt: '2026-12-23T10:00:00.000Z',
}

describe('createEmailService', () => {
  it('returns disabled cleanly when RESEND_API_KEY is unset', async () => {
    const fetchMock = vi.fn<typeof fetch>()
    const service = createEmailService({ apiKey: '', fetchImpl: fetchMock })
    const result = await service.sendReportEmail({ to: 'user@example.com', report: sampleReport })
    expect(result).toEqual({ sent: false, status: 'disabled' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('posts formatted report email to Resend and handles HTTP failures gracefully', async () => {
    const okFetch = vi.fn<typeof fetch>(
      async () => new Response('{"id":"re_123"}', { status: 200 }),
    )
    const service = createEmailService({
      apiKey: 're_test_key',
      publicBaseUrl: 'https://tokenledger.example',
      fetchImpl: okFetch,
    })

    const sent = await service.sendReportEmail({ to: 'user@example.com', report: sampleReport })
    expect(sent).toEqual({ sent: true, status: 'sent' })
    expect(okFetch).toHaveBeenCalledTimes(1)
    const call = okFetch.mock.calls[0]
    expect(call?.[0]).toBe('https://api.resend.com/emails')
    expect(String(call?.[1]?.body)).toContain('https://tokenledger.example/r/report_email_test_01')

    const failingFetch = vi.fn<typeof fetch>(async () => new Response('error', { status: 500 }))
    const failingService = createEmailService({ apiKey: 're_test_key', fetchImpl: failingFetch })
    const failed = await failingService.sendReportEmail({
      to: 'user@example.com',
      report: sampleReport,
    })
    expect(failed).toEqual({ sent: false, status: 'failed' })
  })
})
