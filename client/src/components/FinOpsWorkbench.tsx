import { useMemo, useState } from 'react'
import {
  DEFAULT_ENGINE_CONFIG,
  analyzeCacheBreakEven,
  buildTokenLifecycleBreakdown,
  compareGatewayOverhead,
  detectContextCliffs,
  type EngineResult,
  type Provider,
  type WorkloadLine,
} from '@credex/shared'
import ParetoFrontierChart from './ParetoFrontierChart'
import { AlertIcon } from './Icons'

interface FinOpsWorkbenchProps {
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

const UNIT_CURRENCY = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 4,
  maximumFractionDigits: 4,
})

export default function FinOpsWorkbench({
  workload,
  result,
  restrictToProviders,
}: FinOpsWorkbenchProps) {
  const [activeLineIdx, setActiveLineIdx] = useState(0)
  const [hitRatePct, setHitRatePct] = useState(80)
  const [managedFeePct, setManagedFeePct] = useState(5.5)
  const [selfHostedInfra, setSelfHostedInfra] = useState(50)
  const [unitsPerMonth, setUnitsPerMonth] = useState('')
  const [unitLabel, setUnitLabel] = useState('active users')

  const safeIdx = Math.min(activeLineIdx, Math.max(0, workload.length - 1))
  const line = workload[safeIdx]
  const lineResult = result.lines[safeIdx]

  const engineConfig = useMemo(
    () => ({ ...DEFAULT_ENGINE_CONFIG, restrictToProviders }),
    [restrictToProviders],
  )

  const cliffAlerts = useMemo(
    () => detectContextCliffs(workload, engineConfig),
    [workload, engineConfig],
  )

  const breakEven = useMemo(() => {
    if (!line || !lineResult) return null
    return analyzeCacheBreakEven(
      { ...line, cacheHitRateOverride: hitRatePct / 100 },
      lineResult.recommendedModelId,
      engineConfig,
    )
  }, [line, lineResult, hitRatePct, engineConfig])

  const gateway = useMemo(
    () =>
      compareGatewayOverhead({
        monthlyTokenSpend: result.totals.optimisedMonthly,
        managedFeePercent: managedFeePct,
        selfHostedInfraMonthlyUsd: selfHostedInfra,
      }),
    [result.totals.optimisedMonthly, managedFeePct, selfHostedInfra],
  )

  const comparisonModels = useMemo(() => {
    if (!line || !lineResult) return []
    const ids = Array.from(
      new Set([
        lineResult.currentModelId,
        lineResult.recommendedModelId,
        ...lineResult.topOptions.map((opt) => opt.modelId),
      ]),
    ).slice(0, 5)
    return ids.map((id) => buildTokenLifecycleBreakdown(line, id, engineConfig))
  }, [line, lineResult, engineConfig])

  const parsedUnits = Number(unitsPerMonth)
  const validUnits = Number.isFinite(parsedUnits) && parsedUnits > 0 ? parsedUnits : null

  if (!line || !lineResult) return null

  return (
    <section aria-labelledby="finops-heading" className="tl-card space-y-6 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] pb-3.5">
        <div>
          <h3
            id="finops-heading"
            className="text-base font-semibold tracking-tight text-[var(--color-text-primary)]"
          >
            Advanced intelligence &amp; FinOps workbench
          </h3>
          <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
            Pareto frontier, token lifecycle matrix, cache break-even simulator, gateway overhead,
            and unit economics.
          </p>
        </div>

        {workload.length > 1 ? (
          <label className="flex items-center gap-2 text-xs font-medium text-[var(--color-text-primary)]">
            <span>Inspect line</span>
            <select
              value={safeIdx}
              onChange={(event) => setActiveLineIdx(Number(event.target.value))}
              className="tl-input min-h-[32px] w-auto py-1 text-xs"
            >
              {workload.map((item, idx) => (
                <option key={idx} value={idx}>
                  Line {idx + 1}: {item.name ?? item.taskType}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>

      {/* Long-context cliff alerts */}
      {cliffAlerts.length > 0 ? (
        <div className="space-y-2">
          {cliffAlerts.map((alert) => (
            <div
              key={`${alert.lineIndex}-${alert.modelId}`}
              role="status"
              className="flex items-start gap-2 rounded-lg border border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] px-3.5 py-2.5 text-xs text-[var(--color-warning-text)]"
            >
              <AlertIcon className="mt-0.5 size-3.5 shrink-0" />
              <span>
                <strong className="font-semibold uppercase tracking-wide">
                  Context cliff ({alert.status}):{' '}
                </strong>
                {alert.message}
              </span>
            </div>
          ))}
        </div>
      ) : null}

      {/* Pareto Frontier Scatter Plot (Artificial Analysis style) */}
      <ParetoFrontierChart
        line={line}
        recommendedModelId={lineResult.recommendedModelId}
        config={engineConfig}
      />

      {/* Side-by-side Token Lifecycle Cost Matrix */}
      <div className="space-y-2.5 border-t border-[var(--color-border)] pt-5">
        <div>
          <h4 className="text-sm font-semibold text-[var(--color-text-primary)]">
            Token lifecycle comparison matrix (up to 5 models)
          </h4>
          <p className="text-[11px] text-[var(--color-text-secondary)]">
            Disaggregated monthly dollars across uncached input, cache reads, cache writes, storage,
            output, and batch discounts.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)]">
                <th scope="col" className="px-2.5 py-2 font-semibold">
                  Model (Creator → Host)
                </th>
                <th scope="col" className="px-2.5 py-2 text-right font-semibold">
                  Uncached in
                </th>
                <th scope="col" className="px-2.5 py-2 text-right font-semibold">
                  Cache read
                </th>
                <th scope="col" className="px-2.5 py-2 text-right font-semibold">
                  Cache write
                </th>
                <th scope="col" className="px-2.5 py-2 text-right font-semibold">
                  Output
                </th>
                <th scope="col" className="px-2.5 py-2 text-right font-semibold">
                  Batch disc.
                </th>
                <th scope="col" className="px-2.5 py-2 text-right font-semibold">
                  Net / mo
                </th>
                <th scope="col" className="px-2.5 py-2 text-right font-semibold">
                  $ / 1k req
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)] tabular-nums">
              {comparisonModels.map((row) => {
                const isRec = row.modelId === lineResult.recommendedModelId
                return (
                  <tr
                    key={row.modelId}
                    className={isRec ? 'bg-[var(--color-lime-pale)]' : undefined}
                  >
                    <td className="px-2.5 py-2 font-sans">
                      <div className="flex flex-wrap items-center gap-1.5 font-semibold text-[var(--color-text-primary)]">
                        {row.displayName}
                        {isRec ? <span className="tl-badge tl-badge-lime">Top</span> : null}
                      </div>
                      <div className="text-[10px] text-[var(--color-text-secondary)]">
                        {row.creator} → {row.hostingProvider}
                        {row.longContextThreshold
                          ? ` · cliff >${Math.round(row.longContextThreshold / 1000)}K`
                          : ''}
                      </div>
                    </td>
                    <td className="px-2.5 py-2 text-right">
                      {CURRENCY.format(row.uncachedInputCost)}
                    </td>
                    <td className="px-2.5 py-2 text-right">
                      {CURRENCY.format(row.cachedReadCost)}
                    </td>
                    <td className="px-2.5 py-2 text-right">
                      {CURRENCY.format(row.cacheWriteCost + row.explicitStorageCost)}
                    </td>
                    <td className="px-2.5 py-2 text-right">{CURRENCY.format(row.outputCost)}</td>
                    <td className="px-2.5 py-2 text-right text-[var(--color-lime-ink)]">
                      {row.batchDiscountApplied > 0
                        ? `-${CURRENCY.format(row.batchDiscountApplied)}`
                        : '—'}
                    </td>
                    <td className="px-2.5 py-2 text-right font-semibold text-[var(--color-text-primary)]">
                      {CURRENCY.format(row.monthlyTotalWithBatch)}
                    </td>
                    <td className="px-2.5 py-2 text-right text-[var(--color-text-secondary)]">
                      ${row.costPerThousandRequests.toFixed(2)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Prompt Caching Break-Even & Hit-Rate Slider */}
      {breakEven ? (
        <div className="space-y-3 border-t border-[var(--color-border)] pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-sm font-semibold text-[var(--color-text-primary)]">
                Prompt caching break-even simulator ({breakEven.displayName})
              </h4>
              <p className="text-[11px] text-[var(--color-text-secondary)]">
                {breakEven.explanation}
              </p>
            </div>
            {breakEven.supported ? (
              <label className="flex items-center gap-2 text-xs font-medium text-[var(--color-text-primary)]">
                <span>Hit rate: {hitRatePct}%</span>
                <input
                  type="range"
                  min={0}
                  max={99}
                  value={hitRatePct}
                  onChange={(event) => setHitRatePct(Number(event.target.value))}
                  aria-label="Simulated cache hit rate percentage"
                  className="w-28 accent-[#192019]"
                />
              </label>
            ) : null}
          </div>

          {breakEven.supported ? (
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-3 text-xs">
                <p className="text-[var(--color-text-secondary)]">Break-even hit rate</p>
                <p className="mt-1 text-lg font-semibold tabular-nums text-[var(--color-text-primary)]">
                  {breakEven.breakEvenHitRate === null
                    ? 'Not viable'
                    : `${(breakEven.breakEvenHitRate * 100).toFixed(1)}%`}
                </p>
              </div>
              <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-3 text-xs">
                <p className="text-[var(--color-text-secondary)]">
                  Net saving at {hitRatePct}% hit rate
                </p>
                <p
                  className={`mt-1 text-lg font-semibold tabular-nums ${
                    breakEven.activeMonthlySaving >= 0
                      ? 'text-[var(--color-lime-ink)]'
                      : 'text-[var(--color-error-text)]'
                  }`}
                >
                  {breakEven.activeMonthlySaving >= 0
                    ? `${CURRENCY.format(breakEven.activeMonthlySaving)}/mo`
                    : `${CURRENCY.format(breakEven.activeMonthlySaving)}/mo (loss)`}
                </p>
              </div>
              <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-3 text-xs">
                <p className="text-[var(--color-text-secondary)]">Explicit storage fee</p>
                <p className="mt-1 text-lg font-semibold tabular-nums text-[var(--color-text-primary)]">
                  {CURRENCY.format(breakEven.explicitStorageCostPerMonth)}/mo
                </p>
                {breakEven.minMonthlyRequestsForStorage &&
                breakEven.minMonthlyRequestsForStorage > 0 ? (
                  <p className="text-[10px] text-[var(--color-text-secondary)]">
                    Min {breakEven.minMonthlyRequestsForStorage.toLocaleString('en-US')} req/mo to
                    offset storage
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Gateway Fee & Unit Economics Attribution */}
      <div className="grid gap-6 border-t border-[var(--color-border)] pt-5 lg:grid-cols-2">
        <div className="space-y-3">
          <div>
            <h4 className="text-sm font-semibold text-[var(--color-text-primary)]">
              Gateway overhead comparison
            </h4>
            <p className="text-[11px] text-[var(--color-text-secondary)]">
              Direct APIs vs. managed router fee (e.g. OpenRouter ~5.5% credit ref.) vs. self-hosted
              proxy (e.g. LiteLLM infra).
            </p>
          </div>
          <div className="flex flex-wrap gap-3 text-xs">
            <label className="flex items-center gap-1.5">
              <span className="text-[var(--color-text-secondary)]">Router fee (%)</span>
              <input
                type="number"
                min={0}
                max={30}
                step={0.5}
                value={managedFeePct}
                onChange={(event) => setManagedFeePct(Number(event.target.value) || 0)}
                className="tl-input min-h-[30px] w-16 py-0.5 text-xs tabular-nums"
              />
            </label>
            <label className="flex items-center gap-1.5">
              <span className="text-[var(--color-text-secondary)]">Proxy infra ($/mo)</span>
              <input
                type="number"
                min={0}
                step={10}
                value={selfHostedInfra}
                onChange={(event) => setSelfHostedInfra(Number(event.target.value) || 0)}
                className="tl-input min-h-[30px] w-20 py-0.5 text-xs tabular-nums"
              />
            </label>
          </div>
          <div className="space-y-1.5 text-xs">
            {gateway.options.map((opt) => (
              <div
                key={opt.id}
                className={`flex items-center justify-between rounded-md border px-3 py-2 ${
                  opt.id === gateway.recommendedArchitecture
                    ? 'border-[var(--color-lime-strong)] bg-[var(--color-lime-pale)]'
                    : 'border-[var(--color-border)] bg-white'
                }`}
              >
                <span className="font-medium text-[var(--color-text-primary)]">{opt.label}</span>
                <span className="font-semibold tabular-nums">
                  {CURRENCY.format(opt.totalMonthlyCost)}/mo
                  {opt.extraVsDirectMonthly > 0 ? (
                    <span className="ml-1 font-normal text-[var(--color-text-secondary)]">
                      (+{CURRENCY.format(opt.extraVsDirectMonthly)})
                    </span>
                  ) : null}
                </span>
              </div>
            ))}
          </div>
          {gateway.breakEvenMonthlySpendForSelfHosting !== null ? (
            <p className="text-[11px] text-[var(--color-text-secondary)]">
              Self-hosted proxy infra beats the {managedFeePct.toFixed(1)}% router fee above{' '}
              <strong className="text-[var(--color-text-primary)]">
                {CURRENCY.format(gateway.breakEvenMonthlySpendForSelfHosting)}/mo
              </strong>{' '}
              in token spend (excludes ops time).
            </p>
          ) : null}
        </div>

        <div className="space-y-3">
          <div>
            <h4 className="text-sm font-semibold text-[var(--color-text-primary)]">
              Unit economics attribution
            </h4>
            <p className="text-[11px] text-[var(--color-text-secondary)]">
              Translate aggregate API spend into cost per active user, ticket, or workflow.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <label className="space-y-1">
              <span className="block text-[var(--color-text-secondary)]">Units / month</span>
              <input
                type="number"
                min={1}
                placeholder="e.g. 10000"
                value={unitsPerMonth}
                onChange={(event) => setUnitsPerMonth(event.target.value)}
                className="tl-input min-h-[34px] py-1 text-xs tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[var(--color-text-secondary)]">Unit label</span>
              <input
                type="text"
                value={unitLabel}
                onChange={(event) => setUnitLabel(event.target.value)}
                placeholder="active users"
                className="tl-input min-h-[34px] py-1 text-xs"
              />
            </label>
          </div>

          {validUnits ? (
            <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
              <div className="rounded-md border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-2.5">
                <p className="text-[10px] text-[var(--color-text-secondary)]">Current / unit</p>
                <p className="mt-0.5 font-semibold text-[var(--color-text-primary)]">
                  {UNIT_CURRENCY.format(result.totals.currentMonthly / validUnits)}
                </p>
              </div>
              <div className="rounded-md border border-[var(--color-lime-strong)] bg-[var(--color-lime-pale)] p-2.5">
                <p className="text-[10px] text-[var(--color-text-secondary)]">Optimised / unit</p>
                <p className="mt-0.5 font-semibold text-[var(--color-text-primary)]">
                  {UNIT_CURRENCY.format(result.totals.optimisedMonthly / validUnits)}
                </p>
              </div>
              <div className="rounded-md border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-2.5">
                <p className="text-[10px] text-[var(--color-text-secondary)]">Saved / 1k / yr</p>
                <p className="mt-0.5 font-semibold text-[var(--color-lime-ink)]">
                  {CURRENCY.format((result.totals.annualSavings / validUnits) * 1000)}
                </p>
              </div>
            </div>
          ) : (
            <p className="rounded-md border border-dashed border-[var(--color-border-strong)] p-3 text-[11px] text-[var(--color-text-secondary)]">
              Enter monthly {unitLabel || 'units'} to calculate cost-per-unit attribution.
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
