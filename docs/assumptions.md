# Engine Modeling Assumptions

All cost-engine defaults live in [shared/src/engine/config.ts](../shared/src/engine/config.ts) (`DEFAULT_ENGINE_CONFIG`) and are overridable per call via `EngineConfig`.

## 1. Prompt caching (`cacheHitRate` and TTL)

- **Default:** `cacheHitRate = 0.80` (80% of repeated-prefix input tokens hit warm cache; 20% miss and refresh/write).
- **Reasoning:** Workloads with a non-zero `repeatedPrefixShare` (such as long system prompts, shared tool definitions, or few-shot examples) typically reuse prefixes across active bursts, but cold starts, rolling deploys, and traffic gaps cause misses.
- **Miss pricing & TTL caveat:** Where a provider bills cache writes (`writePerMillion`, such as OpenAI 30m or Anthropic 5m 1.25x input), cache misses pay the write rate **instead of** standard input (not additive). Sustained savings assume request cadence keeps the prefix active inside the provider's TTL window (`5m` Anthropic / `30m` OpenAI / `2h` Groq / `5m` planned Gemini 4 on 2027-01-12); low-frequency workloads can experience lower hit rates.
- **Clamping:** If cache hit savings are smaller than write surcharge costs, caching savings are clamped to `0`.

## 2. Explicit cache storage (`cacheStorageHoursPerMonth`)

- **Default:** `cacheStorageHoursPerMonth = 720` (30 days × 24 hours).
- **Reasoning:** Providers that support explicit context caching with hourly retention fees (such as Gemini 2.5 Flash-Lite at `$1.00 / 1M tokens / hour`) bill continuously while a prefix remains pinned in storage. Subtracting `(averageInputTokens * repeatedPrefixShare / 1_000_000) * storageRate * 720` models one continuously warm monthly prefix.
- **Clamping:** For very low request volumes where hourly storage exceeds token read savings, caching is skipped (`0` savings). Gemini 4 Carbon and Hydrogen currently offer `$0` implicit cache storage.

## 3. Easy-request routing (`easyRequestShareByTask`)

- **Defaults by task type:**
  - `chat`: `0.20` (20%)
  - `classification-extraction`: `0.30` (30%)
  - `summarisation`: `0.10` (10%)
  - `rag-qa`: `0.20` (20%)
  - `code-generation`: `0` (disabled by default)
  - `agentic`: `0` (disabled by default)
- **Reasoning:** Simple queries (greetings, straightforward formatting, clear single-label classification) can route to the cheapest `small`-tier model for that task without noticeable quality loss. Coding and multi-step agentic workflows default to `0` because subtle mistakes on "easy-looking" requests create expensive downstream retries unless a caller explicitly opts in.
- **Guards:** Routing is skipped entirely for `must-stay-frontier` lines, skipped when the chosen model is already as cheap as or cheaper than the cheapest `small`-tier target, and respects `restrictToProviders`.

## 4. Committed-capacity discount (`committedCapacityDiscount`)

- **Default:** `committedCapacityDiscount = 0.20` (20%), applied **last** to the spend remaining after downgrade, caching, batch, and routing.
- **Reasoning:** Represents an estimated committed-use / reserved-capacity agreement negotiated through Meterline after architectural and pricing optimisations are already captured, avoiding inflating savings on spend that would already be eliminated.
- **Efficiency flag separation:** `meterlineSavings` is tracked separately from `optimisationSavings` (downgrade + caching + batch + routing). The `alreadyEfficient` flag evaluates `optimisationSavings < 5%` of current spend (and `true` for zero spend) so an already-efficient workload is reported honestly under default config rather than masked by the flat 20% discount.

## 5. DeepSeek peak vs off-peak blending (`peakShare`)

- **Default:** `peakShare = 35 / 168` (~`20.83%`).
- **Reasoning:** DeepSeek publishes off-peak rates alongside 2x peak rates for two UTC weekday windows (`01:00–04:00` and `06:00–10:00 UTC`, Monday–Friday = 7 hours/day × 5 days = 35 of 168 weekly hours). Assuming uniform 24/7 traffic without timezone skew yields a blended multiplier of `offPeak * (1 + peakShare)` for input, output, and cached-read rates. Workloads concentrated exclusively inside peak UTC windows will pay up to `2x` the off-peak rate.

## 6. Long-context pricing thresholds and warnings

- **Rule:** When a model defines a `longContext` tier threshold (for example, `>272,000` average input tokens on `gpt-6-luna` or `>100,000` on `claude-haiku-5-5`), the engine switches standard, prompt-cache, and batch rates to the `longContext` tier across all levers and emits a `long-context-active` warning.
- **Guards:** Because the schema accepts up to `2,000,000` input tokens per request, workloads exceeding a model's `contextWindowTokens` emit `context-window-exceeded`. Lines whose current model fails the chosen `qualityRequirement` remain on the current model with `0` downgrade savings and emit `current-below-requirement`. Lines with `optimisationSavings > 90%` of current spend emit `large-savings` to prompt a human quality evaluation before migrating.

## 7. Provider restriction (`restrictToProviders`)

- **Default:** `[]` (all 6 priced providers evaluated).
- **Reasoning:** Engineering teams often have existing enterprise DPAs, VPC peering, or compliance constraints limiting them to specific vendors. Passing a non-empty allow-list restricts candidate selection, routing targets, and top options to those providers (plus the workload's existing model if acceptable).
