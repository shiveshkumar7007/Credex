# Verified pricing sources

All prices below are USD per 1 million tokens and were checked via search summaries on 2026-12-17 against official provider documentation URLs. **Checked via search summaries; page text not fetched; owner spot-check pending.** Remaining unverified pricing and model-specific caching fields are explicitly marked `TODO: verify`.

## Stacking and modeling notes

- **OpenAI:** 30-minute cache writes cost 1.25× standard input and replace standard input on misses (not additive). Batch API (50% off) does not stack with prompt caching.
- **Anthropic:** 5-minute cache writes cost 1.25× standard input and replace standard input on misses. Message Batches (50% off) **stack** with prompt caching on a best-effort asynchronous basis.
- **Google Gemini:** Updated from legacy Gemini 2.5 Pro/Flash to current Gemini 4 Carbon and Gemini 4 Hydrogen, retaining Gemini 2.5 Flash-Lite as the smallest active tier. Gemini 4 uses implicit caching (95% read discount, no storage fee; 1.25× cache writes scheduled for 2027-01-12). Gemini 2.5 Flash-Lite supports implicit/explicit caching (90% read discount; $1.00/1M tokens/hour explicit storage). Batch API (50% off) does not stack with caching.
- **Mistral:** Batch API provides a flat 50% discount across models and does not stack with caching. Prompt caching bills cached input at 10% of standard input with no separate write charge.
- **DeepSeek:** DeepSeek publishes only 2 active models (`deepseek-v4-pro` and `deepseek-flash`) and no Batch API. Peak hours (`01:00–04:00` and `06:00–10:00 UTC` Mon–Fri, `35 / 168` hours = `~20.83%`) are 2× off-peak rates; the engine computes blended rates as `off-peak × (1 + peakShare)` (`$0.7975`/`$2.3925` for V4 Pro and `$0.18125`/`$0.725` for Flash under `peakShare = 35/168`). Cache misses pay standard input with no separate write surcharge.
- **Groq (Hosted Open-Weight):** Legacy Llama models (`llama-3.3-70b-versatile`, `meta-llama/llama-4-scout-17b-16e-instruct`, `llama-3.1-8b-instant`) are flagged `deprecated` on self-serve tiers and excluded from recommendations by default. Active replacements (`qwen/qwen3.8-27b`, `openai/gpt-oss-120b`, `openai/gpt-oss-20b`) are recorded with `TODO: verify` provisional search-summary prices and excluded from recommendations until directly verified. Batch API provides 50% off and does not stack with caching.

## OpenAI

- GPT-6.3 Astra (`gpt-6.3-astra`): input $8.00 / output $40.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
- Prompt caching, GPT-6.3 Astra: write $10.00 (30m) / read $0.40 per 1M tokens — https://developers.openai.com/api/docs/pricing — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-17
- Batch, GPT-6.3 Astra: input $4.00 / output $20.00 per 1M tokens (50% off, non-stacking) — https://developers.openai.com/api/docs/guides/batch — checked 2026-12-17
- GPT-6.2 Sol (`gpt-6.2-sol`): input $2.00 / output $10.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
- Prompt caching, GPT-6.2 Sol: write $2.50 (30m) / read $0.10 per 1M tokens — https://developers.openai.com/api/docs/pricing — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-17
- Batch, GPT-6.2 Sol: input $1.00 / output $5.00 per 1M tokens (50% off, non-stacking) — https://developers.openai.com/api/docs/guides/batch — checked 2026-12-17
- GPT-6 Luna (`gpt-6-luna`): input $0.10 / output $0.50 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
- Prompt caching, GPT-6 Luna: write $0.125 (30m) / read $0.01 per 1M tokens — https://developers.openai.com/api/docs/models/gpt-6-luna — https://developers.openai.com/api/docs/pricing — https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-17
- Batch, GPT-6 Luna: input $0.05 / output $0.25 per 1M tokens (50% off, non-stacking) — https://developers.openai.com/api/docs/guides/batch — checked 2026-12-17
- GPT-6 Luna long-context (>272,000 input tokens): input $0.20 / output $0.75 / write $0.25 / read $0.02 / batch $0.10/$0.375 per 1M tokens — https://developers.openai.com/api/docs/models/gpt-6-luna — https://developers.openai.com/api/docs/guides/batch — checked 2026-12-17

## Anthropic

