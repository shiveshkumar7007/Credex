import { Suspense, lazy, useState, type FormEvent } from 'react'
import { DEFAULT_ENGINE_CONFIG, modelPricing } from '@credex/shared'
import type { EngineResult, EngineWarningCode } from '@credex/shared'

const LeverChart = lazy(() => import('./LeverChart'))

interface ResultsViewProps {
  result: EngineResult
  onlyCurrentProvider?: boolean
}

const CURRENCY = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

function getModelDisplayName(modelId: string): string {
  return modelPricing.find((item) => item.modelId === modelId)?.displayName ?? modelId
}

function getWarningTone(code: EngineWarningCode): string {
  if (code === 'large-savings' || code === 'current-model-deprecated') {
    return 'border-amber-400/60 bg-amber-950/60 text-amber-100'
  }
  return 'border-slate-700 bg-slate-900 text-slate-200'
}

export default function ResultsView({ result, onlyCurrentProvider = false }: ResultsViewProps) {
  const [priceAlertEmail, setPriceAlertEmail] = useState('')
  const [priceAlertSaved, setPriceAlertSaved] = useState(false)

  const latestCheckedDate = modelPricing.reduce(
    (latest, model) =>
      model.standard.source.checkedOn > latest ? model.standard.source.checkedOn : latest,
    '2026-12-17',
  )

  function handleAlertSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    if (!priceAlertEmail.trim()) return
    setPriceAlertSaved(true)
  }

  return (
    <section
      aria-labelledby="results-heading"
      aria-live="polite"
      aria-atomic="false"
      className="space-y-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="results-heading" className="text-2xl font-semibold text-slate-100">
          Estimated savings report
        </h2>
        <span className="text-xs text-slate-400">
          {onlyCurrentProvider ? 'Restricted to current provider(s)' : 'Evaluating all 6 providers'}
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Current monthly spend
          </p>
          <p className="mt-2 text-3xl font-semibold tabular-nums text-slate-100">
            {CURRENCY.format(result.totals.currentMonthly)}
          </p>
        </div>

        <div className="rounded-2xl border border-cyan-500/40 bg-slate-900/80 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-cyan-300">
            Optimised monthly spend
          </p>
          <p className="mt-2 text-3xl font-semibold tabular-nums text-cyan-300">
            {CURRENCY.format(result.totals.optimisedMonthly)}
          </p>
          <p className="mt-1 text-xs text-slate-300">
            Saves {CURRENCY.format(result.totals.monthlySavings)}/month (
            {CURRENCY.format(result.totals.optimisationSavings)} optimisation +{' '}
            {CURRENCY.format(result.totals.meterlineSavings)} Meterline)
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-500/40 bg-slate-900/80 p-5">
          <p className="text-xs font-medium uppercase tracking-wider text-emerald-300">
            Annual savings
          </p>
          <p className="mt-2 text-3xl font-semibold tabular-nums text-emerald-300">
            {CURRENCY.format(result.totals.annualSavings)}
          </p>
        </div>
      </div>

      {result.highSavings ? (
        <section
          aria-label="Meterline committed capacity"
          className="rounded-2xl border border-amber-400/50 bg-amber-950/40 p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-2xl space-y-1">
              <h3 className="text-base font-semibold text-amber-100">
                High savings detected — explore Meterline committed capacity
              </h3>
              <p className="text-sm text-amber-200/90">
                Estimated savings exceed $1,000/month. Lock in the final 20% committed-use tier or
                verify multi-provider routing before changing production traffic.
              </p>
            </div>
            <a
              href="#book-capacity-review"
              onClick={(event) => event.preventDefault()}
              className="rounded-xl bg-amber-300 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200"
            >
              Book a capacity review call
            </a>
          </div>
          <p className="mt-2 text-xs text-amber-200/80">
            Placeholder scheduling link — live booking integration connects in the next milestone.
          </p>
        </section>
      ) : null}

      {result.alreadyEfficient ? (
        <div
          role="status"
          className="rounded-2xl border border-emerald-500/40 bg-emerald-950/40 p-5 text-sm text-emerald-100"
        >
          <p className="font-semibold">Your model stack is already efficient.</p>
          <p className="mt-1 text-emerald-200/90">
            Optimisation levers save less than 5% before committed capacity (
            {CURRENCY.format(result.totals.optimisationSavings)}/month). No artificial switch is
            recommended; the remaining {CURRENCY.format(result.totals.meterlineSavings)}/month
            reflects the assumed 20% Meterline committed discount only.
          </p>
        </div>
      ) : null}

      {result.lowSavings ? (
        <div className="rounded-2xl border border-slate-700 bg-slate-900/90 p-5">
          <h3 className="text-base font-semibold text-slate-100">Savings under $50/month</h3>
          <p className="mt-1 text-sm text-slate-300">
            At your current monthly volume, switching or restructuring models saves less than $50
            per month. Want a note if provider prices drop for these models?
          </p>
          <form onSubmit={handleAlertSubmit} className="mt-3 flex flex-wrap items-end gap-3">
            <div className="min-w-[240px] flex-1">
              <label
                htmlFor="price-drop-email"
                className="block text-xs font-medium text-slate-200"
              >
                Tell me when prices drop for my stack
              </label>
              <input
                id="price-drop-email"
                type="email"
                value={priceAlertEmail}
                onChange={(event) => {
                  setPriceAlertEmail(event.target.value)
                  setPriceAlertSaved(false)
                }}
                placeholder="you@company.com"
                className="mt-1 block w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg border border-cyan-400/50 bg-cyan-950/60 px-4 py-2 text-sm font-medium text-cyan-200 hover:bg-cyan-900/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
            >
              Notify me
            </button>
          </form>
          {priceAlertSaved ? (
            <p className="mt-2 text-xs text-cyan-300">
              Saved locally for preview (UI preview only — backend alert delivery is not connected
              yet).
            </p>
          ) : null}
        </div>
      ) : null}

      <Suspense
        fallback={
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 text-sm text-slate-300">
            Loading savings breakdown chart...
          </div>
        }
      >
        <LeverChart
          perLever={result.totals.perLever}
          totalMonthlySavings={result.totals.monthlySavings}
        />
      </Suspense>

      <div className="space-y-4">
        <h3 className="text-lg font-semibold text-slate-100">Per-line breakdown</h3>
        {result.lines.map((line, index) => (
          <article
            key={`${line.currentModelId}-${index}`}
            className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/75 p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Line {index + 1}
                </p>
                <p className="mt-1 text-base font-semibold text-slate-100">
                  {getModelDisplayName(line.currentModelId)} →{' '}
                  <span className="text-cyan-300">
                    {getModelDisplayName(line.recommendedModelId)}
                  </span>
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm text-slate-300">
                  Current:{' '}
                  <strong className="tabular-nums text-slate-100">
                    {CURRENCY.format(line.currentCost)}
                  </strong>{' '}
                  → Optimised:{' '}
                  <strong className="tabular-nums text-cyan-300">
                    {CURRENCY.format(line.finalCost)}
                  </strong>
                </p>
                <p className="text-xs text-emerald-300">
                  Saves {CURRENCY.format(line.optimisationSavings + line.meterlineSavings)}/mo (
                  {CURRENCY.format(line.annualSavings)}/yr)
                </p>
              </div>
            </div>

            <p className="text-sm text-slate-200">{line.reason}</p>

            {line.warnings.length > 0 ? (
              <ul className="space-y-2" aria-label={`Warnings for line ${index + 1}`}>
                {line.warnings.map((warning) => (
                  <li
                    key={warning.code}
                    className={`rounded-xl border px-3.5 py-2.5 text-xs ${getWarningTone(warning.code)}`}
                  >
                    <strong className="font-semibold uppercase tracking-wide">
                      {warning.code}:{' '}
                    </strong>
                    {warning.message}
                  </li>
                ))}
              </ul>
            ) : null}

            {line.topOptions.length > 0 ? (
              <div>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Top 3 options for this workload
                </h4>
                <div className="grid gap-3 sm:grid-cols-3">
                  {line.topOptions.map((option) => (
                    <div
                      key={option.modelId}
                      className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-100">{option.displayName}</span>
                        <span className="rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] uppercase text-slate-300">
                          {option.tier}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm font-semibold tabular-nums text-cyan-300">
                        {CURRENCY.format(option.estimatedFinalCost)}/mo
                      </p>
                      <p className="mt-1 text-slate-400">{option.tradeOff}</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </article>
        ))}
      </div>

      <section
        aria-labelledby="assumptions-heading"
        className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 text-xs text-slate-300"
      >
        <h3 id="assumptions-heading" className="text-sm font-semibold text-slate-100">
          Model assumptions &amp; pricing provenance
        </h3>
        <ul className="mt-2.5 grid gap-2 sm:grid-cols-2">
          <li>
            <strong>Lever order:</strong> Model downgrade → Prompt caching → Batch pricing →
            Small-tier routing → {Math.round(DEFAULT_ENGINE_CONFIG.committedCapacityDiscount * 100)}
            % Meterline committed discount applied last.
          </li>
          <li>
            <strong>Prompt caching:</strong> {Math.round(DEFAULT_ENGINE_CONFIG.cacheHitRate * 100)}%
            cache hit rate on repeated prefixes (misses pay provider write price where charged).
          </li>
          <li>
            <strong>Easy-request routing shares:</strong> Chat{' '}
            {Math.round(DEFAULT_ENGINE_CONFIG.easyRequestShareByTask.chat * 100)}%, Classification{' '}
            {Math.round(
              DEFAULT_ENGINE_CONFIG.easyRequestShareByTask['classification-extraction'] * 100,
            )}
            %, Summarisation{' '}
            {Math.round(DEFAULT_ENGINE_CONFIG.easyRequestShareByTask.summarisation * 100)}%, RAG
            Q&amp;A {Math.round(DEFAULT_ENGINE_CONFIG.easyRequestShareByTask['rag-qa'] * 100)}%,
            Code &amp; Agentic 0%.
          </li>
          <li>
            <strong>DeepSeek peak/off-peak &amp; catalog check:</strong> Peak hours blended at{' '}
            <code>35/168</code> (~20.8%) UTC weekday hours. Prices checked via search summaries on{' '}
            <strong>{latestCheckedDate}</strong>; human spot-check pending.
          </li>
        </ul>
      </section>
    </section>
  )
}
