import { useState } from 'react'
import { DEFAULT_ENGINE_CONFIG, calculateEngine } from '@credex/shared'
import type { EngineResult, Provider } from '@credex/shared'
import WorkloadForm, { type WorkloadFormSubmitPayload } from './components/WorkloadForm'
import { loadPersistedWorkloadState } from './lib/storage'

function computeResultFromPayload(payload: WorkloadFormSubmitPayload): EngineResult {
  const distinctProviders: Provider[] = payload.onlyCurrentProvider
    ? Array.from(new Set(payload.lines.map((line) => line.provider)))
    : []

  return calculateEngine(payload.lines, {
    ...DEFAULT_ENGINE_CONFIG,
    restrictToProviders: distinctProviders,
  })
}

function getInitialResult(): EngineResult | null {
  const saved = loadPersistedWorkloadState()
  if (!saved) return null
  try {
    return computeResultFromPayload(saved)
  } catch {
    return null
  }
}

function App() {
  const [result, setResult] = useState<EngineResult | null>(getInitialResult)

  function handleCalculate(payload: WorkloadFormSubmitPayload): void {
    setResult(computeResultFromPayload(payload))
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-4 py-8 sm:px-8">
        <header
          className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5"
          aria-label="Credex"
        >
          <div className="flex items-center gap-3">
            <span
              className="grid size-10 place-items-center rounded-xl bg-cyan-300 font-bold text-slate-950"
              aria-hidden="true"
            >
              C
            </span>
            <div>
              <span className="text-lg font-semibold tracking-tight text-slate-100">Credex</span>
              <p className="text-xs text-slate-400">Deterministic LLM Cost Optimizer</p>
            </div>
          </div>
          <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-xs text-slate-300">
            Pricing catalog checked 2026-12-17
          </span>
        </header>

        <main className="flex-1 space-y-10 py-10">
          <section className="max-w-3xl space-y-3">
            <h1 className="text-3xl font-semibold tracking-tight text-slate-100 sm:text-5xl">
              Estimate real LLM API savings
            </h1>
            <p className="text-base leading-7 text-slate-300 sm:text-lg">
              Enter up to 20 production workloads to model marginal savings across model downgrades,
              prompt caching, batch pricing, easy-request routing, and committed capacity.
            </p>
          </section>

          <section aria-labelledby="workload-heading" className="space-y-4">
            <h2 id="workload-heading" className="text-xl font-semibold text-slate-100">
              Your workloads
            </h2>
            <WorkloadForm onCalculate={handleCalculate} />
          </section>

          {result ? (
            <section
              aria-live="polite"
              className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5"
            >
              <p className="text-sm text-slate-300">
                Current monthly spend:{' '}
                <strong className="text-slate-100">
                  ${result.totals.currentMonthly.toFixed(2)}
                </strong>{' '}
                · Optimised:{' '}
                <strong className="text-cyan-300">
                  ${result.totals.optimisedMonthly.toFixed(2)}
                </strong>
              </p>
            </section>
          ) : null}
        </main>

        <footer className="border-t border-slate-800 pt-5 text-sm text-slate-300">
          Credex · Early development · Deterministic engine runs locally in browser
        </footer>
      </div>
    </div>
  )
}

export default App
