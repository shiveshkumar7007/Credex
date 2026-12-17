# Architecture

## Planned system

```mermaid
flowchart LR
  Visitor["Visitor browser"]
  Client["React + Vite client"]
  API["Express API"]
  Shared["Shared Zod schemas"]
  Intake["Plain-English intake route<br/>planned, server-only LLM call"]
  Engine["Deterministic cost engine<br/>implemented in shared, no LLM math"]
  Postgres[("Neon Postgres<br/>reports, leads, llm_spend, rate_limits")]
  Report["Public report route<br/>planned, Express-injected OG meta"]
  OG["Dynamic OG image<br/>planned"]
  Mail["Resend email<br/>planned"]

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

**Implemented through Day 3 (`TokenLedger`):** React/Vite workload form (`@credex/shared` source alias, up to 20 lines, inline Zod validation, `localStorage` persistence) and results page (headline cards, per-line top-3 options, lazy-loaded SVG lever chart + text table, honest `highSavings`/`lowSavings`/`alreadyEfficient`/`large-savings` states), Express `GET /api/health` (DB-independent), `GET /api/health/db` (Neon Postgres ping with 5s pool connect timeout and idle error handler), hardened JSON parsing and security headers, non-blocking server startup if Postgres is temporarily unreachable, Drizzle ORM client and initial SQL migration (`reports`, `leads`, `llm_spend`, `rate_limits`), shared Zod schemas, search-summary pricing/tier tables across 6 providers (`21` models including lifecycle/deprecated metadata and `TODO: verify` provisional open-weight entries), and the deterministic 5-lever cost engine in `shared`. The AI plain-English intake route, report/lead API persistence endpoints, email delivery, and OG image endpoint follow on Day 4.

## Data flow (planned)

1. The visitor enters a workload manually or describes it in plain English.
2. The server validates input with shared Zod schemas. A future intake route may call an LLM on the server and return inferred fields for user review; the user must confirm them before calculation.
3. The deterministic TypeScript cost engine in `shared` calculates estimates from the verified price table. LLM output never performs arithmetic.
4. The server stores private lead details (`leads`) and a separately sanitized shareable report (`reports`) in Neon Postgres.
5. A public report route (`/r/:id`) will render crawler-readable metadata injected by Express alongside a dynamic Open Graph image. Email delivery will use Resend.

## Data model (Neon Postgres + Drizzle ORM)

Defined in [`server/src/db/schema.ts`](server/src/db/schema.ts) and generated as [`server/drizzle/0000_wooden_mercury.sql`](server/drizzle/0000_wooden_mercury.sql), with Zod validation schemas in [`shared/src/report.ts`](shared/src/report.ts):

- `reports`: `id` (`text` primary key, 21-char unguessable nanoid), `workload` (`jsonb` `WorkloadLine[]`), `result` (`jsonb` `EngineResult`), `created_at` (`timestamptz`).
- `leads`: `id` (`text` primary key), `email` (`text`), `company` (`text` nullable), `role` (`text` nullable), `spend_band` (`text` nullable), `report_id` (`text` FK -> `reports.id` on delete cascade), `created_at` (`timestamptz`).
- `llm_spend`: `day` (`date` primary key), `spend_usd` (`numeric(12,6)`), updated atomically via `INSERT ... ON CONFLICT (day) DO UPDATE SET spend_usd = llm_spend.spend_usd + $1 WHERE ... <= $3`.
- `rate_limits`: `key` (`text` primary key), `window_start` (`timestamptz`), `count` (`integer`).

## Stack rationale

- **React + Vite + TypeScript + Tailwind (vs. Next.js):** The interactive workload calculator, results charts, and instant recalculation run purely client-side using `@credex/shared` without needing React Server Components or a separate Next.js server runtime. Using React + Vite lets Express serve both the API and the compiled static SPA from one Render Node process. For public share URLs (`/r/:id`), social crawlers do not execute client-side JavaScript, so Express will inject report-specific `<title>`, `<meta>`, and Open Graph (`og:image`, `og:description`) tags directly into the served HTML response before streaming it.
- **Express and Node.js:** A single TypeScript API process serves `/api/*` routes, crawler meta-tag injection, and static client assets cleanly in production.
- **Shared Zod schemas:** Server validation, Postgres JSONB contracts, and client types derive from a single source in `/shared`.
- **Neon Postgres and Drizzle ORM (PERN stack — Postgres, Express, React, Node):** Switched from MongoDB Atlas on 2026-12-16. Neon Postgres is a real managed backend and fits this application's mixed data model: `jsonb` columns for nested `reports.workload` and `reports.result` payloads, relational `leads` referencing `reports` for funnel queries, atomic `INSERT ... ON CONFLICT DO UPDATE` counters for `llm_spend` and `rate_limits`, and versioned SQL migrations.
- **Vitest, ESLint, and Prettier:** Automated tests and consistent static checks run from the monorepo root.

## Bounded AI cost and latency (planned)

There is no LLM route yet; `AI_ENABLED` defaults to `"false"`. The `llm_spend` table and atomic `recordDailyLlmSpend` SQL guard (`INSERT ... ON CONFLICT DO UPDATE` bounded by a `$5` default daily cap) are implemented in `server/src/db/spend.ts`. The planned intake endpoint will add an input-length cap, per-IP rate limiting via `rate_limits`, a strict output schema, and a timeout. If disabled, invalid, timed out, or over budget, it will fall back to manual entry. API keys stay server-side.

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
