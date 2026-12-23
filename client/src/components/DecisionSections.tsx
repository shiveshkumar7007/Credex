import { useMemo, useState } from 'react'
import {
  DEFAULT_ENGINE_CONFIG,
  buildCostForecast,
  buildDecisionReport,
  type EngineResult,
  type Provider,
  type WorkloadLine,
} from '@credex/shared'

interface DecisionSectionsProps {
  workload: WorkloadLine[]
  result: EngineResult
  restrictToProviders: Provider[]
}

const CURRENCY = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const CURRENCY_SHORT = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

export default function DecisionSections({
  workload,
  result,
  restrictToProviders,
}: DecisionSectionsProps) {
  const [growthRatePct, setGrowthRatePct] = useState<string>(() => {
    const avg =
      workload.reduce((sum, line) => sum + (line.monthlyGrowthRate ?? 0.08), 0) /
      Math.max(1, workload.length)
    return String(Math.round(avg * 100))
  })
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>('cheapest-viable')

  const parsedGrowth = useMemo(() => {
    const n = Number(growthRatePct)
    return Number.isFinite(n) ? Math.max(-50, Math.min(200, n)) / 100 : 0.08
  }, [growthRatePct])

  const decisionReport = useMemo(
    () =>
      buildDecisionReport(workload, result, {
        config: { ...DEFAULT_ENGINE_CONFIG, restrictToProviders },
        monthlyGrowthRate: parsedGrowth,
      }),
    [workload, result, restrictToProviders, parsedGrowth],
  )

  const forecast = useMemo(
    () =>
      buildCostForecast({
        currentMonthly: result.totals.currentMonthly,
        optimisedMonthly: result.totals.optimisedMonthly,
        monthlyGrowthRate: parsedGrowth,
      }),
    [result.totals.currentMonthly, result.totals.optimisedMonthly, parsedGrowth],
  )

  const selectedScenario =
    decisionReport.scenarios.find((s) => s.id === selectedScenarioId) ?? decisionReport.scenarios[1]

  const maxForecastCost = Math.max(
    1,
    ...forecast.horizons.flatMap((point) => [
      point.baselineMonthly,
      point.conservativeOptimisedMonthly,
    ]),
  )

  const chartW = 640
  const chartH = 220
  const padL = 64
  const padR = 24
  const padT = 18
  const padB = 34
  const plotW = chartW - padL - padR
  const plotH = chartH - padT - padB

  const xForIndex = (index: number) =>
    padL + (index / Math.max(1, forecast.horizons.length - 1)) * plotW
  const yForValue = (val: number) => padT + plotH - (val / maxForecastCost) * plotH

  const polyline = (vals: number[]) =>
    vals.map((val, idx) => `${xForIndex(idx).toFixed(1)},${yForValue(val).toFixed(1)}`).join(' ')

  return (
    <div className="space-y-6">
      {/* Strategy Scenario Simulator */}
      <section aria-labelledby="scenarios-heading" className="tl-card space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--color-border)] pb-3">
          <div>
            <h3
              id="scenarios-heading"
              className="text-base font-semibold tracking-tight text-[var(--color-text-primary)]"
            >
              Strategy scenarios
            </h3>
            <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
              Compare independent optimization strategies side-by-side. Quality-first may cost more
              than a mid-tier baseline.
            </p>
          </div>
          <span className="tl-badge">Deterministic simulation</span>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {decisionReport.scenarios.map((scenario) => {
            const active = scenario.id === selectedScenario?.id
            const isIncrease = scenario.monthlySavingsVsCurrent < 0
            return (
              <button
                key={scenario.id}
                type="button"
                onClick={() => setSelectedScenarioId(scenario.id)}
                className={`rounded-lg border p-3.5 text-left transition-colors ${
                  active
                    ? 'border-[var(--color-lime-strong)] bg-[var(--color-lime-pale)]'
                    : 'border-[var(--color-border)] bg-white hover:bg-[var(--color-bg-secondary)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--color-text-primary)]">
                    {scenario.label}
                  </span>
                  <span
                    className={`tl-badge tabular-nums ${
                      isIncrease
                        ? 'tl-badge-warning'
                        : scenario.monthlySavingsVsCurrent > 0
                          ? 'tl-badge-lime'
                          : ''
                    }`}
                  >
                    {isIncrease
                      ? `+${CURRENCY_SHORT.format(Math.abs(scenario.monthlySavingsVsCurrent))}/mo`
                      : `-${scenario.savingsPercentVsCurrent}%`}
                  </span>
                </div>
                <p className="mt-1.5 text-lg font-semibold tabular-nums text-[var(--color-text-primary)]">
                  {CURRENCY.format(scenario.monthlyCost)}
                  <span className="text-[11px] font-normal text-[var(--color-text-secondary)]">
                    /mo
                  </span>
                </p>
                <p className="mt-1 text-[11px] leading-snug text-[var(--color-text-secondary)]">
                  {scenario.tradeOffSummary}
                </p>
              </button>
            )
          })}
        </div>

        {selectedScenario ? (
          <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-3.5 text-xs">
            <p className="font-semibold text-[var(--color-text-primary)]">
              {selectedScenario.label} — per-workload selections
            </p>
            <ul className="mt-2 space-y-1 text-[var(--color-text-secondary)]">
              {selectedScenario.lines.map((item, idx) => (
                <li key={`${selectedScenario.id}-${idx}`}>
                  <strong className="text-[var(--color-text-primary)]">Line {idx + 1}:</strong>{' '}
                  {item.rationale} ({CURRENCY.format(item.monthlyCost)}/mo)
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      {/* Deterministic Cost Forecast */}
      <section aria-labelledby="forecast-heading" className="tl-card space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] pb-3">
          <div>
            <h3
              id="forecast-heading"
              className="text-base font-semibold tracking-tight text-[var(--color-text-primary)]"
            >
              Cost forecast (3 / 6 / 12 months)
            </h3>
            <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
              Scenario projection only — not a statistical ML prediction.
            </p>
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-[var(--color-text-primary)]">
            <span>Monthly growth (%)</span>
            <input
              type="number"
              min={-50}
              max={200}
              step={1}
              value={growthRatePct}
              onChange={(event) => setGrowthRatePct(event.target.value)}
              className="tl-input min-h-[32px] w-20 py-1 text-xs tabular-nums"
            />
          </label>
        </div>

        <div className="overflow-x-auto">
          <svg
            role="img"
            aria-label="12-month cost projection comparing baseline spend to expected, conservative, and optimistic optimised bands"
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="h-auto w-full min-w-[460px]"
          >
            {[0, 0.5, 1].map((frac) => {
              const y = padT + plotH - frac * plotH
              return (
                <g key={frac}>
                  <line x1={padL} y1={y} x2={chartW - padR} y2={y} stroke="var(--color-border)" />
                  <text
                    x={padL - 8}
                    y={y + 4}
                    textAnchor="end"
                    fill="var(--color-text-muted)"
                    fontSize="10"
                    fontFamily="Inter, sans-serif"
                  >
                    {CURRENCY_SHORT.format(maxForecastCost * frac)}
                  </text>
                </g>
              )
            })}

            <polyline
              fill="none"
              stroke="var(--color-text-primary)"
              strokeWidth="2"
              points={polyline(forecast.horizons.map((h) => h.baselineMonthly))}
            />
            <polyline
              fill="none"
              stroke="#A8D94D"
              strokeWidth="2.5"
              points={polyline(forecast.horizons.map((h) => h.expectedOptimisedMonthly))}
            />
            <polyline
              fill="none"
              stroke="#687166"
              strokeDasharray="4 4"
              strokeWidth="1.5"
              points={polyline(forecast.horizons.map((h) => h.conservativeOptimisedMonthly))}
            />

            {forecast.horizons.map((point, idx) => (
              <g key={point.month}>
                <circle
                  cx={xForIndex(idx)}
                  cy={yForValue(point.baselineMonthly)}
                  r="3.5"
                  fill="var(--color-text-primary)"
                />
                <circle
                  cx={xForIndex(idx)}
                  cy={yForValue(point.expectedOptimisedMonthly)}
                  r="3.5"
                  fill="#85B832"
                />
                <text
                  x={xForIndex(idx)}
                  y={chartH - 10}
                  textAnchor="middle"
                  fill="var(--color-text-secondary)"
                  fontSize="10"
                  fontFamily="Inter, sans-serif"
                >
                  {point.label}
                </text>
              </g>
            ))}
          </svg>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--color-border)] text-[var(--color-text-secondary)]">
                <th scope="col" className="pb-2 font-semibold">
                  Horizon
                </th>
                <th scope="col" className="pb-2 text-right font-semibold">
                  Baseline
                </th>
                <th scope="col" className="pb-2 text-right font-semibold">
                  Expected opt.
                </th>
                <th scope="col" className="pb-2 text-right font-semibold">
                  Conservative (+20%)
                </th>
                <th scope="col" className="pb-2 text-right font-semibold">
                  Optimistic (-10%)
                </th>
                <th scope="col" className="pb-2 text-right font-semibold">
                  Cumul. saving
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)] tabular-nums">
              {forecast.horizons.map((point) => (
                <tr key={point.month}>
                  <td className="py-2 font-medium text-[var(--color-text-primary)]">
                    {point.label}
                  </td>
                  <td className="py-2 text-right">{CURRENCY.format(point.baselineMonthly)}</td>
                  <td className="py-2 text-right font-semibold text-[var(--color-text-primary)]">
                    {CURRENCY.format(point.expectedOptimisedMonthly)}
                  </td>
                  <td className="py-2 text-right text-[var(--color-text-secondary)]">
                    {CURRENCY.format(point.conservativeOptimisedMonthly)}
                  </td>
                  <td className="py-2 text-right text-[var(--color-text-secondary)]">
                    {CURRENCY.format(point.optimisticOptimisedMonthly)}
                  </td>
                  <td className="py-2 text-right font-semibold text-[var(--color-lime-ink)]">
                    {CURRENCY.format(point.cumulativeSavingsExpected)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 12-Section Decision-Grade Engineering Report */}
      <details open className="tl-card overflow-hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 border-b border-[var(--color-border)] bg-[var(--color-bg-secondary)] px-5 py-3.5 text-sm font-semibold text-[var(--color-text-primary)]">
          <span>Decision-grade engineering report · Snapshot {decisionReport.catalogVersion}</span>
          <span className="tl-badge tl-badge-lime uppercase">
            Confidence: {decisionReport.executiveSummary.overallConfidence}
          </span>
        </summary>
        <div className="space-y-6 p-5 text-xs leading-relaxed text-[var(--color-text-secondary)]">
          <div>
            <h4 className="font-semibold uppercase tracking-wider text-[var(--color-text-primary)]">
              Current-state mix &amp; cost drivers
            </h4>
            <p className="mt-1">
              {decisionReport.currentStateAnalysis.totalMonthlyRequests.toLocaleString('en-US')}{' '}
              requests/mo ·{' '}
              {(decisionReport.currentStateAnalysis.totalMonthlyInputTokens / 1_000_000).toFixed(2)}
              M input /{' '}
              {(decisionReport.currentStateAnalysis.totalMonthlyOutputTokens / 1_000_000).toFixed(
                2,
              )}
              M output tokens/mo. Highest-cost line:{' '}
              <strong className="text-[var(--color-text-primary)]">
                {decisionReport.currentStateAnalysis.highestCostWorkload.label}
              </strong>{' '}
              (
              {CURRENCY.format(decisionReport.currentStateAnalysis.highestCostWorkload.monthlyCost)}
              /mo).
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {decisionReport.currentStateAnalysis.providerMix.map((item) => (
                <span key={item.provider} className="tl-badge tabular-nums">
                  {item.provider}: {CURRENCY.format(item.monthlyCost)} ({item.sharePercent}%)
                </span>
              ))}
            </div>
          </div>

          <div>
            <h4 className="font-semibold uppercase tracking-wider text-[var(--color-text-primary)]">
              Implementation roadmap
            </h4>
            <div className="mt-2 grid gap-2.5 sm:grid-cols-3">
              {(['quick-win', 'medium-effort', 'architectural'] as const).map((bucket) => {
                const items = decisionReport.roadmap.filter((item) => item.bucket === bucket)
                const title =
                  bucket === 'quick-win'
                    ? 'Quick wins'
                    : bucket === 'medium-effort'
                      ? 'Medium effort'
                      : 'Architectural changes'
                return (
                  <div
                    key={bucket}
                    className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-3"
                  >
                    <p className="font-semibold text-[var(--color-text-primary)]">{title}</p>
                    {items.length === 0 ? (
                      <p className="mt-1 text-[11px]">None triggered for this workload.</p>
                    ) : (
                      <ul className="mt-1.5 space-y-2 text-[11px]">
                        {items.map((item) => (
                          <li key={item.order}>
                            <strong className="text-[var(--color-text-primary)]">
                              {item.order}. {item.title}
                            </strong>{' '}
                            <span className="tabular-nums">
                              (~{CURRENCY.format(item.expectedMonthlyImpact)}/mo · {item.confidence}{' '}
                              confidence)
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          <div>
            <h4 className="font-semibold uppercase tracking-wider text-[var(--color-text-primary)]">
              Prioritized next steps
            </h4>
            <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-[var(--color-text-primary)]">
              {decisionReport.actionPlan.map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ol>
          </div>

          <div>
            <h4 className="font-semibold uppercase tracking-wider text-[var(--color-text-primary)]">
              Confidence &amp; limitations
            </h4>
            <ul className="mt-1.5 list-disc space-y-1 pl-4">
              <li>
                <strong className="text-[var(--color-text-primary)]">Directly calculated:</strong>{' '}
                {decisionReport.confidenceAndLimitations.directlyCalculated.join(' ')}
              </li>
              <li>
                <strong className="text-[var(--color-text-primary)]">Pricing evidence:</strong>{' '}
                {decisionReport.confidenceAndLimitations.officialSearchSummary.join(' ')}
              </li>
              <li>
                <strong className="text-[var(--color-text-primary)]">Qualitative judgment:</strong>{' '}
                {decisionReport.confidenceAndLimitations.qualitativeEstimates.join(' ')}
              </li>
              <li>
                <strong className="text-[var(--color-text-primary)]">Excluded / unverified:</strong>{' '}
                {decisionReport.confidenceAndLimitations.unverifiedOrExcluded.join(' ')}
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold uppercase tracking-wider text-[var(--color-text-primary)]">
              Pricing evidence (active snapshot: {decisionReport.pricingSnapshot.asOfDate})
            </h4>
            <div className="mt-2 max-h-56 overflow-y-auto overflow-x-auto rounded-lg border border-[var(--color-border)]">
              <table className="w-full min-w-[620px] border-collapse text-left text-[11px]">
                <thead className="sticky top-0 bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)]">
                  <tr>
                    <th scope="col" className="px-2.5 py-1.5 font-semibold">
                      Model
                    </th>
                    <th scope="col" className="px-2.5 py-1.5 font-semibold">
                      Field
                    </th>
                    <th scope="col" className="px-2.5 py-1.5 text-right font-semibold">
                      Value
                    </th>
                    <th scope="col" className="px-2.5 py-1.5 font-semibold">
                      Checked
                    </th>
                    <th scope="col" className="px-2.5 py-1.5 font-semibold">
                      Source
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {decisionReport.pricingEvidence.slice(0, 30).map((record, idx) => (
                    <tr key={`${record.modelId}-${record.field}-${idx}`}>
                      <td className="px-2.5 py-1.5 font-medium text-[var(--color-text-primary)]">
                        {record.displayName}
                      </td>
                      <td className="px-2.5 py-1.5">{record.field}</td>
                      <td className="px-2.5 py-1.5 text-right tabular-nums">
                        {record.value === null ? 'n/a' : record.value}
                      </td>
                      <td className="px-2.5 py-1.5 tabular-nums">{record.checkedOn}</td>
                      <td className="px-2.5 py-1.5">
                        {record.sourceUrls[0] ? (
                          <a
                            href={record.sourceUrls[0]}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline decoration-[var(--color-lime-strong)] underline-offset-2"
                          >
                            Official doc
                          </a>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </details>
    </div>
  )
}
