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
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#020617"/>
      <stop offset="100%" stop-color="#0f172a"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect x="48" y="48" width="1104" height="534" rx="28" fill="#0b1224" stroke="#1e293b" stroke-width="2"/>

  <rect x="92" y="96" width="52" height="52" rx="14" fill="#67e8f9"/>
  <text x="118" y="132" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="30" font-weight="700" fill="#020617">T</text>
  <text x="162" y="124" font-family="system-ui, -apple-system, sans-serif" font-size="28" font-weight="700" fill="#f1f5f9">TokenLedger</text>
  <text x="162" y="148" font-family="system-ui, -apple-system, sans-serif" font-size="16" fill="#94a3b8">Deterministic LLM Cost Optimizer</text>

  <text x="1108" y="130" text-anchor="end" font-family="system-ui, -apple-system, sans-serif" font-size="18" fill="#cbd5e1">${workloadLabel}</text>

  <text x="92" y="255" font-family="system-ui, -apple-system, sans-serif" font-size="54" font-weight="700" fill="#67e8f9">${escapeXml(headline)}</text>
  <text x="92" y="302" font-family="system-ui, -apple-system, sans-serif" font-size="24" fill="#cbd5e1">${escapeXml(subline)}</text>

  <rect x="92" y="360" width="318" height="148" rx="18" fill="#0f172a" stroke="#334155" stroke-width="2"/>
  <text x="120" y="405" font-family="system-ui, -apple-system, sans-serif" font-size="16" fill="#94a3b8">CURRENT MONTHLY</text>
  <text x="120" y="468" font-family="system-ui, -apple-system, sans-serif" font-size="48" font-weight="700" fill="#f8fafc">${current}</text>

  <rect x="441" y="360" width="318" height="148" rx="18" fill="#0f172a" stroke="#0891b2" stroke-width="2"/>
  <text x="469" y="405" font-family="system-ui, -apple-system, sans-serif" font-size="16" fill="#67e8f9">OPTIMISED MONTHLY</text>
  <text x="469" y="468" font-family="system-ui, -apple-system, sans-serif" font-size="48" font-weight="700" fill="#67e8f9">${optimised}</text>

  <rect x="790" y="360" width="318" height="148" rx="18" fill="#0f172a" stroke="#059669" stroke-width="2"/>
  <text x="818" y="405" font-family="system-ui, -apple-system, sans-serif" font-size="16" fill="#6ee7b7">ANNUAL SAVINGS</text>
  <text x="818" y="468" font-family="system-ui, -apple-system, sans-serif" font-size="48" font-weight="700" fill="#6ee7b7">${annual}</text>

  <text x="92" y="548" font-family="system-ui, -apple-system, sans-serif" font-size="16" fill="#64748b">Report ID: ${escapeXml(report.id)} · Public estimate only (no email or private lead data included)</text>
</svg>`
}
