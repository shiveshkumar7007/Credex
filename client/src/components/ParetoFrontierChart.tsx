import { useMemo, useState } from 'react'
import {
  DEFAULT_ENGINE_CONFIG,
  computeParetoFrontierIds,
  getModelTier,
  isTierAcceptable,
  modelPricing,
  type EngineConfig,
  type WorkloadLine,
  calculateEngine,
} from '@credex/shared'

interface ParetoFrontierChartProps {
  line: WorkloadLine
  recommendedModelId: string
  config?: EngineConfig
}

interface PlotPoint {
  modelId: string
  displayName: string
  creator: string
  hostingProvider: string
  tier: 'small' | 'mid' | 'frontier'
  tierNumeric: number
  monthlyCost: number
  contextWindowTokens: number | null
  latencyClass: string | null
  cacheReadPerMillion: number | null
  batchDiscountPercent: number | null
  isCurrent: boolean
  isRecommended: boolean
  isPareto: boolean
}

const CURRENCY = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const TIER_Y_MAP = { small: 1, mid: 2, frontier: 3 } as const

export default function ParetoFrontierChart({
  line,
  recommendedModelId,
  config = DEFAULT_ENGINE_CONFIG,
}: ParetoFrontierChartProps) {
  const points = useMemo<PlotPoint[]>(() => {
    const eligible = modelPricing.filter((model) => {
      if (model.modelId === line.modelId) return true
      if (model.pricingVerified === false && !config.includeUnverified) return false
      if (model.lifecycleStatus === 'deprecated') return false
      if (
        (model.lifecycleStatus === 'phasing-out' ||
          model.lifecycleStatus === 'transition-recommended') &&
        !config.includePhasingOut
      ) {
        return false
      }
      if (
        config.restrictToProviders.length > 0 &&
        !config.restrictToProviders.includes(model.provider)
      ) {
        return false
      }
      if (model.catalog?.capabilities.embedding || model.catalog?.capabilities.reranking) {
        return false
      }
      const tier = getModelTier(model.modelId, line.taskType).tier
      return isTierAcceptable(tier, line.qualityRequirement, line.taskType)
    })

    const evaluated = eligible.map((model) => {
      const tier = getModelTier(model.modelId, line.taskType).tier
      const testLine: WorkloadLine = {
        ...line,
        provider: model.provider,
        modelId: model.modelId,
      }
      const single = calculateEngine([testLine], {
        ...config,
        restrictToProviders: [model.provider],
      })
      const monthlyCost = single.lines[0]?.finalCost ?? 0
      return {
        modelId: model.modelId,
        displayName: model.displayName,
        creator: model.catalog?.creator ?? model.provider,
        hostingProvider: model.catalog?.hostingProvider ?? model.provider,
        tier,
        tierNumeric: TIER_Y_MAP[tier],
        monthlyCost,
        contextWindowTokens: model.catalog?.contextWindowTokens ?? null,
        latencyClass: model.catalog?.capabilities.latencyClass ?? null,
        cacheReadPerMillion: model.promptCache?.readPerMillion ?? null,
        batchDiscountPercent: model.batch ? Math.round(model.batch.discountFraction * 100) : null,
        isCurrent: model.modelId === line.modelId,
        isRecommended: model.modelId === recommendedModelId,
        isPareto: false,
      }
    })

    const paretoIds = computeParetoFrontierIds(
      evaluated.map((item) => ({
        modelId: item.modelId,
        finalCost: item.monthlyCost,
        tier: item.tier,
        latencyClass: (item.latencyClass as 'ultra-low' | 'low' | 'medium' | 'high' | null) ?? null,
      })),
    )

    return evaluated
      .map((item) => ({ ...item, isPareto: paretoIds.has(item.modelId) }))
      .sort((a, b) => a.monthlyCost - b.monthlyCost)
  }, [line, recommendedModelId, config])

  const [selectedId, setSelectedId] = useState<string>(recommendedModelId)
  const selected =
    points.find((p) => p.modelId === selectedId) ?? points.find((p) => p.isRecommended) ?? points[0]

  const width = 660
  const height = 240
  const padL = 78
  const padR = 28
  const padT = 22
  const padB = 42
  const plotW = width - padL - padR
  const plotH = height - padT - padB

  // Log10 scaling keeps $1 and $5,000 candidates simultaneously legible like Artificial Analysis.
  const minCost = Math.max(0.1, ...points.map((p) => Math.max(0.1, p.monthlyCost)).slice(0, 1))
  const logMin = Math.floor(
    Math.log10(Math.max(0.1, Math.min(...points.map((p) => Math.max(0.1, p.monthlyCost))))),
  )
  const logMax = Math.ceil(
    Math.log10(Math.max(10, Math.max(...points.map((p) => Math.max(1, p.monthlyCost))))),
  )
  const safeSpan = Math.max(1, logMax - logMin)

  const xForCost = (cost: number) => {
    const safeCost = Math.max(Math.pow(10, logMin), cost)
    const frac = (Math.log10(safeCost) - logMin) / safeSpan
    return padL + Math.max(0, Math.min(1, frac)) * plotW
  }

  const yForTier = (tierNum: number) => {
    const frac = (tierNum - 0.5) / 3
    return padT + plotH - frac * plotH
  }

  // Deterministic vertical jitter based on modelId hash to avoid overlapping dots at same tier+cost.
  const jitter = (id: string) => {
    let h = 0
    for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) % 17
    return (h - 8) * 1.4
  }

  const frontierLinePoints = useMemo(() => {
    const bestByTier = new Map<number, PlotPoint>()
    for (const p of points) {
      if (!p.isPareto) continue
      const existing = bestByTier.get(p.tierNumeric)
      if (!existing || p.monthlyCost < existing.monthlyCost) {
        bestByTier.set(p.tierNumeric, p)
      }
    }
    return Array.from(bestByTier.values()).sort((a, b) => a.monthlyCost - b.monthlyCost)
  }, [points])

  const xTicks = useMemo(() => {
    const ticks: number[] = []
    for (let exp = logMin; exp <= logMax; exp += 1) {
      ticks.push(Math.pow(10, exp))
    }
    return ticks
  }, [logMin, logMax])

  if (points.length === 0 || minCost < 0) return null

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-[var(--color-text-primary)]">
            Cost vs. quality-tier Pareto frontier
          </h4>
          <p className="text-[11px] text-[var(--color-text-secondary)]">
            Log-scaled monthly cost vs. catalog tier placement (not a measured benchmark score).
            Click any dot to inspect specs.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--color-text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-full border border-[var(--color-text-primary)] bg-[#C8F169]" />
            Recommended
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-full bg-[var(--color-text-primary)]" />
            Current
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-full border-2 border-[#85B832] bg-[var(--color-bg-main)]" />
            Pareto-optimal
          </span>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-[var(--color-border)] bg-white p-3">
        <svg
          role="img"
          aria-label="Pareto frontier scatter plot comparing monthly model cost against catalog quality tier"
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full min-w-[500px]"
        >
          {([1, 2, 3] as const).map((tierNum) => {
            const y = yForTier(tierNum)
            const label = tierNum === 1 ? 'Small' : tierNum === 2 ? 'Mid' : 'Frontier'
            return (
              <g key={tierNum}>
                <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="var(--color-border)" />
                <text
                  x={padL - 10}
                  y={y + 4}
                  textAnchor="end"
                  fill="var(--color-text-secondary)"
                  fontSize="11"
                  fontWeight="600"
                  fontFamily="Inter, sans-serif"
                >
                  {label}
                </text>
              </g>
            )
          })}

          {xTicks.map((val) => {
            const x = xForCost(val)
            return (
              <g key={val}>
                <line
                  x1={x}
                  y1={padT}
                  x2={x}
                  y2={height - padB}
                  stroke="var(--color-bg-tertiary)"
                  strokeDasharray="3 3"
                />
                <text
                  x={x}
                  y={height - 20}
                  textAnchor="middle"
                  fill="var(--color-text-muted)"
                  fontSize="10"
                  fontFamily="Inter, sans-serif"
                >
                  {val < 1 ? `$${val.toFixed(1)}` : `$${Math.round(val).toLocaleString('en-US')}`}
                </text>
              </g>
            )
          })}
          <text
            x={padL + plotW / 2}
            y={height - 4}
            textAnchor="middle"
            fill="#687166"
            fontSize="10"
            fontFamily="Inter, sans-serif"
          >
            Estimated monthly cost (log scale, USD)
          </text>

          {frontierLinePoints.length > 1 ? (
            <polyline
              fill="none"
              stroke="#A8D94D"
              strokeWidth="2"
              strokeDasharray="5 3"
              points={frontierLinePoints
                .map(
                  (p) =>
                    `${xForCost(p.monthlyCost).toFixed(1)},${yForTier(p.tierNumeric).toFixed(1)}`,
                )
                .join(' ')}
            />
          ) : null}

          {points.map((point) => {
            const cx = xForCost(point.monthlyCost)
            const cy = yForTier(point.tierNumeric) + jitter(point.modelId)
            const isSelected = selected?.modelId === point.modelId
            const fill = point.isRecommended
              ? '#C8F169'
              : point.isCurrent
                ? 'var(--color-text-primary)'
                : point.isPareto
                  ? 'var(--color-bg-main)'
                  : 'var(--color-border-strong)'
            const stroke =
              point.isRecommended || isSelected
                ? 'var(--color-text-primary)'
                : point.isPareto
                  ? '#85B832'
                  : 'var(--color-text-muted)'
            return (
              <g
                key={point.modelId}
                role="button"
                tabIndex={0}
                aria-label={`${point.displayName}: ${CURRENCY.format(point.monthlyCost)}/mo, ${point.tier} tier`}
                onClick={() => setSelectedId(point.modelId)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    setSelectedId(point.modelId)
                  }
                }}
                className="cursor-pointer outline-none"
              >
                <circle
                  cx={cx}
                  cy={cy}
                  r={point.isRecommended || point.isCurrent || isSelected ? 7.5 : 5.5}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isSelected ? 2.5 : 1.75}
                />
              </g>
            )
          })}
        </svg>
      </div>

      {selected ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-secondary)] px-4 py-2.5 text-xs">
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <strong className="text-[var(--color-text-primary)]">{selected.displayName}</strong>
              <span className="tl-badge uppercase">{selected.tier}</span>
              {selected.isPareto ? <span className="tl-badge tl-badge-lime">Pareto</span> : null}
              {selected.isCurrent ? <span className="tl-badge">Current</span> : null}
            </div>
            <p className="text-[11px] text-[var(--color-text-secondary)]">
              {selected.creator} → {selected.hostingProvider}
              {selected.contextWindowTokens
                ? ` · ${Math.round(selected.contextWindowTokens / 1000)}K ctx`
                : ''}
              {selected.latencyClass ? ` · latency: ${selected.latencyClass}` : ''}
              {selected.cacheReadPerMillion !== null
                ? ` · cache read $${selected.cacheReadPerMillion}/1M`
                : ' · caching n/a'}
              {selected.batchDiscountPercent !== null
                ? ` · batch ${selected.batchDiscountPercent}% off`
                : ''}
            </p>
          </div>
          <div className="text-right tabular-nums">
            <p className="text-sm font-semibold text-[var(--color-text-primary)]">
              {CURRENCY.format(selected.monthlyCost)}/mo
            </p>
          </div>
        </div>
      ) : null}
    </div>
  )
}
