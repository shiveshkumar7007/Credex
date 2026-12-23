# Engine Modeling Assumptions

All cost-engine defaults are defined in [`shared/src/engine/config.ts`](../shared/src/engine/config.ts) (`DEFAULT_ENGINE_CONFIG`) and are overridable per call via `EngineConfig`.

## 1. Prompt caching (`cacheHitRate` and TTL)

- **Code files:** [`shared/src/engine/config.ts`](../shared/src/engine/config.ts), [`shared/src/engine/caching.ts`](../shared/src/engine/caching.ts), [`shared/src/pricing.ts`](../shared/src/pricing.ts).
- **Default:** `cacheHitRate = 0.80` (80% of repeated-prefix input tokens hit warm cache; 20% miss and refresh/write).
- **Reasoning:** Workloads with a non-zero `repeatedPrefixShare` (such as long system prompts, shared tool definitions, or few-shot examples) reuse prefixes across active bursts, while cold starts, rolling deploys, and traffic gaps cause misses.
- **Miss pricing & TTL caveat:** Where a provider bills cache writes (`writePerMillion`, such as OpenAI 30m or Anthropic 5m 1.25x input), cache misses pay the write rate **instead of** standard input (not additive). Sustained savings assume request cadence keeps the prefix active inside the provider's TTL window (`5m` Anthropic / `30m` OpenAI / `5m` planned Gemini 4 on 2027-01-12); low-frequency workloads can experience lower hit rates.
- **Clamping:** If cache write surcharges outweigh cache hit savings, caching savings are clamped to `0`.

## 2. Explicit cache storage (`cacheStorageHoursPerMonth`)

- **Code files:** [`shared/src/engine/config.ts`](../shared/src/engine/config.ts), [`shared/src/engine/caching.ts`](../shared/src/engine/caching.ts), [`shared/src/pricing.ts`](../shared/src/pricing.ts).
- **Default:** `cacheStorageHoursPerMonth = 720` (30 days × 24 hours).
- **Reasoning:** Providers that bill hourly explicit context storage (such as `gemini-2.5-flash-lite` at `$1.00 / 1M tokens / hour`) charge continuously while a prefix remains pinned. Subtracting `(averageInputTokens * repeatedPrefixShare / 1_000_000) * storageRate * 720` models one continuously warm monthly prefix.
- **Clamping:** For low request volumes where hourly storage exceeds token read savings, caching returns `0` savings. Gemini 4 Carbon and Hydrogen list `$0` implicit cache storage.

## 3. Easy-request routing (`easyRequestShareByTask`)

- **Code files:** [`shared/src/engine/config.ts`](../shared/src/engine/config.ts), [`shared/src/engine/routing.ts`](../shared/src/engine/routing.ts), [`shared/src/tiers.ts`](../shared/src/tiers.ts).
- **Defaults by task type:**
  - `chat`: `0.20` (20%)
  - `classification-extraction`: `0.30` (30%)
  - `summarisation`: `0.10` (10%)
  - `rag-qa`: `0.20` (20%)
  - `code-generation`: `0` (disabled by default)
  - `agentic`: `0` (disabled by default)
- **Reasoning:** Simple queries (greetings, straightforward formatting, clear single-label classification) can route to the cheapest eligible `small`-tier model for that task without noticeable quality loss. Coding and multi-step agentic workflows default to `0` so subtle errors on "easy-looking" requests do not cause downstream retries unless explicitly opted in.
- **Guards:** Routing is skipped for `must-stay-frontier` lines, skipped when `requestsPerMonth === 0` or `easyShare <= 0`, skipped when the chosen model is already as cheap as or cheaper than the cheapest eligible `small`-tier target, and respects `restrictToProviders` and lifecycle eligibility.

## 4. Committed-capacity discount (`committedCapacityDiscount`)

- **Code files:** [`shared/src/engine/config.ts`](../shared/src/engine/config.ts), [`shared/src/engine/engine.ts`](../shared/src/engine/engine.ts).
- **Default:** `committedCapacityDiscount = 0.20` (20%), applied **last** to the spend remaining after downgrade, caching, batch, and routing.
- **Reasoning:** Represents an estimated committed-use agreement negotiated after pricing and routing optimisations are already applied, avoiding double-counting discounts on spend that was already eliminated.
- **Efficiency flag separation:** `meterlineSavings` is separated from `optimisationSavings` (downgrade + caching + batch + routing). `alreadyEfficient` (`optimisationSavings < 5%` of current spend, or `0` spend) is evaluated in [`shared/src/engine/engine.ts`](../shared/src/engine/engine.ts) so already-efficient workloads are flagged honestly even when the 20% Meterline discount is active.

## 5. DeepSeek peak vs off-peak blending (`peakShare`)

- **Code files:** [`shared/src/engine/config.ts`](../shared/src/engine/config.ts), [`shared/src/engine/current-cost.ts`](../shared/src/engine/current-cost.ts), [`shared/src/pricing.ts`](../shared/src/pricing.ts).
- **Default:** `peakShare = 35 / 168` (~`20.83%`).
- **Reasoning:** DeepSeek publishes off-peak rates alongside 2x peak rates during two UTC weekday windows (`01:00–04:00` and `06:00–10:00 UTC`, Monday–Friday = 7 hours/day × 5 days = 35 of 168 weekly hours). Assuming uniform 24/7 traffic yields `offPeak * (1 + peakShare)` for input, output, and cached-read rates.

## 6. Model lifecycle & pricing verification policy (`includePhasingOut` and `pricingVerified`)

