import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { calculateEngine } from '@credex/shared'
import App from './App'
import ResultsView from './components/ResultsView'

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
    averageInputTokens: true,
    averageOutputTokens: true,
    taskType: false,
    qualityRequirement: true,
    repeatedPrefixShare: true,
    batchableShare: true,
  },
}

afterEach(() => {
  vi.unstubAllGlobals()
  window.localStorage.clear()
  window.history.pushState({}, '', '/')
})

describe('Day 4 client flows', () => {
  it('shows honest fallback notice when AI intake is disabled', async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            error: 'Plain-English AI intake is currently disabled on this server.',
            reason: 'ai-disabled',
          }),
          { status: 503, headers: { 'Content-Type': 'application/json' } },
        ),
    )
    vi.stubGlobal('fetch', fetchMock)

    render(<App />)

    fireEvent.change(screen.getByLabelText(/Plain-English workload description/i), {
      target: { value: 'Support bot with 40k chats per month on GPT-6.2 Sol' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Extract into form/i }))

    expect(
      await screen.findByText(/Plain-English AI intake is currently disabled/i),
    ).toBeInTheDocument()
  })

  it('loads extracted lines with inferred badges and clears badges when edited', async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            lines: [sampleLine],
            notes: ['Assumed typical chat token counts.'],
            modelUsed: 'gpt-4o-mini',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
    )
    vi.stubGlobal('fetch', fetchMock)

    render(<App />)

    fireEvent.change(screen.getByLabelText(/Plain-English workload description/i), {
      target: { value: 'Support bot with 40k chats per month on GPT-6.2 Sol' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Extract into form/i }))

    expect(await screen.findByText(/Inferred by AI — review:/i)).toBeInTheDocument()
    expect(screen.getByText(/Assumed typical chat token counts/i)).toBeInTheDocument()

    const inputTokens = screen.getByLabelText(/Average input tokens/i)
    fireEvent.change(inputTokens, { target: { value: '1500' } })

    expect(screen.getByText(/Inferred by AI — review:/i).textContent).not.toContain('Input tokens')
  })

  it('generates a shareable report link and submits lead email with honest status', async () => {
    const result = calculateEngine([sampleLine])
    const fetchMock = vi.fn(async (url: string) => {
      if (url === '/api/reports') {
        return new Response(
          JSON.stringify({
            id: 'share_report_00000001',
            sharePath: '/r/share_report_00000001',
            result,
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } },
        )
      }
      if (url === '/api/leads') {
        return new Response(
          JSON.stringify({
            leadId: 'lead_record_000000001',
            saved: true,
            emailSent: false,
            emailStatus: 'disabled',
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } },
        )
      }
      return new Response('{}', { status: 404 })
    })
    vi.stubGlobal('fetch', fetchMock)

    render(<ResultsView result={result} workload={[sampleLine]} />)

    fireEvent.click(screen.getByRole('button', { name: /Generate shareable link/i }))
    expect(
      await screen.findByRole('link', { name: /\/r\/share_report_00000001/i }),
    ).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText(/Work email/i), {
      target: { value: 'founder@company.com' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Save & email report/i }))

    expect(await screen.findByText(/Email sending is disabled on this server/i)).toBeInTheDocument()
  })

  it('renders a shared report on /r/:id and returns to calculator on Run your own workload', async () => {
    const result = calculateEngine([sampleLine])
    window.history.pushState({}, '', '/r/share_report_00000009')

    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            id: 'share_report_00000009',
            workload: [sampleLine],
            result,
            createdAt: '2026-12-23T12:00:00.000Z',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
    )
    vi.stubGlobal('fetch', fetchMock)

    render(<App />)

    expect(await screen.findByText(/Shared savings report/i)).toBeInTheDocument()
    expect(screen.getByText(/share_report_00000009/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Run your own workload/i }))
    await waitFor(() => {
      expect(window.location.pathname).toBe('/')
      expect(screen.getByText(/Estimate real LLM API savings/i)).toBeInTheDocument()
    })
  })
})
