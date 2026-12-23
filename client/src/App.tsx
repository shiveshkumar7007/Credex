import { useEffect, useState } from 'react'
import { DEFAULT_ENGINE_CONFIG, calculateEngine } from '@credex/shared'
import type { EngineResult, Provider, PublicReportResponse, WorkloadLine } from '@credex/shared'
import IntakeBox from './components/IntakeBox'
import ResultsView from './components/ResultsView'
import WorkloadForm, { type WorkloadFormSubmitPayload } from './components/WorkloadForm'
import { fetchPublicConfig, fetchPublicReport } from './lib/api'
import { loadPersistedWorkloadState } from './lib/storage'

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

function App() {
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
  const [intakeLoad, setIntakeLoad] = useState<{ version: number; lines: WorkloadLine[] } | null>(
    null,
  )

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
  }

  function handleIntakeExtracted(extractedLines: WorkloadLine[]): void {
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
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-4 py-8 sm:px-8">
        <header
          className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5"
          aria-label="TokenLedger"
        >
          <div className="flex items-center gap-3">
            <span
              className="grid size-10 place-items-center rounded-xl bg-cyan-300 font-bold text-slate-950"
              aria-hidden="true"
            >
              T
            </span>
            <div>
              <span className="text-lg font-semibold tracking-tight text-slate-100">
                TokenLedger
              </span>
              <p className="text-xs text-slate-400">Deterministic LLM Cost Optimizer</p>
            </div>
          </div>
          <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-xs text-slate-300">
            Pricing catalog checked 2026-12-17
          </span>
        </header>

        <main className="flex-1 space-y-10 py-10">
          {sharedReportId ? (
            <>
              {sharedLoading ? (
                <p role="status" className="text-sm text-slate-300">
                  Loading shared report...
                </p>
              ) : sharedError ? (
                <div
                  role="alert"
                  className="space-y-4 rounded-2xl border border-rose-500/50 bg-rose-950/40 p-6"
                >
                  <h1 className="text-xl font-semibold text-rose-100">Shared report unavailable</h1>
                  <p className="text-sm text-rose-200">{sharedError}</p>
                  <button
                    type="button"
                    onClick={handleRunYourOwn}
                    className="rounded-lg bg-cyan-300 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-200"
                  >
                    Run your own workload
                  </button>
                </div>
              ) : sharedReport ? (
                <ResultsView
                  result={sharedReport.result}
                  workload={sharedReport.workload}
                  sharedReportId={sharedReport.id}
                  onRunYourOwn={handleRunYourOwn}
                />
              ) : null}
            </>
          ) : (
            <>
              <section className="max-w-3xl space-y-3">
                <h1 className="text-3xl font-semibold tracking-tight text-slate-100 sm:text-5xl">
                  Estimate real LLM API savings
                </h1>
                <p className="text-base leading-7 text-slate-300 sm:text-lg">
                  Enter up to 20 production workloads to model marginal savings across model
                  downgrades, prompt caching, batch pricing, easy-request routing, and committed
                  capacity.
                </p>
              </section>

              <IntakeBox onExtracted={(extracted) => handleIntakeExtracted(extracted)} />

              <section aria-labelledby="workload-heading" className="space-y-4">
                <h2 id="workload-heading" className="text-xl font-semibold text-slate-100">
                  Your workloads
                </h2>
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
                <ResultsView
                  result={result}
                  onlyCurrentProvider={onlyCurrentProvider}
                  workload={lines ?? undefined}
                  restrictToProviders={restrictToProviders}
                  bookingUrl={bookingUrl}
                />
              ) : null}
            </>
          )}
        </main>

        <footer className="border-t border-slate-800 pt-5 text-sm text-slate-300">
          TokenLedger · Deterministic LLM Cost Optimizer · Runs locally in your browser; save only
          when sharing
        </footer>
      </div>
    </div>
  )
}

export default App
