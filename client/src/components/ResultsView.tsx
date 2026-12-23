import { Suspense, lazy, useState, type FormEvent } from 'react'
import {
  DEFAULT_ENGINE_CONFIG,
  buildDecisionReport,
  formatReportAsCsv,
  formatReportAsMarkdown,
  modelPricing,
} from '@credex/shared'
import type {
  EngineResult,
  EngineWarningCode,
  Provider,
  SpendBand,
  WorkloadLine,
} from '@credex/shared'
import { saveShareableReport, submitReportLead } from '../lib/api'
import {
  AlertIcon,
  ArrowRightIcon,
  CheckIcon,
  CopyIcon,
  ExternalLinkIcon,
  MailIcon,
  ShareIcon,
} from './Icons'
const LeverChart = lazy(() => import('./LeverChart'))
const SimpleReportSummary = lazy(() => import('./SimpleReportSummary'))
const DecisionSections = lazy(() => import('./DecisionSections'))
const FinOpsWorkbench = lazy(() => import('./FinOpsWorkbench'))
const ResearchLab = lazy(() => import('./ResearchLab'))

interface ResultsViewProps {
  result: EngineResult
  onlyCurrentProvider?: boolean | undefined
  workload?: WorkloadLine[] | undefined
  restrictToProviders?: Provider[] | undefined
  sharedReportId?: string | null | undefined
  bookingUrl?: string | null | undefined
  onRunYourOwn?: (() => void) | undefined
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

function getWarningClasses(code: EngineWarningCode): string {
  if (code === 'large-savings' || code === 'current-model-deprecated') {
    return 'border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] text-[var(--color-warning-text)]'
  }
  return 'border-[var(--color-border-strong)] bg-[var(--color-bg-secondary)] text-[var(--color-text-primary)]'
}

export default function ResultsView({
  result,
  onlyCurrentProvider = false,
  workload,
  restrictToProviders = [],
  sharedReportId = null,
  bookingUrl = null,
  onRunYourOwn,
}: ResultsViewProps) {
  const [priceAlertEmail, setPriceAlertEmail] = useState('')
  const [priceAlertWebsite, setPriceAlertWebsite] = useState('')
  const [priceAlertStatus, setPriceAlertStatus] = useState<string | null>(null)
  const [savingShare, setSavingShare] = useState(false)
  const [shareInfo, setShareInfo] = useState<{ id: string; sharePath: string } | null>(
    sharedReportId ? { id: sharedReportId, sharePath: `/r/${sharedReportId}` } : null,
  )
  const [shareError, setShareError] = useState<string | null>(null)
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const [exportStatus, setExportStatus] = useState<string | null>(null)
  const [leadEmail, setLeadEmail] = useState('')
  const [leadCompany, setLeadCompany] = useState('')
  const [leadRole, setLeadRole] = useState('')
  const [leadSpendBand, setLeadSpendBand] = useState<SpendBand | ''>('')
  const [leadWebsite, setLeadWebsite] = useState('')
  const [leadSubmitting, setLeadSubmitting] = useState(false)
  const [leadFeedback, setLeadFeedback] = useState<{
    tone: 'ok' | 'error'
    message: string
  } | null>(null)

  const providerCount = new Set(modelPricing.map((model) => model.provider)).size
  const latestCheckedDate = modelPricing.reduce(
    (latest, model) =>
      model.standard.source.checkedOn > latest ? model.standard.source.checkedOn : latest,
    '2026-12-17',
  )

  const savingsPct =
    result.totals.currentMonthly > 0
      ? ((result.totals.monthlySavings / result.totals.currentMonthly) * 100).toFixed(1)
      : '0.0'

  async function ensureSavedReportId(): Promise<string | null> {
    if (shareInfo?.id) return shareInfo.id
    if (!workload || workload.length === 0) return null
    setSavingShare(true)
    setShareError(null)
    const saved = await saveShareableReport({
      workload,
      restrictToProviders,
    })
    setSavingShare(false)
    if (!saved.ok) {
      setShareError(saved.error)
      return null
    }
    setShareInfo({ id: saved.data.id, sharePath: saved.data.sharePath })
    return saved.data.id
  }

  async function handleSaveShare(): Promise<void> {
    await ensureSavedReportId()
  }

  async function handleCopyShareUrl(): Promise<void> {
    if (!shareInfo) return
    const absoluteUrl = `${window.location.origin}${shareInfo.sharePath}`
    try {
      await navigator.clipboard.writeText(absoluteUrl)
      setCopyState('copied')
    } catch {
      setCopyState('failed')
    }
  }

  function triggerDownload(filename: string, content: string, mimeType: string): void {
    const blob = new Blob([content], { type: mimeType })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  function handleExportCsv(): void {
    if (!workload || workload.length === 0) return
    const decision = buildDecisionReport(workload, result, {
      config: { ...DEFAULT_ENGINE_CONFIG, restrictToProviders },
    })
    triggerDownload(
      'tokenledger-cost-report.csv',
      formatReportAsCsv(workload, result, decision),
      'text/csv;charset=utf-8',
    )
    setExportStatus('CSV downloaded.')
  }

  function handleExportJson(): void {
    if (!workload || workload.length === 0) return
    const decision = buildDecisionReport(workload, result, {
      config: { ...DEFAULT_ENGINE_CONFIG, restrictToProviders },
    })
    triggerDownload(
      'tokenledger-cost-report.json',
      JSON.stringify({ workload, result, decisionReport: decision }, null, 2),
      'application/json;charset=utf-8',
    )
    setExportStatus('JSON snapshot downloaded.')
  }

  async function handleCopyMarkdown(): Promise<void> {
    if (!workload || workload.length === 0) return
    const decision = buildDecisionReport(workload, result, {
      config: { ...DEFAULT_ENGINE_CONFIG, restrictToProviders },
    })
    const markdown = formatReportAsMarkdown(workload, result, decision)
    try {
      await navigator.clipboard.writeText(markdown)
      setExportStatus('Markdown summary copied.')
    } catch {
      setExportStatus('Copy failed — use JSON or CSV download.')
    }
  }

  async function handleAlertSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    const trimmed = priceAlertEmail.trim()
    if (!trimmed) return
    const reportId = await ensureSavedReportId()
    if (!reportId) {
      setPriceAlertStatus(
        'Saved locally for preview (could not reach server to persist price alert).',
      )
      return
    }
    const res = await submitReportLead({
      email: trimmed,
      company: null,
      role: null,
      spendBand: null,
      reportId,
      intent: 'price-alert',
      website: priceAlertWebsite,
    })
    if (!res.ok) {
      setPriceAlertStatus(res.error)
      return
    }
    setPriceAlertStatus(
      res.data.duplicate
        ? 'Price-drop alert already registered for this report.'
        : res.data.emailStatus === 'sent'
          ? 'Subscribed and confirmation email sent.'
          : 'Price-drop alert saved (email delivery is currently disabled on this server).',
    )
  }

  async function handleLeadSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    const trimmedEmail = leadEmail.trim()
    if (!trimmedEmail) {
      setLeadFeedback({ tone: 'error', message: 'Enter an email address first.' })
      return
    }
    setLeadSubmitting(true)
    setLeadFeedback(null)

    const reportId = await ensureSavedReportId()
    if (!reportId) {
      setLeadSubmitting(false)
      setLeadFeedback({
        tone: 'error',
        message: 'Save the report before sending it by email.',
      })
      return
    }

    const res = await submitReportLead({
      email: trimmedEmail,
      company: leadCompany.trim() || null,
      role: leadRole.trim() || null,
      spendBand: leadSpendBand || null,
      reportId,
      intent: 'report',
      website: leadWebsite,
    })
    setLeadSubmitting(false)

    if (!res.ok) {
      setLeadFeedback({ tone: 'error', message: res.error })
      return
    }

    if (res.data.duplicate) {
      setLeadFeedback({
        tone: 'ok',
        message: 'Already saved for this report. Copy the share link above anytime.',
      })
    } else if (res.data.emailStatus === 'sent') {
      setLeadFeedback({ tone: 'ok', message: 'Saved and emailed your shareable report link.' })
    } else if (res.data.emailStatus === 'disabled') {
      setLeadFeedback({
        tone: 'ok',
        message:
          'Request saved with your report. Email sending is disabled on this server; use the share link above.',
      })
    } else {
      setLeadFeedback({
        tone: 'ok',
        message: 'Request saved, but email delivery failed. You can copy the share link above.',
      })
    }
  }

