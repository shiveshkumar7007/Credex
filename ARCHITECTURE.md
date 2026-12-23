# Architecture

## Planned system

```mermaid
flowchart LR
  Visitor["Visitor browser"]
  Client["React + Vite client"]
  API["Express API"]
  Shared["Shared Zod schemas"]
  Intake["Plain-English intake route<br/>POST /api/intake (LlmClient, AI_ENABLED)"]
  Engine["Deterministic cost engine<br/>implemented in shared, no LLM math"]
  Postgres[("Neon Postgres<br/>reports, leads, llm_spend, rate_limits")]
  Report["Public report route<br/>GET /r/:id (Express meta + noindex 404)"]
  OG["Dynamic OG image<br/>GET /og/:id.png (satori + resvg + Inter)"]
  Mail["Resend email<br/>optional via RESEND_API_KEY + EMAIL_FROM"]

  Visitor --> Client
  Client -->|"manual workload or intake text"| API
  API --> Shared
  API --> Intake
  Intake -->|"validated fields for review"| Client
  Client -->|"confirmed workload"| API
  API --> Engine
  Engine -->|"calculation result"| API
  API --> Postgres
  API -->|"save report / lead"| Postgres
  Client -->|"email request"| API
  API --> Mail
  Visitor -->|"/r/:id"| Report
  Report --> Postgres
  Report --> OG
  Report -->|"Run yours"| Client
```

**Implemented through Day 6 (`TokenLedger`):** React/Vite workload form (`@credex/shared` source alias, up to 20 lines, inline Zod validation, `localStorage` persistence, plain-English intake box with editable review table & `"inferred"` badges before confirming), results page (headline cards, per-line top-3 options, lazy-loaded SVG lever chart + text table, honest `highSavings`/`lowSavings`/`alreadyEfficient`/`large-savings` states, Save & share link generator, email capture with honeypot `website` field and `intent: 'report' | 'price-alert'`, `BOOKING_URL` runtime config, and `/r/:id` read-only shared view), Express API (`compression()`, immutable `/assets` caching, `GET /api/health`, `GET /api/health/db`, `GET /api/config`, `POST /api/intake`, `POST /api/reports`, `GET /api/reports/:id`, `GET /og/:id.png`, `GET /api/reports/:id/og.svg`, `POST /api/leads`), provider-agnostic `LlmClient` (`openai`/`gemini`/`anthropic` `fetch` adapters + `FakeLlmClient`), deterministic `resolveModelHint` alias table, Drizzle ORM migrations `0000` & `0001` (`leads` unique `(email, report_id, intent)`, `email_status`, `email_sent_at`), hardened pool/JSON/security headers, and the deterministic 5-lever cost engine in `shared`.

## Data flow

1. The visitor enters a workload manually or describes it in plain English (`POST /api/intake`).
2. The server validates input with shared Zod schemas. When `AI_ENABLED="true"` and `OPENAI_API_KEY` is set, the intake route enforces per-IP rate limits (`rate_limits`), the atomic `$5` daily spend cap (`llm_spend`), and a `10s` timeout before returning inferred fields for mandatory user review.
3. The deterministic TypeScript cost engine in `shared` calculates estimates from the price table (and `POST /api/reports` recomputes totals server-side rather than trusting client-supplied results). LLM output never performs arithmetic.
4. When saving/sharing or requesting an email copy, the server stores private lead details (`leads`) separately from the sanitized shareable report (`reports`) in Neon Postgres. `GET /api/reports/:id` never joins or exposes `leads`.
5. Public report routes (`GET /r/:id`) inject escaped `<title>`, Open Graph, and Twitter Card meta tags directly in Express pointing at the dynamic `1200×630` PNG card (`GET /og/:id.png`, rendered via `satori` + `@resvg/resvg-js` + `@fontsource/inter` with concurrency bound `2` and generic fallback image). Unknown IDs return a `noindex` `404` HTML page. SVG previews remain available at `/api/reports/:id/og.svg`. Email delivery calls the Resend REST API (`EMAIL_FROM`, `RESEND_API_KEY`) and records `email_status` + `email_sent_at` on `leads` without losing leads on failure.

