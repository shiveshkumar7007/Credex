import { useMemo, useState } from 'react'
import {
  DEFAULT_ENGINE_CONFIG,
  RESEARCH_CITATIONS,
  analyzeFineTuningPayback,
  analyzeMultiTurnAndAgenticCost,
  analyzeRouterVsCascade,
  analyzeSelfHostingBreakEven,
  modelPricing,
  type EngineResult,
  type WorkloadLine,
} from '@credex/shared'

interface ResearchLabProps {
  workload: WorkloadLine[]
  result: EngineResult
}

type LabTab = 'router-cascade' | 'multi-turn' | 'self-host' | 'fine-tune' | 'citations'

const CURRENCY = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const CURRENCY_SHORT = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

export default function ResearchLab({ workload, result }: ResearchLabProps) {
  const [activeTab, setActiveTab] = useState<LabTab>('router-cascade')

  const primaryLine = workload[0]
  const primaryResult = result.lines[0]
  const primaryModel = modelPricing.find((m) => m.modelId === primaryLine?.modelId)

  const totalMonthlyTokens = useMemo(
    () =>
      workload.reduce(
        (sum, line) =>
          sum + line.requestsPerMonth * (line.averageInputTokens + line.averageOutputTokens),
        0,
      ),
    [workload],
  )

  const blendedCurrentPerMillion = useMemo(() => {
    if (totalMonthlyTokens <= 0) return 2
    return Number((result.totals.currentMonthly / (totalMonthlyTokens / 1_000_000)).toFixed(4))
  }, [result.totals.currentMonthly, totalMonthlyTokens])

  // Tab 1: Router vs Cascade (FrugalGPT / RouteLLM / AutoMix)
  const [routerSmallSharePct, setRouterSmallSharePct] = useState(70)
  const [cascadeEscPct, setCascadeEscPct] = useState(35)
  const [routerOverhead, setRouterOverhead] = useState(0.2)
  const [verifierOverhead, setVerifierOverhead] = useState(0.5)

  const frontierPerReq = useMemo(() => {
    if (!primaryLine || !primaryResult || primaryLine.requestsPerMonth === 0) return 0.01
    return Math.max(0.0001, primaryResult.currentCost / primaryLine.requestsPerMonth)
  }, [primaryLine, primaryResult])

  const smallPerReq = useMemo(() => {
    if (!primaryLine || !primaryResult || primaryLine.requestsPerMonth === 0) return 0.0005
    return Math.max(
      0.00001,
      Math.min(frontierPerReq * 0.9, primaryResult.finalCost / primaryLine.requestsPerMonth),
    )
  }, [primaryLine, primaryResult, frontierPerReq])

  const routerVsCascade = useMemo(
    () =>
      analyzeRouterVsCascade({
        monthlyRequests: primaryLine?.requestsPerMonth ?? 40_000,
        frontierCostPerRequest: frontierPerReq,
        smallCostPerRequest: smallPerReq,
        routerSmallShare: routerSmallSharePct / 100,
        cascadeEscalationRate: cascadeEscPct / 100,
        routerOverheadPer1kReqUsd: routerOverhead,
        verifierOverheadPer1kReqUsd: verifierOverhead,
      }),
    [
      primaryLine?.requestsPerMonth,
      frontierPerReq,
      smallPerReq,
      routerSmallSharePct,
      cascadeEscPct,
      routerOverhead,
      verifierOverhead,
    ],
  )

  // Tab 2: Multi-Turn O(N^2) + Agentic Loops + Reasoning Multiplier
  const [turns, setTurns] = useState(12)
  const [retryPct, setRetryPct] = useState(15)
  const [reasoningMult, setReasoningMult] = useState(2)
  const [budgetCapPct, setBudgetCapPct] = useState(60)

  const multiTurn = useMemo(() => {
    const inRate = primaryModel?.standard.inputPerMillion ?? 2
    const cacheRate = primaryModel?.promptCache?.readPerMillion ?? inRate * 0.1
    const outRate = primaryModel?.standard.outputPerMillion ?? 10
    const convos = Math.max(100, Math.round((primaryLine?.requestsPerMonth ?? 40_000) / turns))
    return analyzeMultiTurnAndAgenticCost({
      conversationsPerMonth: convos,
      turns,
      staticPrefixTokens: Math.round(
        (primaryLine?.averageInputTokens ?? 1200) * (primaryLine?.repeatedPrefixShare ?? 0.5),
      ),
      avgUserTokensPerTurn: 180,
      avgAssistantTokensPerTurn: Math.max(50, primaryLine?.averageOutputTokens ?? 250),
      inputPerMillion: inRate,
      cacheReadPerMillion: cacheRate,
      outputPerMillion: outRate,
      retryProbability: retryPct / 100,
      maxRetries: 2,
      reasoningMultiplier: reasoningMult,
      reasoningBudgetCapFactor: budgetCapPct / 100,
    })
  }, [primaryLine, primaryModel, turns, retryPct, reasoningMult, budgetCapPct])

  // Tab 3: Self-Host GPU (vLLM / H100) vs API
  const [gpuCount, setGpuCount] = useState(8)
  const [gpuHourly, setGpuHourly] = useState(3)
  const [utilizationPct, setUtilizationPct] = useState(35)
  const [sustainedTps, setSustainedTps] = useState(2500)

  const selfHost = useMemo(
    () =>
      analyzeSelfHostingBreakEven({
        gpuCount,
        hourlyRatePerGpuUsd: gpuHourly,
        mlopsOverheadFraction: 0.15,
        sustainedTokensPerSecond: sustainedTps,
        utilizationFraction: utilizationPct / 100,
        monthlyWorkloadTokens: totalMonthlyTokens,
        blendedApiPerMillionUsd: Math.max(0.05, blendedCurrentPerMillion),
      }),
    [
      gpuCount,
      gpuHourly,
      sustainedTps,
      utilizationPct,
      totalMonthlyTokens,
      blendedCurrentPerMillion,
    ],
  )

  // Tab 4: Fine-Tuning / Distillation Payback
  const [upfrontCost, setUpfrontCost] = useState(6000)
  const [ftRate, setFtRate] = useState(0.4)
  const [promptCompressPct, setPromptCompressPct] = useState(35)
  const [ftMaint, setFtMaint] = useState(250)

  const fineTune = useMemo(
    () =>
      analyzeFineTuningPayback({
        upfrontTrainingCostUsd: upfrontCost,
        monthlyTokensMillions: Math.max(1, totalMonthlyTokens / 1_000_000),
        apiBlendedPerMillionUsd: Math.max(0.1, blendedCurrentPerMillion),
        fineTunedBlendedPerMillionUsd: ftRate,
        promptCompressionFraction: promptCompressPct / 100,
        monthlyMaintenanceUsd: ftMaint,
      }),
    [upfrontCost, totalMonthlyTokens, blendedCurrentPerMillion, ftRate, promptCompressPct, ftMaint],
  )

  const tabs: ReadonlyArray<{ id: LabTab; label: string }> = [
    { id: 'router-cascade', label: 'Router vs. Cascade' },
    { id: 'multi-turn', label: 'Multi-Turn & Agentic' },
    { id: 'self-host', label: 'Self-Host GPU vs. API' },
    { id: 'fine-tune', label: 'Fine-Tune Payback' },
    { id: 'citations', label: `Papers & Sources (${RESEARCH_CITATIONS.length})` },
  ]

  const maxCurveUsd = Math.max(1, ...multiTurn.curve.map((pt) => pt.uncachedMonthlyUsd))

  return (
    <section aria-labelledby="research-lab-heading" className="tl-card space-y-5 p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--color-border)] pb-3.5">
        <div>
          <h3
            id="research-lab-heading"
            className="text-base font-semibold tracking-tight text-[var(--color-text-primary)]"
          >
            Research Lab — architecture &amp; paper-backed simulators
          </h3>
          <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
            Interactive economics grounded in FrugalGPT, RouteLLM, AutoMix, Prompt Cache,
            RadixAttention, TALE, s1, and FinOps for AI. All parameters are editable assumptions.
          </p>
        </div>
        <span className="tl-badge tl-badge-lime">
          {RESEARCH_CITATIONS.length} cited papers &amp; frameworks
        </span>
      </div>

      <div
        role="tablist"
        aria-label="Research Lab simulators"
        className="flex flex-wrap gap-1.5 border-b border-[var(--color-border)] pb-3"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? 'border-[var(--color-lime-strong)] bg-[var(--color-lime-pale)] text-[var(--color-text-primary)]'
                  : 'border-[var(--color-border)] bg-white text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-secondary)]'
              }`}
            >
              {tab.label}
            </button>
          )
        })}
      </div>

      {activeTab === 'router-cascade' ? (
        <div role="tabpanel" className="space-y-4 text-xs">
          <p className="text-[var(--color-text-secondary)]">
            Per <strong>FrugalGPT</strong> (arXiv:2305.05176), <strong>RouteLLM</strong>{' '}
            (arXiv:2406.18665), and <strong>AutoMix</strong> (arXiv:2310.12963): binary routing
            calls one model per request, while sequential cascading calls the small model{' '}
            <em>first</em> and double-pays whenever it escalates.
          </p>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="space-y-1">
              <span className="font-medium text-[var(--color-text-primary)]">
                Router → small share ({routerSmallSharePct}%)
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={routerSmallSharePct}
                onChange={(e) => setRouterSmallSharePct(Number(e.target.value))}
                className="w-full accent-[#192019]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-[var(--color-text-primary)]">
                Cascade escalation rate ({cascadeEscPct}%)
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={cascadeEscPct}
                onChange={(e) => setCascadeEscPct(Number(e.target.value))}
                className="w-full accent-[#192019]"
              />
            </label>
            <label className="space-y-1">
              <span className="block font-medium text-[var(--color-text-primary)]">
                Router overhead ($/1k req)
              </span>
              <input
                type="number"
                min={0}
                step={0.1}
                value={routerOverhead}
                onChange={(e) => setRouterOverhead(Number(e.target.value) || 0)}
                className="tl-input min-h-[32px] py-1 text-xs tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="block font-medium text-[var(--color-text-primary)]">
                Cascade verifier ($/1k req)
              </span>
              <input
                type="number"
                min={0}
                step={0.1}
                value={verifierOverhead}
                onChange={(e) => setVerifierOverhead(Number(e.target.value) || 0)}
                className="tl-input min-h-[32px] py-1 text-xs tabular-nums"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-3">
              <p className="text-[var(--color-text-secondary)]">Direct frontier</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-[var(--color-text-primary)]">
                {CURRENCY.format(routerVsCascade.directFrontierMonthly)}
              </p>
            </div>
            <div
              className={`rounded-lg border p-3 ${
                routerVsCascade.winner === 'router'
                  ? 'border-[var(--color-lime-strong)] bg-[var(--color-lime-pale)]'
                  : 'border-[var(--color-border)] bg-white'
              }`}
            >
              <p className="text-[var(--color-text-secondary)]">Binary router</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-[var(--color-text-primary)]">
                {CURRENCY.format(routerVsCascade.routerMonthly)}
              </p>
            </div>
            <div
              className={`rounded-lg border p-3 ${
                routerVsCascade.winner === 'cascade'
                  ? 'border-[var(--color-lime-strong)] bg-[var(--color-lime-pale)]'
                  : 'border-[var(--color-border)] bg-white'
              }`}
            >
              <p className="text-[var(--color-text-secondary)]">Sequential cascade</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-[var(--color-text-primary)]">
                {CURRENCY.format(routerVsCascade.cascadeMonthly)}
              </p>
            </div>
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-3">
              <p className="text-[var(--color-text-secondary)]">Cascade ceiling (e*)</p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-[var(--color-text-primary)]">
                {routerVsCascade.breakEvenEscalationRate === null
                  ? 'n/a'
                  : `${(routerVsCascade.breakEvenEscalationRate * 100).toFixed(1)}%`}
              </p>
            </div>
          </div>

          <p className="rounded-md border border-[var(--color-border)] bg-[var(--color-bg-secondary)] px-3.5 py-2 text-[var(--color-text-primary)]">
            {routerVsCascade.explanation}
          </p>
        </div>
      ) : null}

      {activeTab === 'multi-turn' ? (
        <div role="tabpanel" className="space-y-4 text-xs">
          <p className="text-[var(--color-text-secondary)]">
            Models closed-form <strong>O(N²) multi-turn context growth</strong> (Prompt Cache /
            SGLang RadixAttention), bounded geometric retries, and{' '}
            <strong>hidden reasoning token multipliers</strong> (TALE / s1 budget forcing).
          </p>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="space-y-1">
              <span className="font-medium text-[var(--color-text-primary)]">
                Turns / session ({turns})
              </span>
              <input
                type="range"
                min={2}
                max={40}
                value={turns}
                onChange={(e) => setTurns(Number(e.target.value))}
                className="w-full accent-[#192019]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-[var(--color-text-primary)]">
                Retry probability ({retryPct}%)
              </span>
              <input
                type="range"
                min={0}
                max={60}
                value={retryPct}
                onChange={(e) => setRetryPct(Number(e.target.value))}
                className="w-full accent-[#192019]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-[var(--color-text-primary)]">
                Reasoning multiplier ({reasoningMult}×)
              </span>
              <input
                type="range"
                min={1}
                max={10}
                value={reasoningMult}
                onChange={(e) => setReasoningMult(Number(e.target.value))}
                className="w-full accent-[#192019]"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-[var(--color-text-primary)]">
                Budget cap ({budgetCapPct}% of thinking)
              </span>
              <input
                type="range"
                min={10}
                max={100}
                value={budgetCapPct}
                onChange={(e) => setBudgetCapPct(Number(e.target.value))}
                className="w-full accent-[#192019]"
              />
            </label>
          </div>

          <div className="overflow-x-auto rounded-lg border border-[var(--color-border)] bg-white p-3">
            <svg
              role="img"
              aria-label="Multi-turn cumulative input cost comparing uncached quadratic growth to prefix-cached growth"
              viewBox="0 0 600 175"
              className="h-auto w-full min-w-[440px]"
            >
              {[0, 0.5, 1].map((frac) => {
                const y = 16 + 124 - frac * 124
                return (
                  <g key={frac}>
                    <line x1={62} y1={y} x2={580} y2={y} stroke="var(--color-border)" />
                    <text
                      x={54}
                      y={y + 4}
                      textAnchor="end"
                      fontSize="10"
                      fill="var(--color-text-muted)"
                    >
                      {CURRENCY_SHORT.format(maxCurveUsd * frac)}
                    </text>
                  </g>
                )
              })}
              <polyline
                fill="none"
                stroke="var(--color-text-primary)"
                strokeWidth="2"
                points={multiTurn.curve
                  .map((pt, i) => {
                    const x = 62 + (i / Math.max(1, multiTurn.curve.length - 1)) * 518
                    const y = 140 - (pt.uncachedMonthlyUsd / maxCurveUsd) * 124
                    return `${x.toFixed(1)},${y.toFixed(1)}`
                  })
                  .join(' ')}
              />
              <polyline
                fill="none"
                stroke="#A8D94D"
                strokeWidth="2.5"
                points={multiTurn.curve
                  .map((pt, i) => {
                    const x = 62 + (i / Math.max(1, multiTurn.curve.length - 1)) * 518
                    const y = 140 - (pt.cachedMonthlyUsd / maxCurveUsd) * 124
                    return `${x.toFixed(1)},${y.toFixed(1)}`
                  })
                  .join(' ')}
              />
              {multiTurn.curve.map((pt, i) => {
                const x = 62 + (i / Math.max(1, multiTurn.curve.length - 1)) * 518
                return (
                  <text
                    key={pt.turn}
                    x={x}
                    y={162}
                    textAnchor="middle"
                    fontSize="10"
                    fill="var(--color-text-secondary)"
                  >
                    Turn {pt.turn}
                  </text>
                )
              })}
            </svg>
          </div>

          <div className="grid gap-3 sm:grid-cols-4 tabular-nums">
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-3">
              <p className="text-[var(--color-text-secondary)]">Uncached O(N²)</p>
              <p className="mt-1 text-base font-semibold text-[var(--color-text-primary)]">
                {CURRENCY.format(multiTurn.uncachedMonthlyUsd)}/mo
              </p>
              <p className="text-[10px] text-[var(--color-text-secondary)]">
                {multiTurn.quadraticOverheadRatio}× vs naive linear
              </p>
            </div>
            <div className="rounded-lg border border-[var(--color-lime-strong)] bg-[var(--color-lime-pale)] p-3">
              <p className="text-[var(--color-text-secondary)]">Prefix-cached</p>
              <p className="mt-1 text-base font-semibold text-[var(--color-text-primary)]">
                {CURRENCY.format(multiTurn.prefixCachedMonthlyUsd)}/mo
              </p>
              <p className="text-[10px] text-[var(--color-lime-ink)]">
                Saves {CURRENCY.format(multiTurn.cachingSavingsMonthlyUsd)}/mo
              </p>
            </div>
            <div className="rounded-lg border border-[var(--color-border)] bg-white p-3">
              <p className="text-[var(--color-text-secondary)]">Retry overhead</p>
              <p className="mt-1 text-base font-semibold text-[var(--color-text-primary)]">
                {CURRENCY.format(multiTurn.retryOverheadMonthlyUsd)}/mo
              </p>
              <p className="text-[10px] text-[var(--color-text-secondary)]">
                {multiTurn.expectedAttemptsPerTurn}× calls/turn
              </p>
            </div>
            <div className="rounded-lg border border-[var(--color-border)] bg-white p-3">
              <p className="text-[var(--color-text-secondary)]">With TALE budget cap</p>
              <p className="mt-1 text-base font-semibold text-[var(--color-text-primary)]">
                {CURRENCY.format(multiTurn.budgetCappedMonthlyUsd)}/mo
              </p>
              <p className="text-[10px] text-[var(--color-text-secondary)]">
                Thinking overhead: {CURRENCY.format(multiTurn.reasoningOverheadMonthlyUsd)}
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {activeTab === 'self-host' ? (
        <div role="tabpanel" className="space-y-4 text-xs">
          <p className="text-[var(--color-text-secondary)]">
            APIs charge per token; dedicated GPUs (e.g. vLLM on H100 nodes) charge per hour. Low
            utilization creates an idle-GPU <strong>Utilization Tax (1 / U)</strong>.
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="space-y-1">
              <span className="block font-medium text-[var(--color-text-primary)]">GPU count</span>
              <input
                type="number"
                min={1}
                max={128}
                value={gpuCount}
                onChange={(e) => setGpuCount(Number(e.target.value) || 1)}
                className="tl-input min-h-[32px] py-1 text-xs tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="block font-medium text-[var(--color-text-primary)]">
                Hourly rate / GPU ($)
              </span>
              <input
                type="number"
                min={0.1}
                step={0.25}
                value={gpuHourly}
                onChange={(e) => setGpuHourly(Number(e.target.value) || 0.5)}
                className="tl-input min-h-[32px] py-1 text-xs tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="block font-medium text-[var(--color-text-primary)]">
                Sustained tok/s
              </span>
              <input
                type="number"
                min={50}
                step={100}
                value={sustainedTps}
                onChange={(e) => setSustainedTps(Number(e.target.value) || 500)}
                className="tl-input min-h-[32px] py-1 text-xs tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="font-medium text-[var(--color-text-primary)]">
                Utilization ({utilizationPct}%)
              </span>
              <input
                type="range"
                min={5}
                max={95}
                value={utilizationPct}
                onChange={(e) => setUtilizationPct(Number(e.target.value))}
                className="w-full accent-[#192019]"
              />
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 tabular-nums">
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-3">
              <p className="text-[var(--color-text-secondary)]">Fully-loaded GPU + 15% ops</p>
              <p className="mt-1 text-lg font-semibold text-[var(--color-text-primary)]">
                {CURRENCY.format(selfHost.monthlyFullyLoadedCostUsd)}/mo
              </p>
            </div>
            <div className="rounded-lg border border-[var(--color-border)] bg-white p-3">
              <p className="text-[var(--color-text-secondary)]">Effective $/1M tokens</p>
              <p className="mt-1 text-lg font-semibold text-[var(--color-text-primary)]">
                ${selfHost.effectiveSelfHostedPerMillionUsd?.toFixed(2) ?? 'n/a'}
              </p>
              <p className="text-[10px] text-[var(--color-text-secondary)]">
                Utilization tax: {selfHost.utilizationPenaltyMultiple}×
              </p>
            </div>
            <div className="rounded-lg border border-[var(--color-lime-strong)] bg-[var(--color-lime-pale)] p-3">
              <p className="text-[var(--color-text-secondary)]">Break-even volume</p>
              <p className="mt-1 text-lg font-semibold text-[var(--color-text-primary)]">
                {selfHost.breakEvenTokensPerMonth
                  ? `${(selfHost.breakEvenTokensPerMonth / 1_000_000_000).toFixed(2)}B/mo`
                  : 'n/a'}
              </p>
            </div>
          </div>
          <p className="rounded-md border border-[var(--color-border)] bg-[var(--color-bg-secondary)] px-3.5 py-2 text-[var(--color-text-primary)]">
            {selfHost.explanation}
          </p>
        </div>
      ) : null}

      {activeTab === 'fine-tune' ? (
        <div role="tabpanel" className="space-y-4 text-xs">
          <p className="text-[var(--color-text-secondary)]">
            Distillation and LoRA fine-tuning bake long instructions into weights, trading upfront
            training/dataset cost for lower per-token inference. Assumes{' '}
            {DEFAULT_ENGINE_CONFIG.cacheHitRate * 100}% default cache reference elsewhere.
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="space-y-1">
              <span className="block font-medium text-[var(--color-text-primary)]">
                Upfront training ($)
              </span>
              <input
                type="number"
                min={0}
                step={500}
                value={upfrontCost}
                onChange={(e) => setUpfrontCost(Number(e.target.value) || 0)}
                className="tl-input min-h-[32px] py-1 text-xs tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="block font-medium text-[var(--color-text-primary)]">
                Student rate ($/1M)
              </span>
              <input
                type="number"
                min={0.01}
                step={0.05}
                value={ftRate}
                onChange={(e) => setFtRate(Number(e.target.value) || 0.1)}
                className="tl-input min-h-[32px] py-1 text-xs tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="block font-medium text-[var(--color-text-primary)]">
                Prompt shortening ({promptCompressPct}%)
              </span>
              <input
                type="range"
                min={0}
                max={75}
                value={promptCompressPct}
                onChange={(e) => setPromptCompressPct(Number(e.target.value))}
                className="w-full accent-[#192019]"
              />
            </label>
            <label className="space-y-1">
              <span className="block font-medium text-[var(--color-text-primary)]">
                Maintenance ($/mo)
              </span>
              <input
                type="number"
                min={0}
                step={50}
                value={ftMaint}
                onChange={(e) => setFtMaint(Number(e.target.value) || 0)}
                className="tl-input min-h-[32px] py-1 text-xs tabular-nums"
              />
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 tabular-nums">
            <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-3">
              <p className="text-[var(--color-text-secondary)]">Monthly net saving</p>
              <p className="mt-1 text-lg font-semibold text-[var(--color-text-primary)]">
                {CURRENCY.format(fineTune.monthlyNetSavingUsd)}/mo
              </p>
            </div>
            <div
              className={`rounded-lg border p-3 ${
                fineTune.viableWithinSixMonths
                  ? 'border-[var(--color-lime-strong)] bg-[var(--color-lime-pale)]'
                  : 'border-[var(--color-warning-border)] bg-[var(--color-warning-bg)]'
              }`}
            >
              <p className="text-[var(--color-text-secondary)]">Payback period</p>
              <p className="mt-1 text-lg font-semibold text-[var(--color-text-primary)]">
                {fineTune.paybackMonths === null ? 'Never' : `${fineTune.paybackMonths} mo`}
              </p>
            </div>
            <div className="rounded-lg border border-[var(--color-border)] bg-white p-3">
              <p className="text-[var(--color-text-secondary)]">Fine-tuned run-rate</p>
              <p className="mt-1 text-lg font-semibold text-[var(--color-text-primary)]">
                {CURRENCY.format(fineTune.monthlyFineTunedCostUsd)}/mo
              </p>
            </div>
          </div>
          <p className="rounded-md border border-[var(--color-border)] bg-[var(--color-bg-secondary)] px-3.5 py-2 text-[var(--color-text-primary)]">
            {fineTune.explanation}
          </p>
        </div>
      ) : null}

      {activeTab === 'citations' ? (
        <div role="tabpanel" className="grid gap-2.5 sm:grid-cols-2">
          {RESEARCH_CITATIONS.map((cite) => (
            <article
              key={cite.id}
              className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-secondary)] p-3.5 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <a
                  href={cite.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[var(--color-text-primary)] underline decoration-[var(--color-lime-strong)] underline-offset-2"
                >
                  {cite.shortName} ({cite.year})
                </a>
                <span className="tl-badge uppercase">{cite.topic}</span>
              </div>
              <p className="mt-1 text-[11px] font-medium text-[var(--color-text-primary)]">
                {cite.title}
              </p>
              <p className="mt-0.5 text-[10px] text-[var(--color-text-secondary)]">
                {cite.authors} · {cite.venue}
              </p>
              <p className="mt-1.5 text-[11px] text-[var(--color-text-secondary)]">
                {cite.keyFinding}
              </p>
              <p className="mt-1 text-[10px] text-[var(--color-lime-ink)]">
                <strong>Integrated:</strong> {cite.integratedIn}
              </p>
              <p className="mt-0.5 text-[10px] text-[var(--color-text-muted)]">
                Caveat: {cite.caveat}
              </p>
            </article>
          ))}
        </div>
      ) : null}
    </section>
  )
}