  return (
    <section
      aria-labelledby="results-heading"
      aria-live="polite"
      aria-atomic="false"
      className="space-y-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-baseline gap-2.5">
            {!sharedReportId ? (
              <span className="text-xs font-semibold tabular-nums text-[var(--color-lime-ink)]">
                03
              </span>
            ) : null}
            <h2
              id="results-heading"
              className="text-xl font-semibold tracking-tight text-[var(--color-text-primary)] sm:text-2xl"
            >
              {sharedReportId ? 'Shared savings report' : 'Estimated savings report'}
            </h2>
          </div>
          <p className="text-xs text-[var(--color-text-secondary)]">
            {onlyCurrentProvider
              ? 'Restricted to current provider(s)'
              : `Evaluating verified models across ${providerCount} providers`}{' '}
            · Calculated deterministically from active catalog rates
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          {workload && workload.length > 0 ? (
            <>
              <button type="button" onClick={handleExportCsv} className="tl-btn-secondary">
                Export CSV
              </button>
              <button type="button" onClick={handleExportJson} className="tl-btn-secondary">
                Export JSON
              </button>
              <button
                type="button"
                onClick={() => void handleCopyMarkdown()}
                className="tl-btn-secondary"
              >
                Copy Markdown
              </button>
            </>
          ) : null}
          <button type="button" onClick={() => window.print()} className="tl-btn-secondary">
            Print / Save PDF
          </button>
          {sharedReportId && onRunYourOwn ? (
            <button type="button" onClick={onRunYourOwn} className="tl-btn-primary">
              Run your own workload
              <ArrowRightIcon className="size-4" />
            </button>
          ) : null}
        </div>
      </div>
      {exportStatus ? (
        <p role="status" className="no-print text-xs font-medium text-[var(--color-lime-ink)]">
          {exportStatus}
        </p>
      ) : null}

      {sharedReportId ? (
        <div className="flex items-center gap-2 rounded-lg border border-[var(--color-lime-strong)] bg-[var(--color-lime-pale)] px-4 py-2.5 text-xs text-[var(--color-text-primary)]">
          <CheckIcon className="size-4 shrink-0 text-[var(--color-lime-ink)]" />
          <span>
            Viewing public report <code className="font-semibold">{sharedReportId}</code>. Only
            anonymized workload estimates are shown — email addresses and company names are never
            exposed on shared URLs.
          </span>
        </div>
      ) : null}

      {/* Executive financial summary */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="tl-card p-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
            Current monthly spend
          </p>
          <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-[var(--color-text-primary)] sm:text-[28px]">
            {CURRENCY.format(result.totals.currentMonthly)}
          </p>
          <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
            {result.lines.length} {result.lines.length === 1 ? 'workload line' : 'workload lines'}
          </p>
        </div>

        <div className="tl-card p-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
            Optimised monthly spend
          </p>
          <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-[var(--color-text-primary)] sm:text-[28px]">
            {CURRENCY.format(result.totals.optimisedMonthly)}
          </p>
          <p className="mt-1 text-xs tabular-nums text-[var(--color-text-secondary)]">
            {CURRENCY.format(result.totals.optimisationSavings)} optimisation +{' '}
            {CURRENCY.format(result.totals.meterlineSavings)} Meterline
          </p>
        </div>

        <div className="rounded-xl border border-[var(--color-lime-strong)] bg-[var(--color-lime-pale)] p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-primary)]">
              Annual savings
            </p>
            <span className="rounded bg-[var(--color-lime-primary)] px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--color-text-primary)]">
              -{savingsPct}%
            </span>
          </div>
          <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-[var(--color-text-primary)] sm:text-[28px]">
            {CURRENCY.format(result.totals.annualSavings)}
          </p>
          <p className="mt-1 text-xs font-medium tabular-nums text-[var(--color-text-secondary)]">
            {CURRENCY.format(result.totals.monthlySavings)}/month total estimated saving
          </p>
        </div>

        <div className="tl-panel flex flex-col justify-between p-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
            Savings split
          </p>
          <dl className="mt-2 space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[var(--color-text-secondary)]">Architecture levers</dt>
              <dd className="font-semibold tabular-nums text-[var(--color-text-primary)]">
                {CURRENCY.format(result.totals.optimisationSavings)}/mo
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2 border-t border-[var(--color-border)] pt-1.5">
              <dt className="text-[var(--color-text-secondary)]">Meterline 20% (assumed)</dt>
              <dd className="font-semibold tabular-nums text-[var(--color-text-primary)]">
                {CURRENCY.format(result.totals.meterlineSavings)}/mo
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Simple plain-English receipt & research-backed checks */}
      {workload && workload.length > 0 ? (
        <Suspense
          fallback={
            <div className="tl-panel p-4 text-center text-xs text-[var(--color-text-secondary)]">
              Loading plain-English summary...
            </div>
          }
        >
          <SimpleReportSummary
            workload={workload}
            result={result}
            restrictToProviders={restrictToProviders}
          />
        </Suspense>
      ) : null}

      {/* Honest status blocks */}
      {result.highSavings ? (
        <section
          aria-label="Meterline committed capacity"
          className="rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-bg-secondary)] p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-2xl space-y-1">
              <span className="tl-badge tl-badge-lime">High savings opportunity</span>
              <h3 className="text-base font-semibold tracking-tight text-[var(--color-text-primary)]">
                Explore Meterline committed capacity
              </h3>
              <p className="text-sm text-[var(--color-text-secondary)]">
                Estimated savings exceed $1,000/month. Lock in the final 20% committed-use tier or
                validate multi-provider routing before changing production traffic.
              </p>
            </div>
            {bookingUrl ? (
              <a
                href={bookingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="tl-btn-dark shrink-0"
              >
                Book a capacity review call
                <ExternalLinkIcon />
              </a>
            ) : (
              <a
                href="#book-capacity-review"
                onClick={(event) => event.preventDefault()}
                className="tl-btn-dark shrink-0"
              >
                Book a capacity review call
                <ArrowRightIcon />
              </a>
            )}
          </div>
          {!bookingUrl ? (
            <p className="mt-2.5 text-xs text-[var(--color-text-secondary)]">
              Placeholder scheduling link — set <code>BOOKING_URL</code> on the server to activate
              live booking.
            </p>
          ) : null}
        </section>
      ) : null}

      {result.alreadyEfficient ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-[var(--color-success-border)] bg-[var(--color-success-bg)] p-5 text-sm text-[var(--color-success-text)]"
        >
          <CheckIcon className="mt-0.5 size-4 shrink-0" />
          <div>
            <p className="font-semibold">Your model stack is already efficient.</p>
            <p className="mt-1 text-xs leading-relaxed">
              Optimisation levers save less than 5% before committed capacity (
              {CURRENCY.format(result.totals.optimisationSavings)}/month). No artificial switch is
              recommended; the remaining {CURRENCY.format(result.totals.meterlineSavings)}/month
              reflects the assumed 20% Meterline committed discount only.
            </p>
          </div>
        </div>
      ) : null}

      {result.lowSavings ? (
        <div className="tl-card p-5">
          <h3 className="text-base font-semibold text-[var(--color-text-primary)]">
            Savings under $50/month
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-secondary)]">
            At your current monthly volume, switching or restructuring models saves less than $50
            per month. Get notified if provider prices drop for this stack.
          </p>
          <form
            onSubmit={(event) => void handleAlertSubmit(event)}
            className="mt-3 flex flex-wrap items-end gap-2.5"
          >
            <div className="min-w-[240px] flex-1">
              <label
                htmlFor="price-drop-email"
                className="mb-1 block text-xs font-semibold text-[var(--color-text-primary)]"
              >
                Tell me when prices drop for my stack
              </label>
              <input
                id="price-drop-email"
                type="email"
                value={priceAlertEmail}
                onChange={(event) => {
                  setPriceAlertEmail(event.target.value)
                  setPriceAlertStatus(null)
                }}
                placeholder="you@company.com"
                className="tl-input"
              />
            </div>
            <div aria-hidden="true" className="sr-only">
              <label htmlFor="price-drop-website">Leave empty</label>
              <input
                id="price-drop-website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={priceAlertWebsite}
                onChange={(event) => setPriceAlertWebsite(event.target.value)}
              />
            </div>
            <button type="submit" className="tl-btn-secondary min-h-[38px]">
              Notify me
            </button>
          </form>
          {priceAlertStatus ? (
            <p className="mt-2 text-xs font-medium text-[var(--color-success-text)]">
              {priceAlertStatus}
            </p>
          ) : null}
        </div>
      ) : null}

      {/* Lazy-loaded Lever Chart */}
      <Suspense
        fallback={
          <div className="tl-panel p-6 text-center text-xs text-[var(--color-text-secondary)]">
            Loading savings breakdown chart...
          </div>
        }
      >
        <LeverChart
          perLever={result.totals.perLever}
          totalMonthlySavings={result.totals.monthlySavings}
        />
      </Suspense>

      {/* Per-line recommendations */}
      <div className="space-y-4">
        <h3 className="text-base font-semibold tracking-tight text-[var(--color-text-primary)]">
          Per-line breakdown
        </h3>
        {result.lines.map((line, index) => {
          const lineMonthlySavings = line.optimisationSavings + line.meterlineSavings
          const linePct =
            line.currentCost > 0
              ? ((lineMonthlySavings / line.currentCost) * 100).toFixed(1)
              : '0.0'
          return (
            <article key={`${line.currentModelId}-${index}`} className="tl-card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] bg-[var(--color-bg-secondary)] px-5 py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded bg-[var(--color-text-primary)] px-1.5 text-[11px] font-semibold tabular-nums text-white">
                    {index + 1}
                  </span>
                  <p className="text-sm font-semibold text-[var(--color-text-primary)]">
                    {getModelDisplayName(line.currentModelId)} →{' '}
                    <span className="rounded bg-[var(--color-lime-pale)] px-1.5 py-0.5 text-[var(--color-text-primary)]">
                      {getModelDisplayName(line.recommendedModelId)}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-baseline gap-3 text-right">
                  <p className="text-xs text-[var(--color-text-secondary)]">
                    <span className="tabular-nums text-[var(--color-text-primary)]">
                      {CURRENCY.format(line.currentCost)}
                    </span>{' '}
                    →{' '}
                    <strong className="tabular-nums text-[var(--color-text-primary)]">
                      {CURRENCY.format(line.finalCost)}
                    </strong>
                    /mo
                  </p>
                  <span className="tl-badge tl-badge-lime tabular-nums">
                    -{linePct}% · {CURRENCY.format(line.annualSavings)}/yr
                  </span>
                </div>
              </div>

              <div className="space-y-4 p-5">
                <p className="text-sm leading-relaxed text-[var(--color-text-primary)]">
                  {line.reason}
                </p>

                {line.warnings.length > 0 ? (
                  <ul className="space-y-2" aria-label={`Warnings for line ${index + 1}`}>
                    {line.warnings.map((warning) => (
                      <li
                        key={warning.code}
                        className={`flex items-start gap-2 rounded-lg border px-3.5 py-2.5 text-xs leading-relaxed ${getWarningClasses(warning.code)}`}
                      >
                        <AlertIcon className="mt-0.5 size-3.5 shrink-0" />
                        <span>
                          <strong className="font-semibold uppercase tracking-wide">
                            {warning.code}:{' '}
                          </strong>
                          {warning.message}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}

                {line.topOptions.length > 0 ? (
                  <div>
                    <h4 className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
                      Top 3 options for this workload
                    </h4>
                    <div className="grid gap-3 sm:grid-cols-3">
                      {line.topOptions.map((option, optIndex) => {
                        const isTopPick = optIndex === 0
                        return (
                          <div
                            key={option.modelId}
                            className={`rounded-lg border p-3.5 text-xs ${
                              isTopPick
                                ? 'border-[var(--color-lime-strong)] bg-[var(--color-lime-pale)]'
                                : 'border-[var(--color-border)] bg-white'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="font-semibold text-[var(--color-text-primary)]">
                                {option.displayName}
                              </span>
                              <span className="tl-badge uppercase">{option.tier}</span>
                            </div>
                            <p className="mt-2 text-base font-semibold tabular-nums text-[var(--color-text-primary)]">
                              {CURRENCY.format(option.estimatedFinalCost)}
                              <span className="text-[11px] font-normal text-[var(--color-text-secondary)]">
                                /mo
                              </span>
                            </p>
                            <p className="mt-1 text-[11px] leading-relaxed text-[var(--color-text-secondary)]">
                              {option.tradeOff}
                            </p>
                            {option.paretoOptimal || option.hostingProvider ? (
                              <div className="mt-2 flex flex-wrap gap-1">
                                {option.paretoOptimal ? (
                                  <span className="tl-badge tl-badge-lime">Pareto-optimal</span>
                                ) : null}
                                {option.hostingProvider ? (
                                  <span className="tl-badge">
                                    {option.creator ?? option.hostingProvider} →{' '}
                                    {option.hostingProvider}
                                  </span>
                                ) : null}
                              </div>
                            ) : null}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ) : null}
              </div>
            </article>
          )
        })}
      </div>

      {/* Decision-grade scenarios, forecast & 12-section report */}
      {workload && workload.length > 0 ? (
        <Suspense
          fallback={
            <div className="tl-panel p-5 text-center text-xs text-[var(--color-text-secondary)]">
              Loading FinOps workbench, Pareto frontier, and engineering report...
            </div>
          }
        >
          <FinOpsWorkbench
            workload={workload}
            result={result}
            restrictToProviders={restrictToProviders}
          />
          <ResearchLab workload={workload} result={result} />
          <DecisionSections
            workload={workload}
            result={result}
            restrictToProviders={restrictToProviders}
          />
        </Suspense>
      ) : null}

      {/* Save, share & email capture (shown strictly AFTER results) */}
      {!sharedReportId && workload && workload.length > 0 ? (
        <section
          aria-labelledby="share-email-heading"
          className="tl-card no-print grid gap-6 p-5 sm:p-6 lg:grid-cols-2"
        >
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <ShareIcon className="size-4 text-[var(--color-text-secondary)]" />
              <h3
                id="share-email-heading"
                className="text-base font-semibold text-[var(--color-text-primary)]"
              >
                Save &amp; share this report
              </h3>
            </div>
            <p className="text-xs leading-relaxed text-[var(--color-text-secondary)]">
              Creates a sanitized snapshot in Postgres (recomputed server-side) with an unguessable
              URL and a dynamically generated 1200×630 Open Graph PNG preview.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => void handleSaveShare()}
                disabled={savingShare}
                className={shareInfo ? 'tl-btn-secondary' : 'tl-btn-primary'}
              >
                {savingShare ? (
                  'Saving...'
                ) : shareInfo ? (
                  <>
                    <CheckIcon className="size-3.5 text-[var(--color-lime-ink)]" />
                    Report saved
                  </>
                ) : (
                  'Generate shareable link'
                )}
              </button>
              {shareInfo ? (
                <>
                  <button
                    type="button"
                    onClick={() => void handleCopyShareUrl()}
                    className="tl-btn-secondary"
                  >
                    <CopyIcon />
                    {copyState === 'copied'
                      ? 'Copied!'
                      : copyState === 'failed'
                        ? 'Copy failed — select link'
                        : 'Copy link'}
                  </button>
                  <a
                    href={shareInfo.sharePath}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-text-primary)] underline decoration-[var(--color-lime-strong)] decoration-2 underline-offset-4 hover:bg-[var(--color-lime-pale)]"
                  >
                    Open {shareInfo.sharePath}
                    <ExternalLinkIcon className="size-3" />
                  </a>
                </>
              ) : null}
            </div>
            {shareError ? (
              <p role="alert" className="text-xs font-medium text-[var(--color-error-text)]">
                {shareError}
              </p>
            ) : null}
          </div>

          <form
            onSubmit={(event) => void handleLeadSubmit(event)}
            className="space-y-3 border-t border-[var(--color-border)] pt-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6"
            noValidate
          >
            <div className="flex items-center gap-2">
              <MailIcon className="size-4 text-[var(--color-text-secondary)]" />
              <h3 className="text-base font-semibold text-[var(--color-text-primary)]">
                Email me this report
              </h3>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label
                  htmlFor="lead-email"
                  className="mb-1 block text-xs font-semibold text-[var(--color-text-primary)]"
                >
                  Work email
                </label>
                <input
                  id="lead-email"
                  type="email"
                  required
                  value={leadEmail}
                  onChange={(event) => setLeadEmail(event.target.value)}
                  placeholder="you@company.com"
                  className="tl-input"
                />
              </div>
              <div>
                <label
                  htmlFor="lead-company"
                  className="mb-1 block text-xs font-medium text-[var(--color-text-secondary)]"
                >
                  Company (optional)
                </label>
                <input
                  id="lead-company"
                  type="text"
                  value={leadCompany}
                  onChange={(event) => setLeadCompany(event.target.value)}
                  className="tl-input min-h-[34px] py-1"
                />
              </div>
              <div>
                <label
                  htmlFor="lead-spend-band"
                  className="mb-1 block text-xs font-medium text-[var(--color-text-secondary)]"
                >
                  Monthly LLM spend (optional)
                </label>
                <select
                  id="lead-spend-band"
                  value={leadSpendBand}
                  onChange={(event) => setLeadSpendBand(event.target.value as SpendBand | '')}
                  className="tl-input min-h-[34px] py-1"
                >
                  <option value="">Select band</option>
                  <option value="under-1k">Under $1k</option>
                  <option value="1k-5k">$1k – $5k</option>
                  <option value="5k-25k">$5k – $25k</option>
                  <option value="25k-100k">$25k – $100k</option>
                  <option value="over-100k">Over $100k</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label
                  htmlFor="lead-role"
                  className="mb-1 block text-xs font-medium text-[var(--color-text-secondary)]"
                >
                  Role (optional)
                </label>
                <input
                  id="lead-role"
                  type="text"
                  value={leadRole}
                  onChange={(event) => setLeadRole(event.target.value)}
                  placeholder="CTO, Staff Engineer, etc."
                  className="tl-input min-h-[34px] py-1"
                />
              </div>
              <div aria-hidden="true" className="sr-only">
                <label htmlFor="lead-website">Leave empty</label>
                <input
                  id="lead-website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={leadWebsite}
                  onChange={(event) => setLeadWebsite(event.target.value)}
                />
              </div>
            </div>
            <p className="text-[11px] leading-relaxed text-[var(--color-text-secondary)]">
              Data notice: report estimates are stored publicly at the unguessable link; email,
              company, and role remain private and are never included in shared URLs or OG images.
            </p>
            <button type="submit" disabled={leadSubmitting} className="tl-btn-dark">
              {leadSubmitting ? 'Sending...' : 'Save & email report'}
            </button>
            {leadFeedback ? (
              <p
                role={leadFeedback.tone === 'error' ? 'alert' : 'status'}
                className={`text-xs font-medium ${
                  leadFeedback.tone === 'error'
                    ? 'text-[var(--color-error-text)]'
                    : 'text-[var(--color-success-text)]'
                }`}
              >
                {leadFeedback.message}
              </p>
            ) : null}
          </form>
        </section>
      ) : null}

      {/* Assumptions & provenance clearly separated from calculated totals */}
      <section aria-labelledby="assumptions-heading" className="tl-panel p-5">
        <h3
          id="assumptions-heading"
          className="text-sm font-semibold text-[var(--color-text-primary)]"
        >
          Model assumptions &amp; pricing provenance
        </h3>
        <ul className="mt-3 grid gap-3 text-xs leading-relaxed text-[var(--color-text-secondary)] sm:grid-cols-2">
          <li>
            <strong className="text-[var(--color-text-primary)]">Lever order:</strong> Model
            downgrade → Prompt caching → Batch pricing → Small-tier routing →{' '}
            {Math.round(DEFAULT_ENGINE_CONFIG.committedCapacityDiscount * 100)}% Meterline committed
            discount applied last.
          </li>
          <li>
            <strong className="text-[var(--color-text-primary)]">Prompt caching:</strong>{' '}
            {Math.round(DEFAULT_ENGINE_CONFIG.cacheHitRate * 100)}% cache hit rate on repeated
            prefixes (misses pay provider write price where charged).
          </li>
          <li>
            <strong className="text-[var(--color-text-primary)]">
              Easy-request routing shares:
            </strong>{' '}
            Chat {Math.round(DEFAULT_ENGINE_CONFIG.easyRequestShareByTask.chat * 100)}%,
            Classification{' '}
            {Math.round(
              DEFAULT_ENGINE_CONFIG.easyRequestShareByTask['classification-extraction'] * 100,
            )}
            %, Summarisation{' '}
            {Math.round(DEFAULT_ENGINE_CONFIG.easyRequestShareByTask.summarisation * 100)}%, RAG
            Q&amp;A {Math.round(DEFAULT_ENGINE_CONFIG.easyRequestShareByTask['rag-qa'] * 100)}%,
            Code &amp; Agentic 0%.
          </li>
          <li>
            <strong className="text-[var(--color-text-primary)]">
              DeepSeek peak/off-peak &amp; catalog check:
            </strong>{' '}
            Peak hours blended at <code>35/168</code> (~20.8%) UTC weekday hours. Prices checked via
            search summaries on <strong>{latestCheckedDate}</strong>; human spot-check pending.
          </li>
        </ul>
        <p className="mt-3 border-t border-[var(--color-border)] pt-3 text-[11px] leading-relaxed text-[var(--color-text-secondary)]">
          Model suitability tiers are estimates based on documentation and engineering judgment, not
          a guarantee of production quality. Validate any recommended alternative against your own
          evaluation set before migrating live traffic.
        </p>
      </section>
    </section>
  )
}
