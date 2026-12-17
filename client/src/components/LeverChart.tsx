import type { LeverSavings } from '@credex/shared'

interface LeverChartProps {
  perLever: LeverSavings
  totalMonthlySavings: number
}

interface LeverEntry {
  key: keyof LeverSavings
  label: string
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
    { key: 'downgrade', label: 'Model downgrade', amount: perLever.downgrade, isMeterline: false },
    { key: 'caching', label: 'Prompt caching', amount: perLever.caching, isMeterline: false },
    { key: 'batch', label: 'Batch pricing', amount: perLever.batch, isMeterline: false },
    { key: 'routing', label: 'Small-tier routing', amount: perLever.routing, isMeterline: false },
    {
      key: 'committedCapacity',
      label: 'Meterline committed capacity (20%)',
      amount: perLever.committedCapacity,
      isMeterline: true,
    },
  ]

  const maxAmount = Math.max(1, ...entries.map((entry) => entry.amount))
  const svgWidth = 640
  const rowHeight = 44
  const svgHeight = entries.length * rowHeight + 24
  const barStartX = 240
  const maxBarWidth = 285

  return (
    <section
      aria-labelledby="lever-chart-heading"
      className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 shadow-sm"
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="lever-chart-heading" className="text-lg font-semibold text-slate-100">
          Savings by lever
        </h3>
        <span className="text-xs text-slate-400">
          Marginal monthly savings summing to {CURRENCY.format(totalMonthlySavings)}
        </span>
      </div>

      <div className="overflow-x-auto">
        <svg
          role="img"
          aria-label="Savings breakdown bar chart showing marginal monthly savings for each lever and Meterline committed capacity"
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="h-auto w-full min-w-[460px]"
        >
          {entries.map((entry, index) => {
            const y = 12 + index * rowHeight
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
                  y={y + 20}
                  fill="#e2e8f0"
                  fontSize="12"
                  fontWeight={entry.isMeterline ? '600' : '500'}
                >
                  {entry.label}
                </text>
                <rect
                  x={barStartX}
                  y={y + 6}
                  width={maxBarWidth}
                  height="20"
                  rx="6"
                  fill="#0f172a"
                  stroke="#1e293b"
                />
                {barWidth > 0 ? (
                  <rect
                    x={barStartX}
                    y={y + 6}
                    width={barWidth}
                    height="20"
                    rx="6"
                    fill={entry.isMeterline ? '#fbbf24' : '#67e8f9'}
                  />
                ) : null}
                <text
                  x={barStartX + maxBarWidth + 10}
                  y={y + 20}
                  fill={entry.isMeterline ? '#fde68a' : '#f8fafc'}
                  fontSize="12"
                  fontWeight="600"
                >
                  {CURRENCY.format(entry.amount)} ({pct}%)
                </text>
              </g>
            )
          })}
        </svg>
      </div>

      <div className="mt-4 overflow-x-auto border-t border-slate-800 pt-4">
        <table
          aria-label="Savings by lever text breakdown"
          className="w-full text-left text-xs text-slate-300"
        >
          <caption className="sr-only">
            Exact monthly dollar savings and share per lever, including Meterline committed capacity
          </caption>
          <thead>
            <tr className="border-b border-slate-800 text-slate-400">
              <th scope="col" className="pb-2 font-medium">
                Lever
              </th>
              <th scope="col" className="pb-2 text-right font-medium">
                Monthly saving
              </th>
              <th scope="col" className="pb-2 text-right font-medium">
                Share of savings
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {entries.map((entry) => {
              const pct =
                totalMonthlySavings > 0
                  ? ((entry.amount / totalMonthlySavings) * 100).toFixed(1)
                  : '0.0'
              return (
                <tr key={entry.key}>
                  <td className="py-1.5 font-medium text-slate-200">{entry.label}</td>
                  <td className="py-1.5 text-right tabular-nums text-slate-100">
                    {CURRENCY.format(entry.amount)}
                  </td>
                  <td className="py-1.5 text-right tabular-nums text-slate-300">{pct}%</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}
