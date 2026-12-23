import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import App from './App'

describe('App shell, end-to-end calculation, and provider restriction flow', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('renders TokenLedger and the workload form inside main with header and footer outside main', () => {
    const { container } = render(<App />)

    expect(screen.getAllByText('TokenLedger').length).toBeGreaterThanOrEqual(2)
    expect(
      screen.getByRole('heading', { name: /Estimate real LLM API savings/i }),
    ).toBeInTheDocument()
    expect(screen.getByRole('form', { name: /Workload cost estimator/i })).toBeInTheDocument()

    const html = container.innerHTML
    const headerEnd = html.indexOf('</header>')
    const mainStart = html.indexOf('<main')
    const mainEnd = html.indexOf('</main>')
    const footerStart = html.indexOf('<footer')

    expect(headerEnd).toBeGreaterThan(-1)
    expect(mainStart).toBeGreaterThan(headerEnd)
    expect(mainEnd).toBeGreaterThan(mainStart)
    expect(footerStart).toBeGreaterThan(mainEnd)
  })

  it('runs calculation on Load example and respects Only consider my current provider toggle', async () => {
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: /Load example/i }))
    expect(
      await screen.findByRole('heading', { name: /Estimated savings report/i }),
    ).toBeInTheDocument()
    expect(screen.getByText('$14.40')).toBeInTheDocument()

    // Restricting to current OpenAI provider prevents recommending Mistral models
    fireEvent.click(screen.getByLabelText(/Only consider my current provider/i))
    fireEvent.click(screen.getByRole('button', { name: /Calculate savings/i }))

    expect(screen.getByText(/Restricted to current provider/i)).toBeInTheDocument()
    expect(screen.queryByText('$14.40')).not.toBeInTheDocument()
  })

  it('toggles dark mode on and off from the navbar and persists the preference', () => {
    render(<App />)
    const toggle = screen.getByRole('button', { name: /Switch to dark mode/i })
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    expect(document.documentElement.dataset.theme).toBe('light')

    fireEvent.click(toggle)
    expect(screen.getByRole('button', { name: /Switch to light mode/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(window.localStorage.getItem('tokenledger.theme.v1')).toBe('dark')

    fireEvent.click(screen.getByRole('button', { name: /Switch to light mode/i }))
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(window.localStorage.getItem('tokenledger.theme.v1')).toBe('light')
  })
})
