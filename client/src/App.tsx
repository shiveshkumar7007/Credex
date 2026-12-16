function App() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-6 py-8 sm:px-10">
        <header className="flex items-center gap-3" aria-label="Credex">
          <span className="grid size-10 place-items-center rounded-xl bg-cyan-300 font-bold text-slate-950">
            C
          </span>
          <span className="text-lg font-semibold tracking-tight">Credex</span>
        </header>

        <main className="flex flex-1 items-center py-20">
          <div className="max-w-3xl">
            <p className="mb-5 text-sm font-semibold uppercase tracking-[0.2em] text-cyan-300">
              Foundation · Engine &amp; database ready
            </p>
            <h1 className="text-5xl font-semibold tracking-tight sm:text-7xl">
              LLM cost optimizer
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-300">
              A work in progress for understanding model spend. Workload analysis and savings
              estimates are not available yet.
            </p>

            <div className="mt-10 inline-flex flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl border border-slate-800 bg-slate-900/70 px-5 py-4 text-sm">
              <span className="inline-flex items-center gap-2 font-medium text-emerald-300">
                <span className="size-2 rounded-full bg-emerald-300" aria-hidden="true" />
                API foundation ready
              </span>
              <span className="text-slate-300">No workload data is collected on this page.</span>
            </div>
          </div>
        </main>

        <footer className="border-t border-slate-800 pt-5 text-sm text-slate-300">
          Credex · Early development
        </footer>
      </div>
    </div>
  )
}

export default App
