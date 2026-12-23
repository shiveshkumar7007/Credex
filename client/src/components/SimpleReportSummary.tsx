import { useMemo } from 'react'
import {
  DEFAULT_ENGINE_CONFIG,
  buildDecisionReport,
  type EngineResult,
  type Provider,
  type ResearchCheckItem,
  type WorkloadLine,
} from '@credex/shared'
import { AlertIcon, CheckIcon } from './Icons'

interface SimpleReportSummaryProps {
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

function statusBadgeClasses(status: ResearchCheckItem['status']): string {
  if (status === 'worth-doing') return 'tl-badge tl-badge-success'
  if (status === 'watch-out') return 'tl-badge tl-badge-warning'
  return 'tl-badge'
}

export default function SimpleReportSummary({
  workload,
  result,
  restrictToProviders,
}: SimpleReportSummaryProps) {
  const decision = useMemo(
    () =>
      buildDecisionReport(workload, result, {
        config: { ...DEFAULT_ENGINE_CONFIG, restrictToProviders },
      }),
    [workload, result, restrictToProviders],
  )

  const { simpleBreakdown } = decision

  return (
    <div className="space-y-5">
      {/* 1-sentence plain-English verdict */}
      <div className="rounded-xl border border-[var(--color-lime-strong)] bg-[var(--color-lime-pale)] p-5">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-lime-ink)]">
          Plain-English bottom line
        </p>
        <p className="mt-1.5 text-[15px] font-semibold leading-snug text-[var(--color-text-primary)]">
          {simpleBreakdown.headlineVerdict}
        </p>
        <p className="mt-1.5 text-xs text-[var(--color-text-secondary)]">
          {simpleBreakdown.inputCostShareNote}
        </p>
      </div>

      {/* Step-by-step savings receipt */}
      <section aria-labelledby="receipt-heading" className="tl-card overflow-hidden">
        <div className="border-b border-[var(--color-border)] bg-[var(--color-bg-secondary)] px-5 py-3">
          <h3
            id="receipt-heading"
            className="text-sm font-semibold text-[var(--color-text-primary)]"
          >
            Your bill, step by step
          </h3>
          <p className="text-[11px] text-[var(--color-text-secondary)]">
            Every step subtracts from what is left — so zero savings are ever counted twice.
          </p>
        </div>

        <ol className="divide-y divide-[var(--color-border)] text-xs">
          <li className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
            <div>
              <p className="font-semibold text-[var(--color-text-primary)]">
                Starting monthly bill (today)
              </p>
              <p className="text-[11px] text-[var(--color-text-secondary)]">
                List prices across your {workload.length}{' '}
                {workload.length === 1 ? 'workload line' : 'workload lines'}.
              </p>
            </div>
            <span className="text-sm font-semibold tabular-nums text-[var(--color-text-primary)]">
              {CURRENCY.format(result.totals.currentMonthly)}/mo
            </span>
          </li>

          {simpleBreakdown.receipt.map((item) => {
            const hasSaving = item.savingAmount > 0
            return (
              <li
                key={item.step}
                className={`flex flex-wrap items-center justify-between gap-3 px-5 py-3 ${
                  item.isAssumedDiscount ? 'bg-[var(--color-bg-secondary)]' : ''
                }`}
              >
                <div className="min-w-[220px] flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded bg-[var(--color-bg-tertiary)] px-1 text-[10px] font-semibold tabular-nums text-[var(--color-text-primary)]">
                      {item.step}
                    </span>
                    <span className="font-semibold text-[var(--color-text-primary)]">
                      {item.label}
                    </span>
                    <span className="tl-badge text-[10px]">{item.effortTag}</span>
                  </div>
                  <p className="pl-7 text-[11px] text-[var(--color-text-secondary)]">
                    {item.plainExplanation}
                  </p>
                </div>

                <div className="text-right tabular-nums">
                  <p
                    className={`font-semibold ${
                      hasSaving
                        ? 'text-[var(--color-lime-ink)]'
                        : 'text-[var(--color-text-secondary)]'
                    }`}
                  >
                    {hasSaving ? `-${CURRENCY.format(item.savingAmount)}` : '$0.00'}
                  </p>
                  <p className="text-[10px] text-[var(--color-text-secondary)]">
                    leaves {CURRENCY.format(item.remainingBalance)}/mo
                  </p>
                </div>
              </li>
            )
          })}

          <li className="flex flex-wrap items-center justify-between gap-2 bg-[var(--color-lime-pale)] px-5 py-3.5">
            <span className="text-sm font-semibold text-[var(--color-text-primary)]">
              Estimated new monthly bill
            </span>
            <span className="text-base font-semibold tabular-nums text-[var(--color-text-primary)]">
              {CURRENCY.format(result.totals.optimisedMonthly)}/mo
            </span>
          </li>
        </ol>
      </section>

      {/* Research-backed plain-English reality checks */}
      <section aria-labelledby="research-checks-heading" className="tl-card space-y-3.5 p-5">
        <div>
          <h3
            id="research-checks-heading"
            className="text-sm font-semibold text-[var(--color-text-primary)]"
          >
            Quick answers backed by AI cost research
          </h3>
          <p className="text-[11px] text-[var(--color-text-secondary)]">
            Plain-English checks calculated directly from your numbers and peer-reviewed formulas.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {simpleBreakdown.researchChecks.map((check) => (
            <article
              key={check.id}
              className="flex flex-col justify-between gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-3.5 text-xs"
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="font-semibold text-[var(--color-text-primary)]">{check.title}</h4>
                  <span className={`${statusBadgeClasses(check.status)} shrink-0`}>
                    {check.status === 'worth-doing' ? (
                      <CheckIcon className="size-3" />
                    ) : check.status === 'watch-out' ? (
                      <AlertIcon className="size-3" />
                    ) : null}
                    {check.verdictLabel}
                  </span>
                </div>
                <p className="leading-relaxed text-[var(--color-text-secondary)]">
                  {check.simpleAnswer}
                </p>
              </div>
              <a
                href={check.paperUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-fit text-[10px] font-medium text-[var(--color-text-secondary)] underline decoration-[var(--color-lime-strong)] underline-offset-2 hover:text-[var(--color-text-primary)]"
              >
                Basis: {check.paperName}
              </a>
            </article>
          ))}
        </div>
      </section>

      {/* Simple 3-bullet action list */}
      <section aria-labelledby="simple-next-heading" className="tl-panel p-4 sm:p-5">
        <h3
          id="simple-next-heading"
          className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-primary)]"
        >
          What to do first (in plain English)
        </h3>
        <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs leading-relaxed text-[var(--color-text-primary)]">
          {simpleBreakdown.simpleNextSteps.map((step, idx) => (
            <li key={idx}>{step}</li>
          ))}
        </ol>
      </section>
    </div>
  )
}
