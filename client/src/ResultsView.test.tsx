import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { DEFAULT_ENGINE_CONFIG, calculateEngine } from '@credex/shared'
import type { WorkloadLine } from '@credex/shared'
import ResultsView from './components/ResultsView'

function makeLine(overrides: Partial<WorkloadLine> = {}): WorkloadLine {
  return {
    provider: 'openai',
    modelId: 'gpt-6.2-sol',
    requestsPerMonth: 40_000,
    averageInputTokens: 1_200,
    averageOutputTokens: 350,
    taskType: 'chat',
    qualityRequirement: 'good-enough',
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
    ...overrides,
  }
}

describe('ResultsView', () => {
  it('renders headline cards, line breakdown, top 3 options, assumptions, and large-savings warning', () => {
    const result = calculateEngine([makeLine()], DEFAULT_ENGINE_CONFIG)
    render(<ResultsView result={result} />)

    expect(screen.getAllByText('$236.00').length).toBeGreaterThanOrEqual(2)
    expect(screen.getAllByText('$9.60').length).toBeGreaterThanOrEqual(2)
    expect(screen.getByText('$2,716.80')).toBeInTheDocument()

    expect(screen.getByText(/exceed 90% of current spend/i)).toBeInTheDocument()
    expect(screen.getByText(/Switching from GPT-6\.2 Sol/i)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Top 3 options/i })).toBeInTheDocument()
    expect(
      screen.getAllByText(/Balanced quality and cost|Lowest cost|Highest quality margin/i).length,
    ).toBeGreaterThanOrEqual(2)

    expect(screen.getByText(/80% cache hit rate/i)).toBeInTheDocument()
    expect(screen.getByText(/20% Meterline committed discount/i)).toBeInTheDocument()
    expect(screen.getByText(/35\/168/i)).toBeInTheDocument()
    expect(screen.getByText(/2026-12-23/i)).toBeInTheDocument()
  })

  it('renders scenarios, forecast bands, FinOps workbench, Pareto chart, exports, and decision report when workload is provided', async () => {
    const line = makeLine({ name: 'Support chatbot', category: 'customer-support' })
    const result = calculateEngine([line], DEFAULT_ENGINE_CONFIG)
    render(<ResultsView result={result} workload={[line]} />)

    expect(
      await screen.findByRole('heading', { name: /Strategy scenarios/i }, { timeout: 5000 }),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Cost forecast/i })).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: /Advanced intelligence & FinOps workbench/i }),
    ).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Pareto frontier scatter plot/i })).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: /Gateway overhead comparison/i }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Export CSV/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Export JSON/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Copy Markdown/i })).toBeInTheDocument()
    expect(screen.getByText(/Decision-grade engineering report/i)).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        name: /Research Lab — architecture & paper-backed simulators/i,
      }),
    ).toBeInTheDocument()
    expect(
      await screen.findByText(/Plain-English bottom line/i, undefined, { timeout: 5000 }),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Your bill, step by step/i })).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: /Quick answers backed by AI cost research/i }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Print \/ Save PDF/i })).toBeInTheDocument()
  })

  it('renders the lazy-loaded lever chart and its accessible text table with Meterline bar', async () => {
    const result = calculateEngine([makeLine()], DEFAULT_ENGINE_CONFIG)
    render(<ResultsView result={result} />)

    expect(await screen.findByRole('heading', { name: /Savings by lever/i })).toBeInTheDocument()
    expect(
      await screen.findByRole('img', { name: /Savings breakdown bar chart/i }),
    ).toBeInTheDocument()
    const table = await screen.findByRole('table', { name: /Savings by lever text breakdown/i })
    expect(table).toBeInTheDocument()
    expect(table.textContent).toMatch(/Meterline committed capacity \(20%\)/i)
  })

  it('renders prominent Meterline booking block for highSavings (> $1,000/month)', () => {
    const highResult = calculateEngine(
      [makeLine({ requestsPerMonth: 500_000 })],
      DEFAULT_ENGINE_CONFIG,
    )
    expect(highResult.highSavings).toBe(true)

    render(<ResultsView result={highResult} />)

    expect(
      screen.getByRole('region', { name: /Meterline committed capacity/i }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Book a capacity review call/i })).toHaveAttribute(
      'href',
      '#book-capacity-review',
    )
  })

  it('renders honest lowSavings state and submits price-drop alert as intent price-alert', async () => {
    const lowLine = makeLine({
      provider: 'mistral',
      modelId: 'ministral-3b-2512',
      requestsPerMonth: 50_000,
      averageInputTokens: 500,
      averageOutputTokens: 100,
      qualityRequirement: 'cheapest-that-works',
      repeatedPrefixShare: 0,
      batchableShare: 0,
    })
    const lowResult = calculateEngine([lowLine], DEFAULT_ENGINE_CONFIG)
    expect(lowResult.lowSavings).toBe(true)

    const fetchMock = vi.fn(async (url: string) => {
      if (url === '/api/reports') {
        return new Response(
          JSON.stringify({
            id: 'low_report_0000000001',
            url: 'http://localhost/r/low_report_0000000001',
            sharePath: '/r/low_report_0000000001',
            result: lowResult,
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } },
        )
      }
      return new Response(
        JSON.stringify({
          leadId: 'alert_lead_0000000001',
          saved: true,
          duplicate: false,
          emailSent: false,
          emailStatus: 'disabled',
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      )
    })
    vi.stubGlobal('fetch', fetchMock)

    render(<ResultsView result={lowResult} workload={[lowLine]} />)

    expect(screen.getByText(/Savings under \$50\/month/i)).toBeInTheDocument()

    const emailInput = screen.getByLabelText(/Tell me when prices drop for my stack/i)
    fireEvent.change(emailInput, { target: { value: 'eng@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: /Notify me/i }))

    expect(await screen.findByText(/Price-drop alert saved/i)).toBeInTheDocument()
    const leadCall = fetchMock.mock.calls.find((call) => call[0] === '/api/leads') as
      [string, RequestInit] | undefined
    expect(String(leadCall?.[1]?.body)).toContain('"intent":"price-alert"')
    vi.unstubAllGlobals()
  })

  it('renders honest alreadyEfficient state without invented optimisation savings', () => {
    const efficientResult = calculateEngine(
      [
        makeLine({
          provider: 'mistral',
          modelId: 'ministral-3b-2512',
          requestsPerMonth: 50_000,
          averageInputTokens: 500,
          averageOutputTokens: 100,
          qualityRequirement: 'cheapest-that-works',
          repeatedPrefixShare: 0,
          batchableShare: 0,
        }),
      ],
      DEFAULT_ENGINE_CONFIG,
    )
    expect(efficientResult.alreadyEfficient).toBe(true)
    expect(efficientResult.totals.optimisationSavings).toBe(0)

    render(<ResultsView result={efficientResult} />)

    expect(screen.getByText(/Your model stack is already efficient/i)).toBeInTheDocument()
    expect(screen.getByText(/Optimisation levers save less than 5%/i)).toBeInTheDocument()
  })

  it('surfaces current-model-deprecated warning when workload runs a deprecated model', () => {
    const deprecatedResult = calculateEngine(
      [
        makeLine({
          provider: 'groq',
          modelId: 'llama-3.1-8b-instant',
          qualityRequirement: 'cheapest-that-works',
          repeatedPrefixShare: 0,
          batchableShare: 0,
        }),
      ],
      DEFAULT_ENGINE_CONFIG,
    )

    render(<ResultsView result={deprecatedResult} />)

    expect(screen.getByText(/current-model-deprecated/i)).toBeInTheDocument()
    expect(screen.getByText(/gpt-oss-20b/i)).toBeInTheDocument()
  })
})