- Claude Fable 5.2 (`claude-fable-5-2`): input $8.00 / output $40.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — https://platform.claude.com/docs/en/models/fable-5-2/overview — checked 2026-12-17
- Prompt caching, Claude Fable 5.2 (5m write): write $10.00 / read $0.20 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-17
- Batch, Claude Fable 5.2: input $4.00 / output $20.00 per 1M tokens (50% off, stacks with caching) — https://platform.claude.com/docs/en/about-claude/pricing — https://platform.claude.com/docs/en/build-with-claude/batch-processing — checked 2026-12-17
- Claude Opus 5.5 (`claude-opus-5-5`): input $4.00 / output $20.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — https://platform.claude.com/docs/en/models/opus-5-5/overview — checked 2026-12-17
- Prompt caching, Claude Opus 5.5 (5m write): write $5.00 / read $0.20 per 1M tokens — https://platform.claude.com/docs/en/models/opus-5-5/overview — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-17
- Batch, Claude Opus 5.5: input $2.00 / output $10.00 per 1M tokens (50% off, stacks with caching) — https://platform.claude.com/docs/en/build-with-claude/batch-processing — checked 2026-12-17
- Claude Sonnet 5.5 (`claude-sonnet-5-5`): input $2.00 / output $10.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — https://platform.claude.com/docs/en/models/sonnet-5-5/overview — checked 2026-12-17
- Prompt caching, Claude Sonnet 5.5 (5m write): write $2.50 / read $0.10 per 1M tokens — https://platform.claude.com/docs/en/models/sonnet-5-5/overview — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-17
- Batch, Claude Sonnet 5.5: input $1.00 / output $5.00 per 1M tokens (50% off, stacks with caching) — https://platform.claude.com/docs/en/build-with-claude/batch-processing — checked 2026-12-17
- Claude Haiku 5.5 (`claude-haiku-5-5`, <=100,000 tokens): input $0.10 / output $0.50 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — https://platform.claude.com/docs/en/models/haiku-5-5/overview — checked 2026-12-17
- Prompt caching, Claude Haiku 5.5 (5m write, <=100,000 tokens): write $0.125 / read $0.01 per 1M tokens — https://platform.claude.com/docs/en/models/haiku-5-5/overview — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-17
- Batch, Claude Haiku 5.5 (<=100,000 tokens): input $0.05 / output $0.25 per 1M tokens (50% off, stacks with caching) — https://platform.claude.com/docs/en/build-with-claude/batch-processing — checked 2026-12-17
- Claude Haiku 5.5 long-context (>100,000 tokens): input $0.50 / output $2.50 / write $0.625 / read $0.05 / batch $0.25/$1.25 per 1M tokens — https://platform.claude.com/docs/en/models/haiku-5-5/overview — https://platform.claude.com/docs/en/build-with-claude/prompt-caching — https://platform.claude.com/docs/en/build-with-claude/batch-processing — checked 2026-12-17

## Google Gemini

- Gemini 4 Carbon (`gemini-4-carbon`): input $4.00 / output $20.00 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — https://cloud.google.com/vertex-ai/generative-ai/pricing — checked 2026-12-17
- Prompt caching, Gemini 4 Carbon: implicit read $0.20 / write not separately charged until effective `2027-01-12` (`1.25x` = $5.00/1M via `scheduledChanges`; NOT applied on `2026-12-23`) / storage $0 — https://ai.google.dev/gemini-api/docs/pricing — https://cloud.google.com/vertex-ai/generative-ai/pricing — checked 2026-12-17
- Batch, Gemini 4 Carbon: input $2.00 / output $10.00 per 1M tokens (50% off, non-stacking) — https://ai.google.dev/gemini-api/docs/pricing — https://cloud.google.com/vertex-ai/generative-ai/pricing — checked 2026-12-17
- Gemini 4 Hydrogen (`gemini-4-hydrogen`): input $1.50 / output $7.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — https://cloud.google.com/vertex-ai/generative-ai/pricing — checked 2026-12-17
- Prompt caching, Gemini 4 Hydrogen: implicit read $0.075 / write not separately charged until effective `2027-01-12` (`1.25x` = $1.875/1M via `scheduledChanges`; NOT applied on `2026-12-23`) / storage $0 — https://ai.google.dev/gemini-api/docs/pricing — https://cloud.google.com/vertex-ai/generative-ai/pricing — checked 2026-12-17
- Batch, Gemini 4 Hydrogen: input $0.75 / output $3.75 per 1M tokens (50% off, non-stacking) — https://ai.google.dev/gemini-api/docs/pricing — https://cloud.google.com/vertex-ai/generative-ai/pricing — checked 2026-12-17
- Gemini 2.5 Flash-Lite (`gemini-2.5-flash-lite`): input $0.10 / output $0.40 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — https://cloud.google.com/vertex-ai/generative-ai/pricing — checked 2026-12-17
- Prompt caching, Gemini 2.5 Flash-Lite: read $0.01 / write standard input / explicit storage $1.00 per 1M tokens per hour — https://ai.google.dev/gemini-api/docs/pricing — https://cloud.google.com/vertex-ai/generative-ai/pricing — checked 2026-12-17
- Batch, Gemini 2.5 Flash-Lite: input $0.05 / output $0.20 per 1M tokens (50% off, non-stacking) — https://ai.google.dev/gemini-api/docs/pricing — https://cloud.google.com/vertex-ai/generative-ai/pricing — checked 2026-12-17

