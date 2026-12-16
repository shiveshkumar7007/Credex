# Architecture

## Planned system

```mermaid
flowchart LR
  Visitor[Visitor browser]
  Client[React + Vite client]
  API[Express API]
  Shared[Shared Zod schemas]
  Intake[Plain-English intake route\nplanned; server-only LLM call]
  Engine[Deterministic cost engine\nimplemented in shared; no LLM math]
  Postgres[(Neon Postgres\nreports, leads, llm_spend, rate_limits)]
  Report[Public report route\nplanned; sanitized data]
  OG[Dynamic OG image\nplanned]
  Mail[Resend email\nplanned]

  Visitor --> Client
  Client -->|manual workload or intake text| API
  API --> Shared
  API --> Intake
  Intake -->|validated fields for review| Client
  Client -->|confirmed workload| API
  API --> Engine
  Engine -->|calculation result| API
  API --> Postgres
  API -->|save report / lead| Postgres
  Client -->|email request| API
  API --> Mail
  Visitor -->|/r/:id| Report
  Report --> Postgres
  Report --> OG
  Report -->|Run yours| Client
```

**Implemented through Day 2:** React/Vite placeholder, Express `GET /api/health` (independent of DB) and `GET /api/health/db` (Neon Postgres ping), resilient startup that keeps the HTTP server running if Postgres is temporarily unreachable, Drizzle ORM client and initial SQL migration (`reports`, `leads`, `llm_spend`, `rate_limits`), shared Zod schemas, verified pricing/tier tables, and the deterministic cost engine in `shared`. The intake route, report/lead API routes, UI form/results, email delivery, and OG image endpoint remain planned.

## Data flow (planned)

1. The visitor enters a workload manually or describes it in plain English.
2. The server validates input with shared Zod schemas. A future intake route may call an LLM on the server and return inferred fields for user review; the user must confirm them before calculation.
3. A deterministic TypeScript cost engine will calculate estimates from the verified price table. LLM output will never perform the arithmetic.
4. The server stores private lead details and a separately sanitized shareable report in Neon Postgres.
5. A public report route will render crawler-readable metadata and a dynamic Open Graph image. Email delivery will use Resend.

## Stack rationale

- **React, Vite, TypeScript, Tailwind:** client-side development with strict typing and utility CSS; the current page is only a placeholder.
- **Express and Node.js:** a single TypeScript API process can serve routes and, in deployment, the built client.
- **Shared Zod schemas:** server validation and client types derive from a single source.
- **Neon Postgres and Drizzle ORM (PERN stack — Postgres, Express, React, Node):** switched from MongoDB Atlas on 2026-12-16. Neon Postgres is a real managed backend and fits this application's mixed data model: `jsonb` columns for nested `reports.workload` and `reports.result` payloads, relational `leads` referencing `reports` for funnel queries, atomic `INSERT ... ON CONFLICT DO UPDATE` counters for `llm_spend` and `rate_limits`, and versioned SQL migrations that match the brief's examples. Shared Zod schemas in `/shared` remain the single source of truth for validation.
- **Vitest, ESLint, and Prettier:** automated tests and consistent static checks run from the monorepo root.

## Bounded AI cost and latency (planned)

There is no LLM route yet; `AI_ENABLED` defaults to `false`. The `llm_spend` table and atomic `recordDailyLlmSpend` SQL guard (`INSERT ... ON CONFLICT DO UPDATE` bounded by a `$5` default daily cap) are implemented in `server/src/db/spend.ts`. The planned intake endpoint will add an input-length cap, per-IP rate limiting via `rate_limits`, a strict output schema, and a timeout. If disabled, invalid, timed out, or over budget, it will fall back to manual entry. API keys stay server-side.

## Scaling to 10,000 reports per day (future plan)

First measure request volume, database query latency, and connection counts. Then use indexed report lookup fields, keep one reusable PostgreSQL pool per server process, horizontally scale stateless Express instances, and move email/OG generation to bounded background jobs if synchronous latency warrants it. Add cache/CDN delivery for public report assets and review Neon Postgres capacity from observed data before changing pool or cluster settings. These are plans, not tested capacity claims.

## Cost engine lever order

1. Downgrade first: choose the cheapest priced model meeting the task and quality tier. This is the largest safe baseline after quality eligibility.
2. Caching second: apply only to repeated-prefix input on the downgraded model, using its cache-read/write price and explicit 80% cache-hit assumption.
3. Batch third: apply to the batchable share of remaining cost, using the downgraded model's batch discount. Batch is not stacked with caching on repeated-prefix tokens; this implementation uses the better lever sequence documented in code.
4. Routing fourth: route a conservative task-type easy-share to a smaller acceptable model; skip when the step-1 model is already the smallest acceptable model.
5. Committed capacity last: subtract the flat 20% Meterline assumption from the remainder only.

The sum of marginal lever savings reconciles exactly to current minus final cost. Savings are clamped at zero and final spend is never negative.
