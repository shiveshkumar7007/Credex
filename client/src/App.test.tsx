import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import App from './App'

it('renders an honest placeholder with header and footer outside main', () => {
  const page = renderToStaticMarkup(<App />)

  expect(page).toContain('LLM cost optimizer')
  expect(page).toContain('Workload analysis and savings estimates are not available yet.')
  expect(page).not.toContain('Day 1')

  const headerEnd = page.indexOf('</header>')
  const mainStart = page.indexOf('<main')
  const mainEnd = page.indexOf('</main>')
  const footerStart = page.indexOf('<footer')

  expect(headerEnd).toBeGreaterThan(-1)
  expect(mainStart).toBeGreaterThan(headerEnd)
  expect(mainEnd).toBeGreaterThan(mainStart)
  expect(footerStart).toBeGreaterThan(mainEnd)
})