- **Code files:** [`shared/src/engine/config.ts`](../shared/src/engine/config.ts), [`shared/src/engine/current-cost.ts`](../shared/src/engine/current-cost.ts), [`shared/src/engine/downgrade.ts`](../shared/src/engine/downgrade.ts), [`shared/src/engine/routing.ts`](../shared/src/engine/routing.ts), [`shared/src/pricing.ts`](../shared/src/pricing.ts).
- **Default:** `includePhasingOut = false`.
- **Rules:**
  - `deprecated` models are never recommended or used as routing targets (`isModelEligibleForRecommendation`). If the workload's current model is `deprecated`, it stays eligible only as the current baseline (avoiding recommending a pricier replacement when no cheaper active model exists) and emits `current-model-deprecated` with its migration note.
  - `phasing-out` and `transition-recommended` models are excluded from recommendations and routing by default unless `includePhasingOut: true`.
  - Models with `pricingVerified === false` (unverified provisional entries marked `TODO: verify`) are kept out of recommendations and routing until verified.

## 7. Long-context pricing, schema bounds, and warnings

- **Code files:** [`shared/src/workload.ts`](../shared/src/workload.ts), [`shared/src/engine/current-cost.ts`](../shared/src/engine/current-cost.ts), [`shared/src/engine/downgrade.ts`](../shared/src/engine/downgrade.ts), [`shared/src/engine/engine.ts`](../shared/src/engine/engine.ts).
- **Schema limits:** [`shared/src/workload.ts`](../shared/src/workload.ts) accepts `0` to `1,000,000,000` `requestsPerMonth` and `0` to `10,000,000` `averageInputTokens` / `averageOutputTokens` per request; [`shared/src/report.ts`](../shared/src/report.ts) validates `1` to `20` lines per workload.
- **Long-context switching:** When a model defines `longContext` (`promptThresholdTokens`), `resolveActiveModelRates` switches standard, prompt-cache, and batch rates once `averageInputTokens` exceeds that threshold (currently `>272,000` on `gpt-6-luna` and `>100,000` on `claude-haiku-5-5`) and emits `long-context-applied`.
- **Other engine warnings:** `current-below-requirement` (current model kept at `$0` downgrade savings when below `qualityRequirement`), `current-model-deprecated` (current model is deprecated), and `large-savings` (`optimisationSavings > 90%` of current spend).

## 8. Provider restriction (`restrictToProviders`)

- **Code files:** [`shared/src/engine/config.ts`](../shared/src/engine/config.ts), [`shared/src/engine/downgrade.ts`](../shared/src/engine/downgrade.ts), [`shared/src/engine/routing.ts`](../shared/src/engine/routing.ts), [`shared/src/engine/engine.ts`](../shared/src/engine/engine.ts).
- **Default:** `[]` (all priced providers evaluated — currently 10 catalog providers: 6 core + Together AI, Fireworks AI, xAI, and Cohere, with unverified entries excluded by default).
- **Reasoning:** Restricts candidate selection, routing targets, and top options to approved providers (while still keeping the workload's existing model allowed so the line can always be evaluated without forcing an unrequested vendor switch).

## 9. Date-aware future pricing (`scheduledChanges` and `asOfDate`)

- **Code files:** [`shared/src/pricing.ts`](../shared/src/pricing.ts), [`shared/src/engine/config.ts`](../shared/src/engine/config.ts), [`shared/src/engine/current-cost.ts`](../shared/src/engine/current-cost.ts).
- **Rule:** Announced future-dated rate changes (such as Google Gemini 4 Carbon and Hydrogen `1.25x` cache write pricing effective `2027-01-12`) are stored in `scheduledChanges` and applied by `resolveActiveModelRates` **only** when `effectiveDate >= change.effectiveOn`. Prior to `2027-01-12`, Gemini 4 cache writes remain `null`. Models with `effectiveFrom > asOfDate` or `effectiveUntil < asOfDate` are excluded from recommendations. Tests may pass `EngineConfig.asOfDate` (`YYYY-MM-DD`) explicitly for deterministic checks.

## 10. Advanced constraints, regional multipliers, scenarios, and forecasts

- **Code files:** [`shared/src/catalog-extensions.ts`](../shared/src/catalog-extensions.ts), [`shared/src/suitability.ts`](../shared/src/suitability.ts), [`shared/src/engine/scenarios.ts`](../shared/src/engine/scenarios.ts), [`shared/src/engine/forecast.ts`](../shared/src/engine/forecast.ts), [`shared/src/engine/evaluation.ts`](../shared/src/engine/evaluation.ts), [`shared/src/decision-report.ts`](../shared/src/decision-report.ts).
- **Regional multipliers:** Applied strictly when `line.dataResidency` matches a deployment's multiplier (`us-only` `1.25×` on Together AI, `1.5×` on Fireworks AI).
- **Cache hit rate override:** `line.cacheHitRateOverride` overrides the `80%` default independently of `repeatedPrefixShare` in both caching and batch overlap math.
- **Hard constraints & Pareto:** Embedding/reranking models are strictly isolated from generative tasks; context window, structured output, function calling, reasoning, streaming, multimodal, and residency requirements filter out incompatible candidates before ranking. Pareto-optimal candidates are non-dominated on `(finalCost, qualityTier, latencyClass)`.
- **Forecasts & theoretical levers:** 3/6/12-month forecasts default to `8%/mo` request growth with `+20%` conservative and `-10%` optimistic scenario bands (NOT statistical ML predictions). Theoretical ideas (prompt/context compression) carry `$0` calculated savings and are never summed into headlines.
- **Optional sample evaluation:** Strictly disabled unless `userConsent: true` and an explicit provider client is configured; never sends user data externally without consent.
