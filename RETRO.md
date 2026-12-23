# Retrospective

> **Status: Owner reflection required (150–400 words per question per assignment).** Do not fabricate personal emotions, experiences, ratings, or opinions. Only repository-verified factual events are listed below as raw notes for the owner to rewrite in their own words.

## 1. Hardest bug and how I found it

`[OWNER: describe what you suspected, what you tried, and what worked in 150–400 words.]`

- _Factual candidates from git history:_
  - `checkEndpointRateLimit` silently skipping Postgres rate limiting in production when `dependencies.rateLimitExecutor` was undefined (`22a6f4e`).
  - `batch.ts` under-crediting batch savings on `gemini-2.5-flash-lite` when explicit hourly storage clamped caching savings to `0` (`a29e516`).
  - CI `jsdom@31.3.0` nesting inside `client/node_modules/jsdom` + exceeding Node `22.12.0` (`e3fa197`, `b9ea135`).

## 2. A decision I reversed and what changed my mind

`[OWNER: explain in 150–400 words what you reversed and why.]`

- _Factual repository reversal:_ Switched database from MongoDB Atlas (MERN) to Neon Postgres + Drizzle ORM (PERN) on `2026-12-16` (`22da27b`–`7312484`).
- _Other candidates:_ Replacing generic dark slate/cyan UI with lime-and-white design tokens (`1383e0c`); switching OG preview from SVG-only to dynamic PNG via `satori` + `@resvg/resvg-js` (`1e57a83`).

## 3. How my intake prompt evolved

`[OWNER: include a real description that broke an early version and how you fixed it (150–400 words).]`

- _Honest current status:_ `AI_ENABLED` defaults to `"false"` and no live LLM API key has been run yet, so prompt evolution reflects schema-level design (`shared/src/intake.ts` nullable `modelHint` + deterministic `resolveModelHint` alias table + XML untrusted-data delimiters) tested against `FakeLlmClient` only.

## 4. How I used AI coding tools

`[OWNER: disclose which AI tools you used, what you delegated, what you did not trust, and one real error you caught (150–400 words).]`

### Verified factual mistakes caught during session reviews (draft notes for owner)

- **Day 1:** Exposed MongoDB Atlas credential in chat (kept out of Git history; owner to confirm rotation/deletion); strict TypeScript/Vitest client config fix (`222d3cb`); `.gitignore` for untracked assignment PDF (`aa4539e`); flagged pending price verification (`79935f9`).
- **Day 2 -> Fix Pass 1:** Double-charged cache misses (`standard + write` instead of `write` replacing `standard`); `(1 - repeatedPrefixShare)` batch multiplier wrongly reducing output savings; broken `routing.ts` skipping `good-enough` mid-tier lines; deriving `finalCost` from `current - sum(savings)`; 1-cent rounding mismatch between lines and totals; missing throw in `getModelTier`; undeclared `tsx` dependency.
- **Day 3 -> Fix Pass 2:** 20% Meterline discount masking `alreadyEfficient`; DeepSeek priced off-peak only (`peakShare = 35/168`); missing `restrictToProviders` and `ProviderModelMismatchError`; index/pricing URLs cited for model tiers; paraphrased summaries placed inside quote marks in `docs/price-verification.md`; unimplemented warning names in `docs/assumptions.md`; unflagged deprecated/phasing-out models.
- **Gate A / Days 4–6 / Parts 1–2:** `jsdom@31` and `eslint@10` exceeding Node `22.12.0` (`22.22.0` aligned); `UNIT_ECONOMICS.md` using pre-optimisation spend instead of post-optimisation spend; `BUILD_LOG.md` combining Day 5 & Day 6 headings; `checkEndpointRateLimit` bypassing rate limits in production (`22a6f4e`); `ResultsView` keeping stale `shareInfo` across recalculations (`1383e0c`); `batch.ts` under-crediting batch savings when explicit cache storage clamped caching to `0` (`a29e516`); internal env var name `RESEND_API_KEY` appearing in public UI copy (`18e292a`).

## 5. Self-rating

`[OWNER: give 1–10 ratings and one sentence of reasoning each — do not let the AI fill these.]`

- **Discipline:** `[OWNER: X/10 — ...]`
- **Code quality:** `[OWNER: X/10 — ...]`
- **Design sense:** `[OWNER: X/10 — ...]`
- **Problem-solving:** `[OWNER: X/10 — ...]`
- **Product thinking:** `[OWNER: X/10 — ...]`
