# Architecture

## Planned system

```mermaid
flowchart LR
  Visitor[Visitor browser]
  Client[React + Vite client]
  API[Express API]
  Shared[Shared Zod schemas]
  Intake[Plain-English intake route\nplanned; server-only LLM call]
  Engine[Deterministic cost engine\nplanned; no LLM math]
  Postgres[(Neon Postgres)]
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

**Implemented on Day 1:** React/Vite placeholder, Express `GET /api/health`, shared Zod workload schemas, and Neon Postgres connection/ping at server startup. Other diagram components are planned, not current functionality.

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
- **Neon Postgres:** a managed, externally hosted database provides durable persistence and server-side document storage; it is a real backend, not browser-only local storage. The assignment permits a backend of the developer's choice, and this project uses the MERN stack.
- **Vitest, ESLint, and Prettier:** automated tests and consistent static checks run from the monorepo root.

## Bounded AI cost and latency (planned)

There is no LLM route yet; `AI_ENABLED` defaults to `false`. The planned endpoint will have an input-length cap, per-IP rate limiting, a strict output schema, a timeout, and an atomic Neon Postgres daily spend counter with a hard $5 cap. If disabled, invalid, timed out, or over budget, it will fall back to manual entry. API keys stay server-side.

## Scaling to 10,000 reports per day (future plan)

First measure request volume, database query latency, and connection counts. Then use indexed report lookup fields, keep one reusable PostgreSQL pool per server process, horizontally scale stateless Express instances, and move email/OG generation to bounded background jobs if synchronous latency warrants it. Add cache/CDN delivery for public report assets and review Neon Postgres capacity from observed data before changing pool or cluster settings. These are plans, not tested capacity claims.

## Cost engine lever order

1. Downgrade first: choose the cheapest priced model meeting the task and quality tier. This is the largest safe baseline after quality eligibility.
2. Caching second: apply only to repeated-prefix input on the downgraded model, using its cache-read/write price and explicit 80% cache-hit assumption.
3. Batch third: apply to the batchable share of remaining cost, using the downgraded model's batch discount. Batch is not stacked with caching on repeated-prefix tokens; this implementation uses the better lever sequence documented in code.
4. Routing fourth: route a conservative task-type easy-share to a smaller acceptable model; skip when the step-1 model is already the smallest acceptable model.
5. Committed capacity last: subtract the flat 20% Meterline assumption from the remainder only.

The sum of marginal lever savings reconciles exactly to current minus final cost. Savings are clamped at zero and final spend is never negative.
