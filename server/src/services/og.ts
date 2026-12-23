import type { PublicReportResponse } from '@credex/shared'

const CURRENCY = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

export function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

export function formatReportShareMeta(report: PublicReportResponse): {
  title: string
  description: string
} {
  const current = CURRENCY.format(report.result.totals.currentMonthly)
  const optimised = CURRENCY.format(report.result.totals.optimisedMonthly)
  const savings = CURRENCY.format(report.result.totals.monthlySavings)
  const annual = CURRENCY.format(report.result.totals.annualSavings)
  const lineCount = report.workload.length
  const lineLabel = lineCount === 1 ? '1 workload' : `${lineCount} workloads`

  if (report.result.alreadyEfficient) {
    return {
      title: `TokenLedger Report — Already efficient (${current}/mo)`,
      description: `Deterministic estimate for ${lineLabel}: ${current}/mo current spend, ${optimised}/mo with assumed committed capacity.`,
    }
  }

  return {
    title: `TokenLedger Report — Save ${savings}/mo (${annual}/yr)`,
    description: `Deterministic estimate for ${lineLabel}: ${current}/mo current spend down to ${optimised}/mo optimised.`,
  }
}

export function renderReportOgSvg(report: PublicReportResponse): string {
  const current = escapeXml(CURRENCY.format(report.result.totals.currentMonthly))
  const optimised = escapeXml(CURRENCY.format(report.result.totals.optimisedMonthly))
  const savings = escapeXml(CURRENCY.format(report.result.totals.monthlySavings))
  const annual = escapeXml(CURRENCY.format(report.result.totals.annualSavings))
  const lineCount = report.workload.length
  const workloadLabel = escapeXml(
    lineCount === 1 ? '1 workload analysed' : `${lineCount} workloads analysed`,
  )
  const headline = report.result.alreadyEfficient
    ? 'Stack is already efficient'
    : `Estimated savings: ${savings}/mo`
  const subline = report.result.alreadyEfficient
    ? `Optimisation levers save under 5% before committed capacity`
    : `${annual} estimated annual savings across 5 deterministic levers`

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-label="${escapeXml(headline)}">
  <rect width="1200" height="630" fill="#F7F9F4"/>
  <rect x="40" y="40" width="1120" height="550" rx="20" fill="#FFFFFF" stroke="#CFD6C8" stroke-width="2"/>
  <rect x="40" y="40" width="1120" height="10" fill="#C8F169"/>

  <rect x="88" y="96" width="52" height="52" rx="12" fill="#C8F169" stroke="#85B832" stroke-width="2"/>
  <text x="114" y="132" text-anchor="middle" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="30" font-weight="700" fill="#192019">T</text>
  <text x="158" y="122" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="28" font-weight="700" fill="#192019">TokenLedger</text>
  <text x="158" y="146" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="16" fill="#545D53">Deterministic LLM Cost Optimization Platform</text>

  <text x="1112" y="128" text-anchor="end" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="18" font-weight="600" fill="#4D6B10">${workloadLabel}</text>

  <text x="88" y="250" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="54" font-weight="700" fill="#192019">${escapeXml(headline)}</text>
  <text x="88" y="298" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="23" fill="#545D53">${escapeXml(subline)}</text>

  <rect x="88" y="356" width="322" height="148" rx="14" fill="#F7F9F4" stroke="#E6EAE1" stroke-width="2"/>
  <text x="116" y="400" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="15" font-weight="600" fill="#545D53">CURRENT MONTHLY</text>
  <text x="116" y="464" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="46" font-weight="700" fill="#192019">${current}</text>

  <rect x="439" y="356" width="322" height="148" rx="14" fill="#FFFFFF" stroke="#CFD6C8" stroke-width="2"/>
  <text x="467" y="400" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="15" font-weight="600" fill="#545D53">OPTIMISED MONTHLY</text>
  <text x="467" y="464" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="46" font-weight="700" fill="#192019">${optimised}</text>

  <rect x="790" y="356" width="322" height="148" rx="14" fill="#F2F8E8" stroke="#A8D94D" stroke-width="2"/>
  <text x="818" y="400" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="15" font-weight="600" fill="#4D6B10">ANNUAL SAVINGS</text>
  <text x="818" y="464" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="46" font-weight="700" fill="#192019">${annual}</text>

  <line x1="88" y1="530" x2="1112" y2="530" stroke="#E6EAE1" stroke-width="1"/>
  <text x="88" y="560" font-family="Inter, system-ui, -apple-system, sans-serif" font-size="15" fill="#687166">Report ID: ${escapeXml(report.id)} · Public estimate only (no email or private lead data included)</text>
</svg>`
}
