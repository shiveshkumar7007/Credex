import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App'

describe('App shell landmarks', () => {
  it('renders the workload form inside main with header and footer outside main', () => {
    const { container } = render(<App />)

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
})
