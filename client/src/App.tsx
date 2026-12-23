import { useEffect, useState } from 'react'
import { DEFAULT_ENGINE_CONFIG, calculateEngine, modelPricing } from '@credex/shared'
import type { EngineResult, Provider, PublicReportResponse, WorkloadLine } from '@credex/shared'
import { BrandMark, LayersIcon, MoonIcon, SunIcon } from './components/Icons'
import CatalogBrowser from './components/CatalogBrowser'
import IntakeBox from './components/IntakeBox'
import ResultsView from './components/ResultsView'
import WorkloadForm, { type WorkloadFormSubmitPayload } from './components/WorkloadForm'
import { fetchPublicConfig, fetchPublicReport } from './lib/api'
import { loadPersistedWorkloadState, savePersistedWorkloadState } from './lib/storage'

function computeResultFromPayload(payload: WorkloadFormSubmitPayload): {
  result: EngineResult
  restrictToProviders: Provider[]
} {
  const restrictToProviders: Provider[] = payload.onlyCurrentProvider
    ? Array.from(new Set(payload.lines.map((line) => line.provider)))
    : []

  return {
    result: calculateEngine(payload.lines, {
      ...DEFAULT_ENGINE_CONFIG,
      restrictToProviders,
    }),
    restrictToProviders,
  }
}

function getInitialComputation(): {
  lines: WorkloadLine[] | null
  result: EngineResult | null
  onlyCurrentProvider: boolean
  restrictToProviders: Provider[]
} {
  const saved = loadPersistedWorkloadState()
  if (!saved) {
    return { lines: null, result: null, onlyCurrentProvider: false, restrictToProviders: [] }
  }
  try {
    const computed = computeResultFromPayload(saved)
    return {
      lines: saved.lines,
      result: computed.result,
      onlyCurrentProvider: saved.onlyCurrentProvider,
      restrictToProviders: computed.restrictToProviders,
    }
  } catch {
    return { lines: null, result: null, onlyCurrentProvider: false, restrictToProviders: [] }
  }
}

function getSharedReportIdFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/r\/([A-Za-z0-9_-]{12,64})\/?$/)
  return match?.[1] ?? null
}

const THEME_STORAGE_KEY = 'tokenledger.theme.v1'

function getInitialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light'
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (saved === 'dark' || saved === 'light') {
      return saved
    }
  } catch {
    // Ignore storage access errors in restricted contexts.
  }
  return 'light'
}

