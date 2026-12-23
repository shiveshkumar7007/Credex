export interface GatewayOptionEstimate {
  id: 'direct' | 'managed-router' | 'self-hosted-proxy'
  label: string
  monthlyTokenSpend: number
  monthlyPlatformFee: number
  totalMonthlyCost: number
  totalAnnualCost: number
  extraVsDirectMonthly: number
  note: string
}

export interface GatewayComparisonResult {
  managedFeePercent: number
  selfHostedInfraMonthlyUsd: number
  breakEvenMonthlySpendForSelfHosting: number | null
  recommendedArchitecture: 'direct' | 'managed-router' | 'self-hosted-proxy'
  options: GatewayOptionEstimate[]
  disclaimer: string
}

function roundCents(value: number): number {
  return Number(value.toFixed(2))
}

/**
 * Compares direct provider API calls against a percentage-fee managed router
 * (e.g. OpenRouter credit/BYOK fee — user-adjustable assumption, default 5.5%)
 * and a self-hosted open-source proxy (e.g. LiteLLM infra cost estimate).
 */
export function compareGatewayOverhead(input: {
  monthlyTokenSpend: number
  managedFeePercent?: number
  selfHostedInfraMonthlyUsd?: number
}): GatewayComparisonResult {
  const tokenSpend = Math.max(0, input.monthlyTokenSpend)
  const managedFeePercent = Math.max(0, Math.min(30, input.managedFeePercent ?? 5.5))
  const selfHostedInfra = Math.max(0, Math.min(50_000, input.selfHostedInfraMonthlyUsd ?? 50))

  const managedFeeMonthly = tokenSpend * (managedFeePercent / 100)
  const breakEvenMonthlySpendForSelfHosting =
    managedFeePercent > 0 ? roundCents(selfHostedInfra / (managedFeePercent / 100)) : null

  const options: GatewayOptionEstimate[] = [
    {
      id: 'direct',
      label: 'Direct provider APIs',
      monthlyTokenSpend: roundCents(tokenSpend),
      monthlyPlatformFee: 0,
      totalMonthlyCost: roundCents(tokenSpend),
      totalAnnualCost: roundCents(tokenSpend * 12),
      extraVsDirectMonthly: 0,
      note: 'Zero gateway markup; manage separate provider keys, rate limits, and retries.',
    },
    {
      id: 'managed-router',
      label: `Managed router (${managedFeePercent.toFixed(1)}% assumed fee)`,
      monthlyTokenSpend: roundCents(tokenSpend),
      monthlyPlatformFee: roundCents(managedFeeMonthly),
      totalMonthlyCost: roundCents(tokenSpend + managedFeeMonthly),
      totalAnnualCost: roundCents((tokenSpend + managedFeeMonthly) * 12),
      extraVsDirectMonthly: roundCents(managedFeeMonthly),
      note: 'Single endpoint and instant multi-host fallback with zero proxy ops overhead.',
    },
    {
      id: 'self-hosted-proxy',
      label: `Self-hosted proxy ($${selfHostedInfra.toFixed(0)}/mo infra)`,
      monthlyTokenSpend: roundCents(tokenSpend),
      monthlyPlatformFee: roundCents(selfHostedInfra),
      totalMonthlyCost: roundCents(tokenSpend + selfHostedInfra),
      totalAnnualCost: roundCents((tokenSpend + selfHostedInfra) * 12),
      extraVsDirectMonthly: roundCents(selfHostedInfra),
      note: 'Full data sovereignty, virtual keys, and custom routing — excludes engineering maintenance hours.',
    },
  ]

  const recommendedArchitecture =
    managedFeeMonthly > selfHostedInfra && tokenSpend > 0 ? 'self-hosted-proxy' : 'direct'

  return {
    managedFeePercent,
    selfHostedInfraMonthlyUsd: roundCents(selfHostedInfra),
    breakEvenMonthlySpendForSelfHosting,
    recommendedArchitecture,
    options,
    disclaimer:
      'Reference assumption only: adjust the managed router fee % and self-hosted infra $/mo to match your actual quotes. Self-hosted infra excludes engineering maintenance time.',
  }
}
