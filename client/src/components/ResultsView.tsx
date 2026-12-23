import { Suspense, lazy, useState, type FormEvent } from 'react'
import { DEFAULT_ENGINE_CONFIG, modelPricing } from '@credex/shared'
import type {
  EngineResult,
  EngineWarningCode,
  Provider,
  SpendBand,
  WorkloadLine,
} from '@credex/shared'
import { saveShareableReport, submitReportLead } from '../lib/api'

const LeverChart = lazy(() => import('./LeverChart'))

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

function getWarningTone(code: EngineWarningCode): string {
  if (code === 'large-savings' || code === 'current-model-deprecated') {
    return 'border-amber-400/60 bg-amber-950/60 text-amber-100'
  }
  return 'border-slate-700 bg-slate-900 text-slate-200'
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
  const [priceAlertStatus, setPriceAlertStatus] = useState<string | null>(null)
  const [savingShare, setSavingShare] = useState(false)
  const [shareInfo, setShareInfo] = useState<{ id: string; sharePath: string } | null>(
    sharedReportId ? { id: sharedReportId, sharePath: `/r/${sharedReportId}` } : null,
  )
  const [shareError, setShareError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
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

  const latestCheckedDate = modelPricing.reduce(
    (latest, model) =>
      model.standard.source.checkedOn > latest ? model.standard.source.checkedOn : latest,
    '2026-12-17',
  )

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
      website: '',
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
          : 'Price-drop alert saved (email delivery disabled until RESEND_API_KEY is configured).',
    )
  }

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
      setCopied(true)
    } catch {
      setCopied(false)
    }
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
          'Request saved with your report. Email sending is disabled on this server (RESEND_API_KEY not configured).',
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
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="results-heading" className="text-2xl font-semibold text-slate-100">
          {sharedReportId ? 'Shared savings report' : 'Estimated savings report'}
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs text-slate-400">
            {onlyCurrentProvider
              ? 'Restricted to current provider(s)'
              : 'Evaluating all 6 providers'}
          </span>
          {sharedReportId && onRunYourOwn ? (
            <button
              type="button"
              onClick={onRunYourOwn}
              className="rounded-lg bg-cyan-300 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-200"
            >
              Run your own workload
            </button>
          ) : null}
        </div>
      </div>

      {sharedReportId ? (
        <div className="rounded-2xl border border-cyan-500/40 bg-cyan-950/30 px-4 py-3 text-xs text-cyan-100">
          Viewing public report <code>{sharedReportId}</code>. Only anonymized workload estimates
          are shown — email addresses and lead details are never exposed on shared URLs.
        </div>
      ) : null}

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
            {bookingUrl ? (
              <a
                href={bookingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl bg-amber-300 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200"
              >
                Book a capacity review call
              </a>
            ) : (
              <a
                href="#book-capacity-review"
                onClick={(event) => event.preventDefault()}
                className="rounded-xl bg-amber-300 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200"
              >
                Book a capacity review call
              </a>
            )}
          </div>
          {!bookingUrl ? (
            <p className="mt-2 text-xs text-amber-200/80">
              Placeholder scheduling link — set <code>BOOKING_URL</code> on the server to activate
              live booking.
            </p>
          ) : null}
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
          <form
            onSubmit={(event) => void handleAlertSubmit(event)}
            className="mt-3 flex flex-wrap items-end gap-3"
          >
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
                  setPriceAlertStatus(null)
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
          {priceAlertStatus ? (
            <p className="mt-2 text-xs text-cyan-300">{priceAlertStatus}</p>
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

      {!sharedReportId && workload && workload.length > 0 ? (
        <section
          aria-labelledby="share-email-heading"
          className="grid gap-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-5 lg:grid-cols-2"
        >
          <div className="space-y-3">
            <h3 id="share-email-heading" className="text-base font-semibold text-slate-100">
              Save &amp; share this report
            </h3>
            <p className="text-xs text-slate-300">
              Saves a sanitized snapshot to Postgres (recomputed server-side) with an unguessable
              URL and dynamic Open Graph preview card.
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => void handleSaveShare()}
                disabled={savingShare}
                className="rounded-lg bg-cyan-300 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-200 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-200"
              >
                {savingShare ? 'Saving...' : shareInfo ? 'Report saved' : 'Generate shareable link'}
              </button>
              {shareInfo ? (
                <>
                  <button
                    type="button"
                    onClick={() => void handleCopyShareUrl()}
                    className="rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-100 hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                  >
                    {copied ? 'Copied!' : 'Copy link'}
                  </button>
                  <a
                    href={shareInfo.sharePath}
                    className="text-xs font-medium text-cyan-300 underline underline-offset-2 hover:text-cyan-200"
                  >
                    Open {shareInfo.sharePath}
                  </a>
                </>
              ) : null}
            </div>
            {shareError ? (
              <p role="alert" className="text-xs text-rose-300">
                {shareError}
              </p>
            ) : null}
          </div>

          <form onSubmit={(event) => void handleLeadSubmit(event)} className="space-y-3" noValidate>
            <h3 className="text-base font-semibold text-slate-100">Email me this report</h3>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="lead-email" className="block text-xs font-medium text-slate-200">
                  Work email
                </label>
                <input
                  id="lead-email"
                  type="email"
                  required
                  value={leadEmail}
                  onChange={(event) => setLeadEmail(event.target.value)}
                  placeholder="you@company.com"
                  className="mt-1 block w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                />
              </div>
              <div>
                <label htmlFor="lead-company" className="block text-xs font-medium text-slate-300">
                  Company (optional)
                </label>
                <input
                  id="lead-company"
                  type="text"
                  value={leadCompany}
                  onChange={(event) => setLeadCompany(event.target.value)}
                  className="mt-1 block w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
                />
              </div>
              <div>
                <label
                  htmlFor="lead-spend-band"
                  className="block text-xs font-medium text-slate-300"
                >
                  Monthly LLM spend (optional)
                </label>
                <select
                  id="lead-spend-band"
                  value={leadSpendBand}
                  onChange={(event) => setLeadSpendBand(event.target.value as SpendBand | '')}
                  className="mt-1 block w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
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
                <label htmlFor="lead-role" className="block text-xs font-medium text-slate-300">
                  Role (optional)
                </label>
                <input
                  id="lead-role"
                  type="text"
                  value={leadRole}
                  onChange={(event) => setLeadRole(event.target.value)}
                  placeholder="CTO, Staff Engineer, etc."
                  className="mt-1 block w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-slate-100 placeholder-slate-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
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
            <p className="text-[11px] text-slate-400">
              Data notice: report estimates are stored publicly at the unguessable link; email,
              company, and role remain private and are never included in shared URLs or OG images.
            </p>
            <button
              type="submit"
              disabled={leadSubmitting}
              className="rounded-lg border border-cyan-400/50 bg-cyan-950/60 px-4 py-2 text-sm font-medium text-cyan-200 hover:bg-cyan-900/70 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
            >
              {leadSubmitting ? 'Sending...' : 'Save & email report'}
            </button>
            {leadFeedback ? (
              <p
                role={leadFeedback.tone === 'error' ? 'alert' : 'status'}
                className={`text-xs ${
                  leadFeedback.tone === 'error' ? 'text-rose-300' : 'text-emerald-300'
                }`}
              >
                {leadFeedback.message}
              </p>
            ) : null}
          </form>
        </section>
      ) : null}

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