## Data model (Neon Postgres + Drizzle ORM)

Defined in [`server/src/db/schema.ts`](server/src/db/schema.ts) and generated as [`server/drizzle/0000_wooden_mercury.sql`](server/drizzle/0000_wooden_mercury.sql), with Zod validation schemas in [`shared/src/report.ts`](shared/src/report.ts):

- `reports`: `id` (`text` primary key, 21-char unguessable nanoid), `workload` (`jsonb` `WorkloadLine[]`), `result` (`jsonb` `EngineResult`), `created_at` (`timestamptz`).
- `leads`: `id` (`text` primary key), `email` (`text`), `company` (`text` nullable), `role` (`text` nullable), `spend_band` (`text` nullable), `report_id` (`text` FK -> `reports.id` on delete cascade), `intent` (`text`, `'report' | 'price-alert'`), `email_status` (`text`), `email_sent_at` (`timestamptz` nullable), `created_at` (`timestamptz`), unique index `(email, report_id, intent)` added in migration `0001_skinny_black_knight.sql`.
- `llm_spend`: `day` (`date` primary key), `spend_usd` (`numeric(12,6)`), updated atomically via `INSERT ... ON CONFLICT (day) DO UPDATE SET spend_usd = llm_spend.spend_usd + $1 WHERE ... <= $3`.
- `rate_limits`: `key` (`text` primary key), `window_start` (`timestamptz`), `count` (`integer`).

## Stack rationale

- **React + Vite + TypeScript + Tailwind (vs. Next.js):** The interactive workload calculator, results charts, and instant recalculation run purely client-side using `@credex/shared` without needing React Server Components or a separate Next.js server runtime. Using React + Vite lets Express serve both the API and the compiled static SPA from one Render Node process. For public share URLs (`/r/:id`), social crawlers do not execute client-side JavaScript, so Express will inject report-specific `<title>`, `<meta>`, and Open Graph (`og:image`, `og:description`) tags directly into the served HTML response before streaming it.
- **Express and Node.js:** A single TypeScript API process serves `/api/*` routes, crawler meta-tag injection, and static client assets cleanly in production.
- **Shared Zod schemas:** Server validation, Postgres JSONB contracts, and client types derive from a single source in `/shared`.
- **Neon Postgres and Drizzle ORM (PERN stack — Postgres, Express, React, Node):** Switched from MongoDB Atlas on 2026-12-16. Neon Postgres is a real managed backend and fits this application's mixed data model: `jsonb` columns for nested `reports.workload` and `reports.result` payloads, relational `leads` referencing `reports` for funnel queries, atomic `INSERT ... ON CONFLICT DO UPDATE` counters for `llm_spend` and `rate_limits`, and versioned SQL migrations.
- **Vitest, ESLint, and Prettier:** Automated tests and consistent static checks run from the monorepo root.

## Bounded AI cost and latency

`AI_ENABLED` defaults to `"false"` so no paid LLM call runs unless opted in. The intake endpoint (`server/src/services/intake.ts`) enforces:

- `10–1,000` character trimmed `{ text }` input cap (JSON body limit `20 KB`), wrapped in `<user_workload_description>` delimiters with closing-tag stripping against prompt injection.
- SHA-256 salted per-IP fixed-window rate limits in `rate_limits` (`RATE_LIMIT_SALT`): `10/hour` on `intake:<hash>`, `30/hour` on `reports:<hash>`, `20/hour` on `leads:<hash>`.
- Daily intake request-count cap (`100/day` on `intake-daily-count:<YYYY-MM-DD>`) protecting against free-tier `$0` cost reporting.
- Atomic daily USD spend cap (`recordDailyLlmSpend` in `server/src/db/spend.ts`, `LLM_DAILY_CAP_USD` defaulting to **`$2`**, clamped `<= $5`, reserving `$0.02` before the upstream call).
- `max_tokens: 1,200`, `10s` `AbortController` timeout, and strict Zod output validation (`intakeLlmOutputSchema`).
- Honeypot `website` field on `POST /api/leads` returning fake `201` without storing data or sending email.