## Mistral

- Mistral Large 4 (`mistral-large-4-0`): input $0.70 / output $2.10 per 1M tokens — https://docs.mistral.ai/models/mistral-large-4-0 — https://docs.mistral.ai/getting-started/models — checked 2026-12-17
- Prompt caching, Mistral Large 4: read $0.07 / write not separately charged — https://docs.mistral.ai/models/mistral-large-4-0 — https://docs.mistral.ai/getting-started/models — checked 2026-12-17
- Batch, Mistral Large 4: input $0.35 / output $1.05 per 1M tokens (50% off, non-stacking) — https://docs.mistral.ai/getting-started/models — checked 2026-12-17
- Mistral Small 4 (`mistral-small-4-0-26-03`): input $0.15 / output $0.60 per 1M tokens — https://docs.mistral.ai/models/mistral-small-4-0-26-03 — https://docs.mistral.ai/getting-started/models — checked 2026-12-17
- Prompt caching, Mistral Small 4: `TODO: verify` (model-specific cache read price omitted from official card) — https://docs.mistral.ai/models/mistral-small-4-0-26-03 — checked 2026-12-17
- Batch, Mistral Small 4: input $0.075 / output $0.30 per 1M tokens (50% off, non-stacking) — https://docs.mistral.ai/getting-started/models — checked 2026-12-17
- Ministral 3 3B (`ministral-3b-2512`): input $0.10 / output $0.10 per 1M tokens — https://docs.mistral.ai/models/ministral-3-3b-25-12 — https://docs.mistral.ai/getting-started/models — checked 2026-12-17
- Prompt caching, Ministral 3 3B: `TODO: verify` (model-specific cache read price omitted from official card) — https://docs.mistral.ai/models/ministral-3-3b-25-12 — checked 2026-12-17
- Batch, Ministral 3 3B: input $0.05 / output $0.05 per 1M tokens (50% off, non-stacking) — https://docs.mistral.ai/getting-started/models — checked 2026-12-17

## DeepSeek

- DeepSeek V4 Pro (`deepseek-v4-pro`): off-peak cache-miss $0.66 / cache hit $0.022 / output $1.98; peak $1.32 / $0.044 / $3.96 per 1M tokens (engine blended at `peakShare = 35/168`: $0.7975 / $0.026583 / $2.3925) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-17
- DeepSeek V4.1 Flash (`deepseek-flash`): off-peak cache-miss $0.15 / cache hit $0.003 / output $0.60; peak $0.30 / $0.006 / $1.20 per 1M tokens (engine blended at `peakShare = 35/168`: $0.18125 / $0.003625 / $0.725) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-17
- Prompt caching write surcharge: not offered (misses pay standard cache-miss input rate) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-17
- Batch: not offered — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-17
- Third tier: not offered (official pricing page lists only `deepseek-flash` and `deepseek-v4-pro`) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-17

## Hosted Llama (Groq)

