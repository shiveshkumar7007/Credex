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

const mappedIntakeLine = {
  ...sampleLine,
  modelHint: 'GPT-4-class',
}

afterEach(() => {
  vi.unstubAllGlobals()
  window.localStorage.clear()
  window.history.pushState({}, '', '/')
})

describe('Day 4 & Day 5 client flows', () => {
  it('shows honest fallback notice when AI intake is disabled', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url === '/api/config') {
        return new Response(JSON.stringify({ aiEnabled: false, bookingUrl: null }), {
          status: 200,
        })
      }
      return new Response(
        JSON.stringify({
          ok: false,
          reason: 'ai-disabled',
          message: 'Plain-English AI intake is currently disabled on this server.',
        }),
        { status: 503, headers: { 'Content-Type': 'application/json' } },
      )
    })
    vi.stubGlobal('fetch', fetchMock)

    render(<App />)

    fireEvent.change(screen.getByLabelText(/Plain-English workload description/i), {
      target: { value: 'Support bot with 40k chats per month on GPT-4-class' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Fill form from description/i }))

    expect(
      await screen.findByText(/Plain-English AI intake is currently disabled/i),
    ).toBeInTheDocument()
  })

  it('shows editable review table with inferred badges before confirming into the form', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url === '/api/config') {
        return new Response(JSON.stringify({ aiEnabled: true, bookingUrl: null }), {
          status: 200,
        })
      }
      return new Response(
        JSON.stringify({
          ok: true,
          lines: [mappedIntakeLine],
          assumptions: ['Mapped GPT-4-class to gpt-6.2-sol.'],
          confidence: 'medium',
          modelUsed: 'fake-intake-model',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    })
    vi.stubGlobal('fetch', fetchMock)

    render(<App />)

    fireEvent.change(screen.getByLabelText(/Plain-English workload description/i), {
      target: { value: 'Support bot with 40k chats per month on GPT-4-class' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Fill form from description/i }))

    expect(await screen.findByText(/Review extracted lines/i)).toBeInTheDocument()
    expect(screen.getByText(/Mapped GPT-4-class to gpt-6.2-sol/i)).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /Estimated savings report/i })).toBeNull()

    // Edit input/output tokens and prefix share directly inside the review table before confirming.
    fireEvent.change(screen.getByLabelText(/Extracted line 1 average input tokens/i), {
      target: { value: '1800' },
    })
    fireEvent.change(screen.getByLabelText(/Extracted line 1 batchable percent/i), {
      target: { value: '50' },
    })

    fireEvent.click(screen.getByRole('button', { name: /Confirm & load into form/i }))
    expect(await screen.findByText(/Inferred by AI — review:/i)).toBeInTheDocument()
    expect(window.localStorage.getItem('llm-cost-optimizer.workload.v1')).toContain(
      '"averageInputTokens":1800',
    )
    expect(window.localStorage.getItem('llm-cost-optimizer.workload.v1')).toContain(
      '"batchableShare":0.5',
    )

    const outputTokens = screen.getByLabelText(/Average output tokens/i)
    fireEvent.change(outputTokens, { target: { value: '400' } })
    expect(screen.getByText(/Inferred by AI — review:/i).textContent).not.toContain('Output tokens')
  })

  it('generates a shareable report link and submits lead email with honest status', async () => {
    const result = calculateEngine([sampleLine])
    const fetchMock = vi.fn(async (url: string) => {
      if (url === '/api/reports') {
        return new Response(
          JSON.stringify({
            id: 'share_report_00000001',
            url: 'http://localhost/r/share_report_00000001',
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
            duplicate: false,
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

    const fetchMock = vi.fn(async (url: string) => {
      if (url === '/api/config') {
        return new Response(JSON.stringify({ aiEnabled: false, bookingUrl: null }), {
          status: 200,
        })
      }
      return new Response(
        JSON.stringify({
          id: 'share_report_00000009',
          workload: [sampleLine],
          result,
          createdAt: '2026-12-23T12:00:00.000Z',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    })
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

  it('clears saved share link state when the user recalculates a new workload', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url === '/api/config') {
        return new Response(JSON.stringify({ aiEnabled: false, bookingUrl: null }), {
          status: 200,
        })
      }
      if (url === '/api/reports') {
        return new Response(
          JSON.stringify({
            id: 'share_report_00000077',
            url: 'http://localhost/r/share_report_00000077',
            sharePath: '/r/share_report_00000077',
            result: calculateEngine([sampleLine]),
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } },
        )
      }
      return new Response('{}', { status: 404 })
    })
    vi.stubGlobal('fetch', fetchMock)

    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: /Load example/i }))
    fireEvent.click(await screen.findByRole('button', { name: /Generate shareable link/i }))
    expect(
      await screen.findByRole('link', { name: /\/r\/share_report_00000077/i }),
    ).toBeInTheDocument()

    // Recalculate after editing a request count -> old share link must disappear.
    fireEvent.change(screen.getAllByLabelText(/Requests per month/i)[0]!, {
      target: { value: '50000' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Calculate savings/i }))

    await waitFor(() => {
      expect(screen.queryByRole('link', { name: /\/r\/share_report_00000077/i })).toBeNull()
      expect(screen.getByRole('button', { name: /Generate shareable link/i })).toBeInTheDocument()
    })
  })
})