function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme)
  const [sharedReportId, setSharedReportId] = useState<string | null>(() =>
    typeof window !== 'undefined' ? getSharedReportIdFromPath(window.location.pathname) : null,
  )
  const [sharedReport, setSharedReport] = useState<PublicReportResponse | null>(null)
  const [sharedLoading, setSharedLoading] = useState<boolean>(Boolean(sharedReportId))
  const [sharedError, setSharedError] = useState<string | null>(null)

  const [initial] = useState(getInitialComputation)
  const [lines, setLines] = useState<WorkloadLine[] | null>(initial.lines)
  const [result, setResult] = useState<EngineResult | null>(initial.result)
  const [onlyCurrentProvider, setOnlyCurrentProvider] = useState<boolean>(
    initial.onlyCurrentProvider,
  )
  const [restrictToProviders, setRestrictToProviders] = useState<Provider[]>(
    initial.restrictToProviders,
  )
  const [bookingUrl, setBookingUrl] = useState<string | null>(null)
  const [calculationVersion, setCalculationVersion] = useState(0)
  const [intakeLoad, setIntakeLoad] = useState<{ version: number; lines: WorkloadLine[] } | null>(
    null,
  )

  const providerCount = new Set(modelPricing.map((model) => model.provider)).size
  const catalogModelCount = modelPricing.length
  const latestCheckedDate = modelPricing.reduce(
    (latest, model) =>
      model.standard.source.checkedOn > latest ? model.standard.source.checkedOn : latest,
    '2026-12-17',
  )

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.theme = theme
    }
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(THEME_STORAGE_KEY, theme)
      }
    } catch {
      // Ignore storage quota/security exceptions.
    }
  }, [theme])

  useEffect(() => {
    let active = true
    void fetchPublicConfig().then((cfg) => {
      if (active) setBookingUrl(cfg.bookingUrl)
    })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const handlePopState = () => {
      const nextId = getSharedReportIdFromPath(window.location.pathname)
      setSharedReportId(nextId)
      setSharedReport(null)
      setSharedError(null)
      setSharedLoading(Boolean(nextId))
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  useEffect(() => {
    if (!sharedReportId) return
    let active = true
    void fetchPublicReport(sharedReportId).then((res) => {
      if (!active) return
      setSharedLoading(false)
      if (res.ok) {
        setSharedReport(res.data)
        setSharedError(null)
      } else {
        setSharedReport(null)
        setSharedError(res.error)
      }
    })
    return () => {
      active = false
    }
  }, [sharedReportId])

  function handleCalculate(payload: WorkloadFormSubmitPayload): void {
    const computed = computeResultFromPayload(payload)
    setLines(payload.lines)
    setResult(computed.result)
    setOnlyCurrentProvider(payload.onlyCurrentProvider)
    setRestrictToProviders(computed.restrictToProviders)
    setCalculationVersion((prev) => prev + 1)
  }

  function handleIntakeExtracted(extractedLines: WorkloadLine[]): void {
    savePersistedWorkloadState({ lines: extractedLines, onlyCurrentProvider })
    setIntakeLoad((prev) => ({ version: (prev?.version ?? 0) + 1, lines: extractedLines }))
    setLines(null)
    setResult(null)
  }

  function handleRunYourOwn(): void {
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', '/')
    }
    setSharedReportId(null)
    setSharedReport(null)
    setSharedError(null)
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg-main)] text-[var(--color-text-primary)]">
      <header
        aria-label="TokenLedger"
        className="sticky top-0 z-20 border-b border-[var(--color-border)] bg-white/95"
      >
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <a
              href="/"
              onClick={(event) => {
                if (sharedReportId) {
                  event.preventDefault()
                  handleRunYourOwn()
                }
              }}
              className="flex items-center gap-2.5 rounded-md focus-visible:outline-none"
            >
              <BrandMark className="size-8 shrink-0" />
              <div className="leading-tight">
                <span className="block text-[15px] font-semibold tracking-tight text-[var(--color-text-primary)]">
                  TokenLedger
                </span>
                <span className="block text-[11px] font-medium text-[var(--color-text-secondary)]">
                  LLM Cost Optimizer
                </span>
              </div>
            </a>
          </div>

          <nav
            aria-label="Primary"
            className="hidden items-center gap-5 text-xs font-medium sm:flex"
          >
            {!sharedReportId ? (
              <>
                <a
                  href="#intake-heading"
                  className="text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]"
                >
                  Plain-English intake
                </a>
                <a
                  href="#workload-heading"
                  className="text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]"
                >
                  Workloads
                </a>
                {result ? (
                  <a
                    href="#results-heading"
                    className="rounded-md bg-[var(--color-lime-pale)] px-2.5 py-1 text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-lime-primary)]"
                  >
                    Report
                  </a>
                ) : null}
              </>
            ) : (
              <button type="button" onClick={handleRunYourOwn} className="tl-btn-secondary">
                New estimate
              </button>
            )}
          </nav>

          <div className="flex items-center gap-2">
            <span className="tl-badge hidden whitespace-nowrap sm:inline-flex">
              Rates checked <strong className="font-semibold">{latestCheckedDate}</strong>
            </span>
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              aria-pressed={theme === 'dark'}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="tl-btn-secondary min-h-[34px] gap-1.5 px-2.5 text-xs"
            >
              {theme === 'dark' ? (
                <SunIcon className="size-3.5" />
              ) : (
                <MoonIcon className="size-3.5" />
              )}
              <span className="hidden sm:inline">{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
        {sharedReportId ? (
          <div className="space-y-6">
            {sharedLoading ? (
              <div
                role="status"
                className="tl-panel px-5 py-8 text-center text-sm text-[var(--color-text-secondary)]"
              >
                Loading shared report...
              </div>
            ) : sharedError ? (
              <div
                role="alert"
                className="space-y-4 rounded-xl border border-[var(--color-error-border)] bg-[var(--color-error-bg)] p-6"
              >
                <h1 className="text-xl font-semibold tracking-tight text-[var(--color-error-text)]">
                  Shared report unavailable
                </h1>
                <p className="text-sm text-[var(--color-text-primary)]">{sharedError}</p>
                <button type="button" onClick={handleRunYourOwn} className="tl-btn-primary">
                  Run your own workload
                </button>
              </div>
            ) : sharedReport ? (
              <ResultsView
                result={sharedReport.result}
                workload={sharedReport.workload}
                sharedReportId={sharedReport.id}
                bookingUrl={bookingUrl}
                onRunYourOwn={handleRunYourOwn}
              />
            ) : null}
          </div>
        ) : (
          <div className="space-y-10">
            <section className="no-print border-b border-[var(--color-border)] pb-8">
              <div className="max-w-2xl space-y-3">
                <span className="tl-badge tl-badge-lime">
                  <LayersIcon className="size-3.5" />
                  Built for engineering &amp; finance teams
                </span>
                <h1 className="text-3xl font-semibold tracking-[-0.03em] text-[var(--color-text-primary)] sm:text-4xl">
                  Estimate real LLM API savings
                </h1>
                <p className="text-[15px] leading-relaxed text-[var(--color-text-secondary)]">
                  Model monthly and annual spend across {providerCount} providers and{' '}
                  {catalogModelCount} catalog models. Every calculation is deterministic—separating
                  model downgrades, prompt caching, batching, small-tier routing, and committed
                  capacity so nothing is double-counted.
                </p>
              </div>

              <dl className="mt-6 grid grid-cols-1 gap-3 border-t border-[var(--color-border)] pt-5 text-xs sm:grid-cols-3 sm:gap-6">
                <div className="space-y-0.5">
                  <dt className="font-semibold text-[var(--color-text-primary)]">
                    No account required
                  </dt>
                  <dd className="text-[var(--color-text-secondary)]">
                    See full cost breakdowns before sharing an email.
                  </dd>
                </div>
                <div className="space-y-0.5">
                  <dt className="font-semibold text-[var(--color-text-primary)]">
                    Auditable 5-lever math
                  </dt>
                  <dd className="text-[var(--color-text-secondary)]">
                    Zero LLM arithmetic; exact cent reconciliation across levers.
                  </dd>
                </div>
                <div className="space-y-0.5">
                  <dt className="font-semibold text-[var(--color-text-primary)]">
                    Honest provider sourcing
                  </dt>
                  <dd className="text-[var(--color-text-secondary)]">
                    Deprecated and unverified models are excluded by default.
                  </dd>
                </div>
              </dl>
            </section>

            <div className="no-print">
              <IntakeBox onExtracted={(extracted) => handleIntakeExtracted(extracted)} />
            </div>

            <CatalogBrowser />

            <section aria-labelledby="workload-heading" className="no-print space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-2.5">
                  <span className="text-xs font-semibold tabular-nums text-[var(--color-lime-ink)]">
                    02
                  </span>
                  <h2
                    id="workload-heading"
                    className="text-lg font-semibold tracking-tight text-[var(--color-text-primary)]"
                  >
                    Your workloads
                  </h2>
                </div>
                <p className="text-xs text-[var(--color-text-secondary)]">
                  Add up to 20 production endpoints. Changes persist automatically in your browser.
                </p>
              </div>
              <WorkloadForm
                key={intakeLoad?.version ?? 0}
                initialLines={intakeLoad?.lines ?? null}
                onCalculate={handleCalculate}
                onReset={() => {
                  setLines(null)
                  setResult(null)
                  setOnlyCurrentProvider(false)
                  setRestrictToProviders([])
                  setIntakeLoad(null)
                }}
              />
            </section>

            {result ? (
              <div className="border-t border-[var(--color-border)] pt-10">
                <ResultsView
                  key={calculationVersion}
                  result={result}
                  onlyCurrentProvider={onlyCurrentProvider}
                  workload={lines ?? undefined}
                  restrictToProviders={restrictToProviders}
                  bookingUrl={bookingUrl}
                />
              </div>
            ) : null}
          </div>
        )}
      </main>

      <footer className="mt-14 border-t border-[var(--color-border)] bg-[var(--color-bg-secondary)]">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-5 text-xs text-[var(--color-text-secondary)] sm:px-6">
          <div className="flex items-center gap-2">
            <BrandMark className="size-5 shrink-0" />
            <span>
              <strong className="font-semibold text-[var(--color-text-primary)]">
                TokenLedger
              </strong>{' '}
              · Deterministic LLM Cost Optimizer
            </span>
          </div>
          <span>
            Calculations run locally · Save &amp; email only when you request a shareable link
          </span>
        </div>
      </footer>
    </div>
  )
}

export default App
