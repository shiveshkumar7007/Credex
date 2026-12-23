import type { DecisionReport } from './decision-report.js'
import type { EngineResult } from './engine/types.js'
import type { WorkloadLine } from './workload.js'

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and formats RFC-4180 CSV cells.
 */
function csvCell(raw: string | number | boolean | null | undefined): string {
  const str = raw === null || raw === undefined ? '' : String(raw)
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replaceAll('"', '""')}"`
  }
  return neutralized
}

export function formatReportAsCsv(
  workload: readonly WorkloadLine[],
  result: EngineResult,
  decisionReport: DecisionReport,
): string {
  const header = [
    'Line',
    'Workload Name',
    'Category',
    'Current Provider',
    'Current Model',
    'Recommended Model',
    'Requests / Mo',
    'Avg Input Tokens',
    'Avg Output Tokens',
    'Current Monthly USD',
    'Optimised Monthly USD',
    'Downgrade Saving USD',
    'Caching Saving USD',
    'Batch Saving USD',
    'Routing Saving USD',
    'Committed Capacity USD',
    'Total Monthly Saving USD',
    'Annual Saving USD',
    'Confidence',
    'Catalog Version',
  ]

  const rows = result.lines.map((lineResult, idx) => {
    const line = workload[idx]
    const totalLineSaving = Number(
      (lineResult.optimisationSavings + lineResult.meterlineSavings).toFixed(2),
    )
    return [
      idx + 1,
      line?.name ?? `Workload ${idx + 1}`,
      line?.category ?? line?.taskType ?? '',
      line?.provider ?? '',
      lineResult.currentModelId,
      lineResult.recommendedModelId,
      line?.requestsPerMonth ?? 0,
      line?.averageInputTokens ?? 0,
      line?.averageOutputTokens ?? 0,
      lineResult.currentCost.toFixed(2),
      lineResult.finalCost.toFixed(2),
      lineResult.savings.downgrade.toFixed(2),
      lineResult.savings.caching.toFixed(2),
      lineResult.savings.batch.toFixed(2),
      lineResult.savings.routing.toFixed(2),
      lineResult.savings.committedCapacity.toFixed(2),
      totalLineSaving.toFixed(2),
      lineResult.annualSavings.toFixed(2),
      lineResult.confidence ?? 'medium',
      decisionReport.catalogVersion,
    ].map(csvCell)
  })

  const totalsRow = [
    'TOTAL',
    `${workload.length} workloads`,
    '',
    '',
    '',
    '',
    decisionReport.currentStateAnalysis.totalMonthlyRequests,
    '',
    '',
    result.totals.currentMonthly.toFixed(2),
    result.totals.optimisedMonthly.toFixed(2),
    result.totals.perLever.downgrade.toFixed(2),
    result.totals.perLever.caching.toFixed(2),
    result.totals.perLever.batch.toFixed(2),
    result.totals.perLever.routing.toFixed(2),
    result.totals.perLever.committedCapacity.toFixed(2),
    result.totals.monthlySavings.toFixed(2),
    result.totals.annualSavings.toFixed(2),
    decisionReport.executiveSummary.overallConfidence,
    decisionReport.catalogVersion,
  ].map(csvCell)

  return [header.map(csvCell).join(','), ...rows.map((r) => r.join(',')), totalsRow.join(',')].join(
    '\n',
  )
}

export function formatReportAsMarkdown(
  workload: readonly WorkloadLine[],
  result: EngineResult,
  decisionReport: DecisionReport,
): string {
  const money = (v: number) =>
    `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  const lines: string[] = [
    `# TokenLedger Cost Optimization Summary`,
    ``,
    `- **Catalog snapshot:** \`${decisionReport.catalogVersion}\` (as of \`${decisionReport.pricingSnapshot.asOfDate}\`)`,
    `- **Current monthly spend:** ${money(result.totals.currentMonthly)}`,
    `- **Optimised monthly spend:** ${money(result.totals.optimisedMonthly)}`,
    `- **Estimated savings:** ${money(result.totals.monthlySavings)}/mo (${money(result.totals.annualSavings)}/yr)`,
    `- **Split:** ${money(result.totals.optimisationSavings)} architectural + ${money(result.totals.meterlineSavings)} assumed committed capacity`,
    `- **Overall confidence:** ${decisionReport.executiveSummary.overallConfidence}`,
    ``,
    `## Plain-English verdict`,
    ``,
    decisionReport.simpleBreakdown.headlineVerdict,
    ``,
    `## Step-by-step savings receipt`,
    ``,
    `| Step | Action | Change/mo | Remaining/mo |`,
    `|---|---|---:|---:|`,
    ...decisionReport.simpleBreakdown.receipt.map(
      (step) =>
        `| ${step.step} | ${step.label} | ${step.savingAmount > 0 ? `-${money(step.savingAmount)}` : '$0.00'} | ${money(step.remainingBalance)} |`,
    ),
    ``,
    `## Research-backed reality checks`,
    ``,
    ...decisionReport.simpleBreakdown.researchChecks.map(
      (check) =>
        `- **${check.title}** (${check.verdictLabel}): ${check.simpleAnswer} _(${check.paperName})_`,
    ),
    ``,
    `## Per-workload breakdown`,
    ``,
    `| # | Workload | Current → Recommended | Current/mo | Optimised/mo | Saving/yr |`,
    `|---|---|---|---:|---:|---:|`,
  ]

  result.lines.forEach((lineResult, idx) => {
    const label = workload[idx]?.name ?? `Workload ${idx + 1}`
    lines.push(
      `| ${idx + 1} | ${label} | \`${lineResult.currentModelId}\` → \`${lineResult.recommendedModelId}\` | ${money(lineResult.currentCost)} | ${money(lineResult.finalCost)} | ${money(lineResult.annualSavings)} |`,
    )
  })

  lines.push(
    ``,
    `## Prioritized next steps`,
    ...decisionReport.actionPlan.map((step, idx) => `${idx + 1}. ${step}`),
    ``,
    `_Estimate only — validate recommended models on representative production prompts before switching live traffic._`,
  )

  return lines.join('\n')
}
