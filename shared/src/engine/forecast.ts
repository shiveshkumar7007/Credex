export interface ForecastHorizonPoint {
  month: number
  label: string
  baselineMonthly: number
  expectedOptimisedMonthly: number
  conservativeOptimisedMonthly: number
  optimisticOptimisedMonthly: number
  cumulativeSavingsExpected: number
}

export interface CostForecastResult {
  monthlyGrowthRate: number
  tokenGrowthRate: number
  horizons: ForecastHorizonPoint[]
  methodologyNote: string
  assumptions: string[]
}

function roundCents(value: number): number {
  return Number(value.toFixed(2))
}

/**
 * Deterministic scenario-based cost forecast (NOT a statistical ML prediction).
 * Projects month 0, 3, 6, and 12 under explicit growth and sensitivity bands:
 * - conservative: +20% cost buffer on optimised spend (e.g. lower cache hits)
 * - expected: compound request & token growth applied to baseline & optimised
 * - optimistic: -10% incremental efficiency buffer (e.g. prompt compression)
 */
export function buildCostForecast(input: {
  currentMonthly: number
  optimisedMonthly: number
  monthlyGrowthRate?: number
  monthlyTokenGrowthRate?: number
  seasonalityFactors?: readonly number[]
}): CostForecastResult {
  const growth = Math.max(-0.5, Math.min(2, input.monthlyGrowthRate ?? 0.08))
  const tokenGrowth = Math.max(-0.2, Math.min(1, input.monthlyTokenGrowthRate ?? 0))
  const seasonality = input.seasonalityFactors ?? []
  const targetMonths = [0, 3, 6, 12]
  const labelByMonth: Record<number, string> = {
    0: 'Current month',
    3: '3 months',
    6: '6 months',
    12: '12 months',
  }

  let cumulativeSavingsExpected = 0
  const horizons: ForecastHorizonPoint[] = []

  for (let m = 0; m <= 12; m += 1) {
    const seasonal = seasonality[m] ?? 1
    const scale = Math.pow(1 + growth, m) * Math.pow(1 + tokenGrowth, m) * seasonal
    const baseline = input.currentMonthly * scale
    const expected = input.optimisedMonthly * scale
    if (m >= 1) {
      cumulativeSavingsExpected += Math.max(0, baseline - expected)
    }

    if (targetMonths.includes(m)) {
      horizons.push({
        month: m,
        label: labelByMonth[m] ?? `Month ${m}`,
        baselineMonthly: roundCents(baseline),
        expectedOptimisedMonthly: roundCents(expected),
        conservativeOptimisedMonthly: roundCents(expected * 1.2),
        optimisticOptimisedMonthly: roundCents(expected * 0.9),
        cumulativeSavingsExpected: roundCents(cumulativeSavingsExpected),
      })
    }
  }

  return {
    monthlyGrowthRate: growth,
    tokenGrowthRate: tokenGrowth,
    horizons,
    methodologyNote:
      'Deterministic scenario model using compound request and token growth. Not a statistically validated forecast because no historical production time-series was provided.',
    assumptions: [
      `Monthly request growth rate: ${(growth * 100).toFixed(1)}% (default 8.0%/mo when unspecified).`,
      `Monthly token-length growth rate: ${(tokenGrowth * 100).toFixed(1)}%.`,
      'Conservative band adds +20% to optimised spend (e.g. lower cache hit rates or higher escalation).',
      'Optimistic band subtracts 10% from optimised spend (e.g. prompt trimming or duplicate suppression).',
      'Assumes list pricing remains flat over the 12-month horizon (excludes future provider price cuts).',
    ],
  }
}