- Llama 3.3 70B Versatile (`llama-3.3-70b-versatile`): input $0.59 / output $0.79 per 1M tokens — https://groq.com/pricing — https://console.groq.com/docs/models — checked 2026-12-17
- Batch, Llama 3.3 70B Versatile: input $0.295 / output $0.395 per 1M tokens (50% off, non-stacking) — https://console.groq.com/docs/batch — https://groq.com/pricing — checked 2026-12-17
- Llama 4 Scout 17B 16E (`meta-llama/llama-4-scout-17b-16e-instruct`): input $0.11 / output $0.34 per 1M tokens — https://groq.com/pricing — https://console.groq.com/docs/models — checked 2026-12-17
- Batch, Llama 4 Scout 17B 16E: input $0.055 / output $0.17 per 1M tokens (50% off, non-stacking) — https://console.groq.com/docs/batch — https://groq.com/pricing — checked 2026-12-17
- Llama 3.1 8B Instant (`llama-3.1-8b-instant`): input $0.05 / output $0.08 per 1M tokens — https://groq.com/pricing — https://console.groq.com/docs/models — checked 2026-12-17
- Batch, Llama 3.1 8B Instant: input $0.025 / output $0.04 per 1M tokens (50% off, non-stacking) — https://console.groq.com/docs/batch — https://groq.com/pricing — checked 2026-12-17
- Prompt caching on Groq models: `TODO: verify` for Llama models (search summary from `console.groq.com` confirms automatic prefix caching with 2h TTL and 50% hit discount on `gpt-oss-120b`/`gpt-oss-20b`, non-stacking with Batch API; raw page text not fetched) — https://groq.com/pricing — checked 2026-12-23
- Qwen 3.8 27B (`qwen/qwen3.8-27b`, active preview flagship open-weight): provisional input $0.80 / output $4.00 per 1M tokens — `TODO: verify` (live page fetch blocked 407; excluded from recommendations until verified) — https://groq.com/pricing — https://console.groq.com/docs/models — checked 2026-12-17
- OpenAI GPT-OSS 120B (`openai/gpt-oss-120b`, active production mid replacement for Llama 3.3 70B): provisional input $0.33 (search range $0.15-$0.33) / output $0.71 ($0.60-$0.71) / cached read $0.17 / batch 50% — `TODO: verify` (excluded from recommendations until verified) — https://groq.com/pricing — https://console.groq.com/docs/models — checked 2026-12-17
- OpenAI GPT-OSS 20B (`openai/gpt-oss-20b`, active production small replacement for Llama 3.1 8B): provisional input $0.17 (search range $0.075-$0.17) / output $0.36 ($0.30-$0.36) / cached read $0.09 / batch 50% — `TODO: verify` (excluded from recommendations until verified) — https://groq.com/pricing — https://console.groq.com/docs/models — checked 2026-12-17

## Verification status

Checked via search summaries; page text not fetched; owner spot-check pending. Mistral Small/Ministral cache eligibility, Groq Llama cache eligibility, and provisional Groq `gpt-oss` / `qwen3.8-27b` prices remain `TODO: verify`. See [`docs/owner-price-checklist.md`](docs/owner-price-checklist.md) for the 12 highest-impact checks.

## Model deprecation & lifecycle check (checked 2026-12-17)

- **OpenAI (`gpt-6.3-astra`, `gpt-6.2-sol`, `gpt-6-luna`):** Active — https://developers.openai.com/docs/deprecations — checked 2026-12-17
- **Anthropic (`claude-fable-5-2`, `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`):** Active — https://platform.claude.com/docs/en/about-claude/model-deprecations — checked 2026-12-17
- **Google Gemini (`gemini-4-carbon`, `gemini-4-hydrogen`, `gemini-2.5-flash-lite`):** Gemini 4 Carbon & Hydrogen are active; `gemini-2.5-flash-lite` is active (not deprecated), with Google recommending new projects transition to `gemini-3.5-flash-lite` or `gemini-4-hydrogen` — https://ai.google.dev/gemini-api/docs/deprecations — checked 2026-12-17
- **Mistral (`mistral-large-4-0`, `mistral-small-4-0-26-03`, `ministral-3b-2512`):** All 3 active (older `ministral-3b-2410` retired) — https://docs.mistral.ai/getting-started/models — checked 2026-12-17
- **DeepSeek (`deepseek-flash`, `deepseek-v4-pro`):** `deepseek-flash` (V4.1 Flash) is active; `deepseek-v4-pro` is flagged `phasing-out` (being phased out / routed toward V4.1-Flash) — https://api-docs.deepseek.com/news — checked 2026-12-17
- **Groq Hosted Llama (`llama-3.3-70b-versatile`, `meta-llama/llama-4-scout-17b-16e-instruct`, `llama-3.1-8b-instant`):** Flagged `deprecated` on Groq self-serve developer tiers (`llama-4-scout` shutdown 2026-07-17; `llama-3.3-70b-versatile` and `llama-3.1-8b-instant` self-serve shutdown 2026-08-16 in favor of `openai/gpt-oss-120b` / `openai/gpt-oss-20b`, enterprise committed-spend unaffected). Retained and flagged in catalog pending hosted open-weight migration — https://console.groq.com/docs/deprecations — checked 2026-12-17

