import type { LeverSavings } from '@credex/shared'

interface LeverChartProps {
  perLever: LeverSavings
  totalMonthlySavings: number
}

interface LeverEntry {
  key: keyof LeverSavings
  label: string
  description: string
  amount: number
  isMeterline: boolean
}

const CURRENCY = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export default function LeverChart({ perLever, totalMonthlySavings }: LeverChartProps) {
  const entries: LeverEntry[] = [
    {
      key: 'downgrade',
      label: 'Model downgrade',
      description: 'Lowest-cost eligible model meeting task quality',
      amount: perLever.downgrade,
      isMeterline: false,
    },
    {
      key: 'caching',
      label: 'Prompt caching',
      description: 'Repeated input prefix hits at provider cache rates',
      amount: perLever.caching,
      isMeterline: false,
    },
    {
      key: 'batch',
      label: 'Batch pricing',
      description: 'Async 24h-tolerant traffic across input and output',
      amount: perLever.batch,
      isMeterline: false,
    },
    {
      key: 'routing',
      label: 'Small-tier routing',
      description: 'Easy request share routed to cheapest small model',
      amount: perLever.routing,
      isMeterline: false,
    },
    {
      key: 'committedCapacity',
      label: 'Meterline committed capacity (20%)',
      description: 'Flat assumed discount applied last to remainder',
      amount: perLever.committedCapacity,
      isMeterline: true,
    },
  ]

  const maxAmount = Math.max(1, ...entries.map((entry) => entry.amount))
  const svgWidth = 680
  const rowHeight = 46
  const topPad = 14
  const bottomPad = 24
  const svgHeight = topPad + entries.length * rowHeight + bottomPad
  const barStartX = 246
  const maxBarWidth = 290
  const tickValues = [0, 0.25, 0.5, 0.75, 1]

  return (
    <section aria-labelledby="lever-chart-heading" className="tl-card p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--color-border)] pb-3.5">
        <div>
          <h3
            id="lever-chart-heading"
            className="text-base font-semibold tracking-tight text-[var(--color-text-primary)]"
          >
            Savings by lever
          </h3>
          <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
            Marginal monthly savings applied in sequence so levers never double-count.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-[11px] font-medium text-[var(--color-text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block size-2.5 rounded-[2px] border border-[#85B832] bg-[#C8F169]"
            />
            Architectural optimisation
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block size-2.5 rounded-[2px] bg-[var(--color-text-primary)]"
            />
            Committed capacity (assumed)
          </span>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <svg
          role="img"
          aria-label="Savings breakdown bar chart showing marginal monthly savings for each lever and Meterline committed capacity"
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="h-auto w-full min-w-[500px]"
        >
          {tickValues.map((fraction) => {
            const x = barStartX + fraction * maxBarWidth
            return (
              <g key={fraction}>
                <line
                  x1={x}
                  y1={topPad - 4}
                  x2={x}
                  y2={svgHeight - bottomPad}
                  stroke="var(--color-border)"
                  strokeWidth="1"
                />
                <text
                  x={x}
                  y={svgHeight - 8}
                  textAnchor={fraction === 0 ? 'start' : fraction === 1 ? 'end' : 'middle'}
                  fill="var(--color-text-muted)"
                  fontSize="10"
                  fontFamily="Inter, sans-serif"
                >
                  {fraction === 0
                    ? '$0'
                    : `$${Math.round(maxAmount * fraction).toLocaleString('en-US')}`}
                </text>
              </g>
            )
          })}

          {entries.map((entry, index) => {
            const y = topPad + index * rowHeight
            const barWidth =
              entry.amount > 0 ? Math.max(4, (entry.amount / maxAmount) * maxBarWidth) : 0
            const pct =
              totalMonthlySavings > 0
                ? ((entry.amount / totalMonthlySavings) * 100).toFixed(1)
                : '0.0'

            return (
              <g key={entry.key}>
                <text
                  x="0"
                  y={y + 21}
                  fill="var(--color-text-primary)"
                  fontSize="12"
                  fontWeight={entry.isMeterline ? '600' : '500'}
                  fontFamily="Inter, sans-serif"
                >
                  {entry.label}
                </text>
                <rect
                  x={barStartX}
                  y={y + 6}
                  width={maxBarWidth}
                  height="22"
                  rx="4"
                  fill="var(--color-bg-secondary)"
                  stroke="var(--color-border)"
                />
                {barWidth > 0 ? (
                  <rect
                    x={barStartX}
                    y={y + 6}
                    width={barWidth}
                    height="22"
                    rx="4"
                    fill={entry.isMeterline ? 'var(--color-text-primary)' : '#C8F169'}
                    stroke={entry.isMeterline ? 'var(--color-text-primary)' : '#85B832'}
                    strokeWidth="1"
                  />
                ) : null}
                <text
                  x={barStartX + maxBarWidth + 12}
                  y={y + 21}
                  fill="var(--color-text-primary)"
                  fontSize="11.5"
                  fontWeight="600"
                  fontFamily="Inter, sans-serif"
                >
                  {CURRENCY.format(entry.amount)} ({pct}%)
                </text>
              </g>
            )
          })}
        </svg>
      </div>

      <div className="mt-4 overflow-x-auto border-t border-[var(--color-border)] pt-4">
        <table
          aria-label="Savings by lever text breakdown"
          className="w-full min-w-[460px] border-collapse text-left text-xs"
        >
          <caption className="sr-only">
            Exact monthly dollar savings and share per lever, including Meterline committed capacity
          </caption>
          <thead>
            <tr className="border-b border-[var(--color-border)] text-[var(--color-text-secondary)]">
              <th scope="col" className="pb-2 font-semibold">
                Lever
              </th>
              <th scope="col" className="hidden pb-2 font-semibold sm:table-cell">
                Basis
              </th>
              <th scope="col" className="pb-2 text-right font-semibold">
                Monthly saving
              </th>
              <th scope="col" className="pb-2 text-right font-semibold">
                Share of savings
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border)]">
            {entries.map((entry) => {
              const pct =
                totalMonthlySavings > 0
                  ? ((entry.amount / totalMonthlySavings) * 100).toFixed(1)
                  : '0.0'
              return (
                <tr
                  key={entry.key}
                  className={entry.isMeterline ? 'bg-[var(--color-bg-secondary)]' : ''}
                >
                  <td className="py-2 pr-3 font-medium text-[var(--color-text-primary)]">
                    {entry.label}
                  </td>
                  <td className="hidden py-2 pr-3 text-[var(--color-text-secondary)] sm:table-cell">
                    {entry.description}
                  </td>
                  <td className="py-2 text-right font-semibold tabular-nums text-[var(--color-text-primary)]">
                    {CURRENCY.format(entry.amount)}
                  </td>
                  <td className="py-2 text-right tabular-nums text-[var(--color-text-secondary)]">
                    {pct}%
                  </td>
                </tr>
              )
            })}
          </tbody>
          <tfoot>
            <tr className="border-t border-[var(--color-border-strong)] bg-[var(--color-lime-pale)]">
              <td className="py-2 pr-3 font-semibold text-[var(--color-text-primary)]">
                Total monthly savings
              </td>
              <td className="hidden py-2 pr-3 text-[var(--color-text-secondary)] sm:table-cell">
                Reconciled to the exact cent
              </td>
              <td className="py-2 text-right font-semibold tabular-nums text-[var(--color-text-primary)]">
                {CURRENCY.format(totalMonthlySavings)}
              </td>
              <td className="py-2 text-right font-semibold tabular-nums text-[var(--color-text-primary)]">
                {totalMonthlySavings > 0 ? '100.0%' : '0.0%'}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  )
}