If disabled, rate-limited, over budget, timed out, or invalid, `POST /api/intake` returns `{ ok: false, reason, message }` and the UI falls back cleanly to manual entry. API keys stay server-side.

## Scaling to 10,000 reports per day (future plan)

First measure request volume, database query latency, and connection counts. Then use indexed report lookup fields, keep one reusable PostgreSQL pool per server process, horizontally scale stateless Express instances, and move email/OG generation to bounded background jobs if synchronous latency warrants it. Add cache/CDN delivery for public report assets and review Neon Postgres capacity from observed data before changing pool or cluster settings. These are plans, not tested capacity claims.

## Cost engine lever order

1. **Candidate selection / downgrade first:** Filter eligible models (`lifecycleStatus === 'active'`, `pricingVerified !== false`, plus `phasing-out`/`transition-recommended` only when `includePhasingOut: true`; plus current model as fallback so a cost increase is never forced), honoring task tiers and `restrictToProviders`. Evaluate every candidate through caching, batch, routing, and the 20% committed discount using its own rates (and `longContext` rates when `averageInputTokens` exceeds the model threshold), picking the lowest `finalCost` (same shared pipeline for both recommendation and `topOptions`). If the current model is below the requirement, keep it with `$0` downgrade savings and emit `current-below-requirement`; if it is deprecated, emit `current-model-deprecated`.
2. **Caching second:** Apply on the chosen model (input side only) using an 80% cache-hit assumption and provider TTL caveat (5m Anthropic / 30m OpenAI). Cache misses pay the write price _instead of_ standard input where a write price exists; savings are clamped at `0`.
3. **Batch third:** Apply to `batchableShare` of requests across both input and output tokens. Stacks with caching only where officially documented (Anthropic Message Batches); otherwise takes the better of caching vs batch on overlapping repeated-prefix tokens.
4. **Routing fourth:** Route a conservative task-specific easy share to the cheapest `small`-tier model for that task; skipped for `must-stay-frontier`, skipped by default (`0`) for `code-generation` and `agentic` unless explicitly configured, and skipped when the chosen model is already as cheap as or cheaper than the target.
5. **Committed capacity last:** Subtract the flat 20% Meterline discount from the remaining spend.

All intermediate arithmetic runs unrounded against a sequential running cost state (`state_i` -> `state_{i+1}`, `saving = state_i - state_{i+1}`). Rounding happens only at the presentation boundary using largest-remainder cent allocation per line, and `totals` are summed in integer cents directly from the rounded lines so `totals` always equal the sum of line rows and `current - final` equals the sum of chart lever savings to the exact cent.

Each line and total separates `optimisationSavings` (downgrade + caching + batch + routing) from `meterlineSavings` (the 20% committed-capacity discount). `alreadyEfficient` is evaluated on `optimisationSavings < 5%` of current spend (and `true` for zero spend) so an already-efficient workload is flagged honestly even under `DEFAULT_ENGINE_CONFIG`; `lowSavings` (< $50/month) and `highSavings` (> $1,000/month) continue to evaluate total monthly savings, and the lever chart retains `committedCapacity` as its own bar.

For detailed reasoning behind `DEFAULT_ENGINE_CONFIG` values (`cacheHitRate`, `cacheStorageHoursPerMonth`, `easyRequestShareByTask`, `committedCapacityDiscount`, DeepSeek `peakShare`, long-context handling, and `restrictToProviders`), see [docs/assumptions.md](./docs/assumptions.md).