## Expanded multi-host & specialist providers (checked via search summaries 2026-12-23; `pricingVerified: false` until owner spot-check)

All 11 entries below are kept **excluded from automatic recommendations by default** (`pricingVerified: false`) until directly verified against live official pricing pages. Model creator and hosting provider are tracked separately in `shared/src/catalog-extensions.ts`.

### Together AI (multi-host serverless; US-only endpoint `1.25×` multiplier)

- DeepSeek V4.1 Flash (`deepseek-ai/DeepSeek-V4.1-Flash`, creator: `deepseek`): input $0.30 / output $1.20 / cached read $0.006 per 1M tokens (1M context; US-only `https://us-api.together.ai/v1` applies `1.25×`) — https://www.together.ai/pricing — https://docs.together.ai/docs/serverless-models — checked 2026-12-23 (`TODO: verify`)
- Qwen 4 Max (`Qwen/Qwen4-Max`, creator: `alibaba`): input $1.50 / output $4.50 / cached read $0.075 per 1M tokens (1M context; US-only `1.25×`) — https://www.together.ai/pricing — https://docs.together.ai/docs/serverless-models — checked 2026-12-23 (`TODO: verify`)
- Qwen 3.5 9B (`Qwen/Qwen3.5-9B`, creator: `alibaba`): input $0.17 / output $0.25 per 1M tokens (256K context; US-only `1.25×`) — https://www.together.ai/pricing — https://docs.together.ai/docs/serverless-models — checked 2026-12-23 (`TODO: verify`)

### Fireworks AI (multi-host serverless; Priority/Spot tiers & US regional `1.5×` multiplier)

- DeepSeek V4.1 Flash (`accounts/fireworks/models/deepseek-v4-1-flash`, creator: `deepseek`): standard input $0.30 / output $1.20 / cached read $0.006 per 1M tokens (Priority `$0.375/$1.50`, Spot `$0.15/$0.60`, US regional `$0.45/$1.80` = `1.5×`; 1M context) — https://fireworks.ai/pricing — https://docs.fireworks.ai/guides/quotas_usage/pricing — checked 2026-12-23 (`TODO: verify`)

### xAI (Grok 4 family; 20% Batch discount; long-context doubles at `>=200K` input tokens)

- Grok 4.7 (`grok-4.7`): input $2.00 / output $6.00 / cached read $0.50 / batch 20% off / long-context `>=200K` `$4.00/$12.00` (500K context) — https://docs.x.ai/docs/models — checked 2026-12-23 (`TODO: verify`)
- Grok 4.5 (`grok-4.5`): input $2.00 / output $6.00 / cached read $0.30 / batch 20% off / long-context `>=200K` `$4.00/$12.00` (500K context) — https://docs.x.ai/docs/models — checked 2026-12-23 (`TODO: verify`)
- Grok 4.3 (`grok-4.3`): input $1.25 / output $2.50 / cached read $0.20 / batch 20% off / long-context `>=200K` `$2.50/$5.00` (1M context) — https://docs.x.ai/docs/models — checked 2026-12-23 (`TODO: verify`)

### Cohere (generative + input-only embedding/reranking models)

- Command A (`command-a-03-2025`): input $2.50 / output $10.00 per 1M tokens (256K context; caching/batch `TODO: verify`) — https://cohere.com/pricing — checked 2026-12-23 (`TODO: verify`)
- Command R (`command-r-08-2024`): input $0.15 / output $0.60 per 1M tokens (128K context; caching/batch `TODO: verify`) — https://cohere.com/pricing — checked 2026-12-23 (`TODO: verify`)
- Embed 5 Fast (`embed-5-fast`, input-only embedding): $0.08 per 1M input tokens (output not billed) — https://cohere.com/pricing — checked 2026-12-23 (`TODO: verify`)
- Rerank 5 Fast (`rerank-5-fast`, input-only reranking): $0.02 per 1M billed input tokens (output not billed) — https://cohere.com/pricing — checked 2026-12-23 (`TODO: verify`)
