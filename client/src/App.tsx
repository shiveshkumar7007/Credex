import { useState } from 'react'
import { DEFAULT_ENGINE_CONFIG, calculateEngine } from '@credex/shared'
import type { EngineResult, Provider } from '@credex/shared'
import ResultsView from './components/ResultsView'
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

function getInitialComputation(): {
  result: EngineResult | null
  onlyCurrentProvider: boolean
} {
  const saved = loadPersistedWorkloadState()
  if (!saved) return { result: null, onlyCurrentProvider: false }
  try {
    return {
      result: computeResultFromPayload(saved),
      onlyCurrentProvider: saved.onlyCurrentProvider,
    }
  } catch {
    return { result: null, onlyCurrentProvider: false }
  }
}

function App() {
  const [initial] = useState(getInitialComputation)
  const [result, setResult] = useState<EngineResult | null>(initial.result)
  const [onlyCurrentProvider, setOnlyCurrentProvider] = useState<boolean>(
    initial.onlyCurrentProvider,
  )

  function handleCalculate(payload: WorkloadFormSubmitPayload): void {
    setResult(computeResultFromPayload(payload))
    setOnlyCurrentProvider(payload.onlyCurrentProvider)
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
            <WorkloadForm
              onCalculate={handleCalculate}
              onReset={() => {
                setResult(null)
                setOnlyCurrentProvider(false)
              }}
            />
          </section>

          {result ? (
            <ResultsView result={result} onlyCurrentProvider={onlyCurrentProvider} />
          ) : null}
        </main>

        <footer className="border-t border-slate-800 pt-5 text-sm text-slate-300">
          TokenLedger · Deterministic LLM Cost Optimizer · Runs locally in your browser
        </footer>
      </div>
    </div>
  )
}

export default App
