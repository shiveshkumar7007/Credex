import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import App from './App'

it('renders an honest placeholder without claiming cost estimates', () => {
  const page = renderToStaticMarkup(<App />)

  expect(page).toContain('LLM cost optimizer')
  expect(page).toContain('Workload analysis and savings estimates are not available yet.')
})
