import { useMemo, useState } from 'react'
import { modelPricing } from '@credex/shared'

export default function CatalogBrowser() {
  const [filterProvider, setFilterProvider] = useState<string>('all')
  const [showUnverified, setShowUnverified] = useState<boolean>(true)
  const [showDeprecated, setShowDeprecated] = useState<boolean>(false)

  const providers = useMemo(
    () => Array.from(new Set(modelPricing.map((model) => model.provider))).sort(),
    [],
  )

  const filteredModels = useMemo(
    () =>
      modelPricing.filter((model) => {
        if (filterProvider !== 'all' && model.provider !== filterProvider) return false
        if (!showUnverified && model.pricingVerified === false) return false
        if (!showDeprecated && model.lifecycleStatus === 'deprecated') return false
        return true
      }),
    [filterProvider, showUnverified, showDeprecated],
  )

  const multiHostFamilies = useMemo(() => {
    const byFamily = new Map<string, Set<string>>()
    for (const model of modelPricing) {
      const familyKey = `${model.catalog?.creator ?? model.provider}:${model.catalog?.modelFamily ?? model.displayName}:${model.catalog?.modelVersion ?? model.modelId}`
      const set = byFamily.get(familyKey) ?? new Set<string>()
      set.add(model.provider)
      byFamily.set(familyKey, set)
    }
    return new Set(
      Array.from(byFamily.entries())
        .filter(([, hosts]) => hosts.size > 1)
        .map(([key]) => key),
    )
  }, [])

  return (
    <details className="tl-panel no-print overflow-hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-sm font-semibold text-[var(--color-text-primary)] hover:bg-[var(--color-bg-tertiary)]">
        <span>
          Explore model &amp; deployment catalog ({modelPricing.length} entries across{' '}
          {providers.length} providers)
        </span>
        <span className="tl-badge">Show catalog</span>
      </summary>
      <div className="space-y-4 border-t border-[var(--color-border)] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor="catalog-provider-filter"
              className="font-semibold text-[var(--color-text-primary)]"
            >
              Hosting provider
            </label>
            <select
              id="catalog-provider-filter"
              value={filterProvider}
              onChange={(event) => setFilterProvider(event.target.value)}
              className="tl-input min-h-[32px] w-auto py-1 text-xs"
            >
              <option value="all">All providers ({providers.length})</option>
              {providers.map((provider) => (
                <option key={provider} value={provider}>
                  {provider}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex cursor-pointer items-center gap-1.5 text-[var(--color-text-secondary)]">
              <input
                type="checkbox"
                checked={showUnverified}
                onChange={(event) => setShowUnverified(event.target.checked)}
                className="size-3.5 accent-[#192019]"
              />
              Show unverified (excluded from auto-recommendations)
            </label>
            <label className="flex cursor-pointer items-center gap-1.5 text-[var(--color-text-secondary)]">
              <input
                type="checkbox"
                checked={showDeprecated}
                onChange={(event) => setShowDeprecated(event.target.checked)}
                className="size-3.5 accent-[#192019]"
              />
              Show deprecated
            </label>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)]">
                <th scope="col" className="px-3 py-2 font-semibold">
                  Model (API ID)
                </th>
                <th scope="col" className="px-3 py-2 font-semibold">
                  Creator / Host
                </th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">
                  In / Out ($/1M)
                </th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">
                  Cache read
                </th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">
                  Batch
                </th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">
                  Context
                </th>
                <th scope="col" className="px-3 py-2 font-semibold">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {filteredModels.map((model) => {
                const familyKey = `${model.catalog?.creator ?? model.provider}:${model.catalog?.modelFamily ?? model.displayName}:${model.catalog?.modelVersion ?? model.modelId}`
                const isMultiHost = multiHostFamilies.has(familyKey)
                return (
                  <tr key={`${model.provider}-${model.modelId}`}>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-[var(--color-text-primary)]">
                        {model.displayName}
                      </div>
                      <code className="text-[10px] text-[var(--color-text-secondary)]">
                        {model.modelId}
                      </code>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="text-[var(--color-text-primary)]">
                        {model.catalog?.creator ?? model.provider} →{' '}
                        <strong>{model.provider}</strong>
                      </div>
                      {isMultiHost ? (
                        <span className="tl-badge tl-badge-lime mt-0.5">Multi-host</span>
                      ) : null}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      ${model.standard.inputPerMillion.toFixed(2)} / $
                      {model.standard.outputPerMillion.toFixed(2)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-[var(--color-text-secondary)]">
                      {model.promptCache?.readPerMillion !== null &&
                      model.promptCache?.readPerMillion !== undefined
                        ? `$${model.promptCache.readPerMillion}`
                        : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-[var(--color-text-secondary)]">
                      {model.batch ? `${Math.round(model.batch.discountFraction * 100)}% off` : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-[var(--color-text-secondary)]">
                      {model.catalog?.contextWindowTokens
                        ? `${Math.round(model.catalog.contextWindowTokens / 1000)}K`
                        : 'Unknown'}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap gap-1">
                        <span
                          className={`tl-badge ${
                            model.lifecycleStatus === 'active'
                              ? 'tl-badge-success'
                              : 'tl-badge-warning'
                          }`}
                        >
                          {model.lifecycleStatus}
                        </span>
                        {model.pricingVerified === false ? (
                          <span className="tl-badge tl-badge-warning">unverified</span>
                        ) : (
                          <span className="tl-badge">search-summary</span>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="text-[11px] leading-relaxed text-[var(--color-text-secondary)]">
          Dash (—) denotes unsupported or unverified dimensions, never zero cost. Multi-host entries
          separate model creator from hosting provider and apply regional premiums (e.g. US-only
          1.25× on Together AI, 1.5× on Fireworks AI) only when selected.
        </p>
      </div>
    </details>
  )
}
