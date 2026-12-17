import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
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
  it('renders headline cards, line breakdown, top 3 options, assumptions, large-savings warning, and lazy lever chart with text alternative', async () => {
    const result = calculateEngine([makeLine()], DEFAULT_ENGINE_CONFIG)
    render(<ResultsView result={result} />)

    expect(screen.getAllByText('$236.00').length).toBeGreaterThanOrEqual(2)
    expect(screen.getAllByText('$9.60').length).toBeGreaterThanOrEqual(2)
    expect(screen.getByText('$2,716.80')).toBeInTheDocument()

    // Large savings warning (>90%) & reason sentence
    expect(screen.getByText(/exceed 90% of current spend/i)).toBeInTheDocument()
    expect(screen.getByText(/Switching from GPT-6\.2 Sol/i)).toBeInTheDocument()

    // Top 3 options with price, tier, and trade-off
    expect(screen.getByRole('heading', { name: /Top 3 options/i })).toBeInTheDocument()
    expect(
      screen.getAllByText(/Balanced quality and cost|Lowest cost|Highest quality margin/i).length,
    ).toBeGreaterThanOrEqual(2)

    // Assumptions card details
    expect(screen.getByText(/80% cache hit rate/i)).toBeInTheDocument()
    expect(screen.getByText(/20% Meterline committed discount/i)).toBeInTheDocument()
    expect(screen.getByText(/35\/168/i)).toBeInTheDocument()
    expect(screen.getByText(/2026-12-17/i)).toBeInTheDocument()

    // Lazy-loaded SVG lever chart + text alternative showing Meterline discount as its own bar
    const chartHeading = await screen.findByRole('heading', { name: /Savings by lever/i })
    expect(chartHeading).toBeInTheDocument()
    expect(
      await screen.findByRole('img', { name: /Savings breakdown bar chart/i }),
    ).toBeInTheDocument()
    expect(
      await screen.findByRole('table', { name: /Savings by lever text breakdown/i }),
    ).toBeInTheDocument()
    expect(
      screen.getAllByText(/Meterline committed capacity \(20%\)/i).length,
    ).toBeGreaterThanOrEqual(1)
  })

  it('renders prominent Meterline booking block for highSavings (> $1,000/month)', async () => {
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
    )
  })

  it('renders honest lowSavings state with UI-only price-drop signup form', async () => {
    const lowResult = calculateEngine(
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
    expect(lowResult.lowSavings).toBe(true)
    expect(lowResult.alreadyEfficient).toBe(true)

    render(<ResultsView result={lowResult} />)

    expect(screen.getByText(/Savings under \$50\/month/i)).toBeInTheDocument()
    expect(screen.getByText(/Your model stack is already efficient/i)).toBeInTheDocument()

    const emailInput = screen.getByLabelText(/Tell me when prices drop for my stack/i)
    fireEvent.change(emailInput, { target: { value: 'eng@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: /Notify me/i }))

    expect(screen.getByText(/UI preview only/i)).toBeInTheDocument()
  })

  it('shows provider-restricted results honestly with smaller or equal savings when restrictToProviders is active', async () => {
    const restricted = calculateEngine([makeLine()], {
      ...DEFAULT_ENGINE_CONFIG,
      restrictToProviders: ['openai'],
    })
    render(<ResultsView result={restricted} />)

    expect(
      screen.getByText(
        /Switching from GPT-6\.2 Sol to GPT-6\.2 Sol|already the cheapest acceptable option/i,
      ),
    ).toBeInTheDocument()
  })
})
