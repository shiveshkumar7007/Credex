# Architecture

## System topology

```mermaid
flowchart LR
  Visitor["Visitor browser"]
  Client["React + Vite + Tailwind SPA<br/>(client/)"]
  API["Express 5 API + static host<br/>(server/, single Node 22.22.0 process)"]
  Shared["Shared schemas & deterministic engine<br/>(shared/, zero LLM math)"]
  Intake["Plain-English intake<br/>POST /api/intake (AI_ENABLED gated)"]
  LLM["LlmClient fetch adapter<br/>(OpenAI / Gemini / Anthropic)"]
  Postgres[("Neon Postgres + Drizzle ORM<br/>reports, leads, llm_spend, rate_limits")]
  Share["Public report HTML route<br/>GET /r/:id (meta injection, noindex 404)"]
  OG["PNG OG renderer<br/>GET /og/:id.png (satori + resvg + Inter)"]
  Mail["Resend REST API<br/>(optional EMAIL_FROM + RESEND_API_KEY)"]

  Visitor --> Client
  Client -->|"GET /api/config, POST /api/intake"| API
  Client -->|"local calculation"| Shared
  API --> Shared
  API --> Intake
  Intake -->|"rate_limits + llm_spend guard"| Postgres
  Intake -->|"untrusted text in XML delimiters"| LLM
  Client -->|"POST /api/reports, POST /api/leads"| API
  API -->|"recompute & save"| Postgres
  API -->|"optional async send"| Mail
  Visitor -->|"/r/:id"| Share
  Share --> Postgres
  Share -->|"og:image"| OG
  OG --> Postgres
```

## Plain-English intake to shared report flow

```mermaid
sequenceDiagram
  actor User as Visitor
  participant UI as React Client
  participant API as Express API
  participant DB as Neon Postgres
  participant LLM as LlmClient Provider

  User->>UI: Paste plain-English workload (<=1000 chars)
  UI->>API: POST /api/intake { text }
  API->>DB: Atomic IP rate limit + daily request count + $2-$5 spend reserve
  alt AI disabled, capped, timeout, or invalid output
    API-->>UI: { ok: false, reason, message }
    UI-->>User: Clear fallback message -> manual form
  else Validated extraction
    API->>LLM: Delimited prompt + JSON request (10s AbortController)
    LLM-->>API: JSON candidate lines (nullable modelHint)
    API->>API: Zod validate + deterministic resolveModelHint alias map
    API-->>UI: { ok: true, lines, assumptions, confidence }
    UI-->>User: Editable review table (inferred badges, NO math yet)
  end
  User->>UI: Confirm/edit fields & click Calculate savings
  UI->>UI: calculateEngine(lines) deterministically in shared
  User->>UI: Save & share (email optional, after results)
  UI->>API: POST /api/reports { workload, restrictToProviders }
  API->>API: Recompute calculateEngine server-side
  API->>DB: INSERT reports (21-char nanoid)
  API-->>UI: { id, url, sharePath, result }
```

**Implemented through Day 6 + Decision Platform Upgrade (`TokenLedger`):** React/Vite/Tailwind lime-and-white UI (`client/`), shared Zod schemas, expanded multi-host pricing/tier catalog (`10` providers / `32` entries distinguishing model creators from hosting providers, with `14` unverified entries gated out by default), date-aware deterministic 5-lever engine + hard capability constraints + Pareto frontier + strategy scenarios + 3/6/12-month forecasting + consent-gated sample evaluation contract + 12-section decision-grade report (`shared/`), pricing refresh diff/hold workflow (`shared/src/pricing-workflow.ts`), Express 5 API with `compression()`, CSP + security headers, `/api/catalog`, `/api/reports/:id/decision`, immutable `/assets` caching, salted IP rate limits on `intake`/`reports`/`leads`, atomic `$2` default / `$5` clamped daily LLM spend cap, Drizzle ORM migrations `0000` & `0001` (`reports`, `leads`, `llm_spend`, `rate_limits`), lime-and-white `satori` + `@resvg/resvg-js` PNG OG rendering (`GET /og/:id.png`) and SVG OG (`GET /api/reports/:id/og.svg`), optional Resend email delivery, Express crawler meta injection (`GET /r/:id`, `noindex` `404` on missing IDs), and print-friendly `@media print` report styles.

## Data model (Neon Postgres + Drizzle ORM)

Defined in [`server/src/db/schema.ts`](server/src/db/schema.ts), migrated via `0000_wooden_mercury.sql` and `0001_skinny_black_knight.sql`, validated by [`shared/src/report.ts`](shared/src/report.ts):

- `reports`: `id` (`text` PK, 21-char unguessable nanoid), `workload` (`jsonb` `WorkloadLine[]`), `result` (`jsonb` `EngineResult`), `created_at` (`timestamptz`). Never stores email or company.
- `leads`: `id` (`text` PK), `email` (`text`), `company` (`text` nullable), `role` (`text` nullable), `spend_band` (`text` nullable), `report_id` (`text` FK -> `reports.id` on delete cascade), `intent` (`text`, `'report' | 'price-alert'`), `email_status` (`text`), `email_sent_at` (`timestamptz` nullable), `created_at` (`timestamptz`), unique index `(email, report_id, intent)`.
- `llm_spend`: `day` (`date` PK), `spend_usd` (`numeric(12,6)`), updated atomically via `INSERT ... ON CONFLICT (day) DO UPDATE ... WHERE spend_usd + $1 <= $3`.
- `rate_limits`: `key` (`text` PK), `window_start` (`timestamptz`), `count` (`integer`), updated atomically with fixed-window reset.

## Cost engine lever order

1. **Candidate selection / downgrade:** Filter active, verified models (`pricingVerified !== false`, `deprecated` excluded, `phasing-out`/`transition-recommended` excluded unless `includePhasingOut: true`; current model always kept as baseline fallback), honoring task tiers and `restrictToProviders`. Rank all candidates through the exact same full pipeline used for `topOptions`. Emit `current-below-requirement` or `current-model-deprecated` when applicable.
2. **Prompt caching (input side only):** Assumes `80%` hit rate on `repeatedPrefixShare` with provider TTL caveat. Cache misses pay `writePerMillion` _instead of_ standard input where charged. Explicit hourly storage (`cacheStoragePerMillionPerHour`) is subtracted (`720h/mo` default); net-negative caching clamps to `0`.
3. **Batch processing:** Applied to `batchableShare` across input and output tokens. Stacks with caching only where officially documented (Anthropic); otherwise takes the better rate on overlapping tokens (skipping cached overlap discount if caching clamped to `0` due to storage).
4. **Small-tier routing:** Routes conservative task-specific easy shares (`chat 20%`, `classification 30%`, `summarisation 10%`, `rag-qa 20%`, `code-generation 0%`, `agentic 0%`) to the cheapest eligible `small` model. Skipped for `must-stay-frontier` or when already cheapest.
5. **Committed capacity:** Flat `20%` assumed Meterline discount applied last to the remainder. Separated as `meterlineSavings` from `optimisationSavings` so `alreadyEfficient` (`optimisationSavings < 5%`) triggers honestly.

Unrounded arithmetic flows sequentially through `state_0 -> state_5`; presentation uses Hamilton largest-remainder cent allocation per line, and `totals` sum rounded lines in integer cents so charts and headlines reconcile exactly. Detailed defaults live in [docs/assumptions.md](./docs/assumptions.md).

## Bounded AI cost, abuse protection, and privacy

- `AI_ENABLED` defaults to `"false"`. Keys remain strictly server-side (`OPENAI_API_KEY`, `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`, `RESEND_API_KEY`, `DATABASE_URL`, `RATE_LIMIT_SALT`).
- `POST /api/intake`: `{ text }` (`10–1,000` chars, `20 KB` body cap), wrapped in `<user_workload_description>` tags with closing-tag stripping, `max_tokens: 1,200`, `10s` `AbortController` timeout, strict `intakeLlmOutputSchema` validation.
- Rate limits (`rate_limits`, SHA-256 salted IP hash via `RATE_LIMIT_SALT`): `10/hr` on `intake:<hash>`, `30/hr` on `reports:<hash>`, `20/hr` on `leads:<hash>` (production always uses the live Postgres pool).
- Hard spend & volume caps: `LLM_DAILY_CAP_USD` default `$2`, clamped `<= $5` (reserving `$0.02` atomically before each call), plus `100` daily intake requests/day (`intake-daily-count:<day>`).
- Lead protection: hidden `website` honeypot returns fake `201` storing nothing; duplicate `(email, report_id, intent)` returns `200` without re-inserting or re-emailing.
- Security headers: `Content-Security-Policy` (`default-src 'self'`, `script-src 'self'`, `frame-ancestors 'none'`), `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `X-Frame-Options: DENY`. Raw workload text, emails, and credentials are never logged.

## Failure modes and graceful degradation

| Failure                                              | Behaviour                                                                                                                          |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| AI disabled / missing key                            | `503 { ok: false, reason: 'ai-disabled' }`; UI directs user to manual form                                                         |
| Intake timeout / invalid JSON / schema mismatch      | `504`/`502` typed `{ ok: false, reason }`; manual form remains fully usable                                                        |
| Rate limit / spend cap / daily request cap hit       | `429` with `Retry-After`; upstream LLM is never called                                                                             |
| Postgres temporarily unreachable                     | Server still starts; `/api/health` stays `200`, `/api/health/db` returns `503` within ~`5s`, local browser calculations still work |
| Resend unset or HTTP error                           | Lead stays safely saved in Postgres; `email_status` recorded as `'disabled'` or `'failed'`                                         |
| OG PNG renderer busy (`>2` concurrent) or missing ID | Returns generic fallback PNG (`404` for unknown ID, `200` fallback on render error) without crashing                               |
| Corrupt `localStorage`                               | Discarded silently on load; form starts clean                                                                                      |

## Key engineering decisions and trade-offs

1. **Deterministic cost engine kept separate from AI.**
   - _Context:_ Visitors expect trustworthy dollar estimates from plain-English descriptions.
   - _Options:_ Ask an LLM to compute costs directly vs. extract parameters only and compute in TypeScript.
   - _Chosen:_ Pure deterministic TypeScript engine in `/shared`; LLM restricted to `POST /api/intake`.
   - _Trade-off:_ Slightly more schema/alias maintenance when new models release, in exchange for repeatable, testable math with zero hallucinated totals.
   - _Revisit if:_ Provider billing adds arbitrary runtime formulas unexpressible in structured tables.
2. **Shared Zod schemas & single-source engine in `/shared`.**
   - _Context:_ Client previews instantly while `POST /api/reports` must recompute authoritatively server-side.
   - _Options:_ Duplicate logic in client/server vs. shared workspace package.
   - _Chosen:_ `/shared` imported by Vite/Vitest source alias and compiled server `dist/`.
   - _Trade-off:_ Slightly stricter monorepo build/TS config, preventing client-server validation or calculation drift.
   - _Revisit if:_ Backend moves to a non-Node runtime.
3. **Deterministic `modelHint` alias map + mandatory review step.**
   - _Context:_ LLMs invent or confuse model IDs and omit unstated token counts.
   - _Options:_ Let the LLM output catalog IDs and auto-calculate vs. nullable `modelHint` mapped deterministically (`resolveModelHint`) into an editable review table.
   - _Chosen:_ Alias table + mandatory user confirmation before calculation (`inferred` flags kept until edited).
   - _Trade-off:_ Adds one confirmation click after intake, eliminating silent bogus calculations.
   - _Revisit if:_ Real user testing shows users want instant preview clearly watermarked "draft estimate".
4. **React + Vite + Express meta injection + `satori`/`resvg` PNG OG instead of Next.js.**
   - _Context:_ Interactive SPA calculator plus crawler-readable `/r/:id` previews and PNG cards.
   - _Options:_ Next.js SSR vs. single Render Express service hosting Vite build + injected meta + `satori`/`resvg`.
   - _Chosen:_ React + Vite + Express.
   - _Trade-off:_ Must maintain regex meta-injection and a `4–5s` cold-start native WASM/Rust PNG renderer, in exchange for a single simple deployment without RSC complexity.
   - _Revisit if:_ The product grows into many SEO-indexed SSR pages or heavy dynamic charting routes.
5. **Neon Postgres + Drizzle ORM (switched from MongoDB Atlas on 2026-12-16).**
   - _Context:_ Nested workload/result JSON alongside relational leads, dedupe constraints, and atomic counters.
   - _Options:_ MongoDB Atlas vs. Neon Postgres + Drizzle.
   - _Chosen:_ Neon Postgres (`jsonb` + relational FK + `ON CONFLICT DO UPDATE` + SQL migrations).
   - _Trade-off:_ Required re-scaffolding Day 1 DB code, gaining transactional uniqueness and race-free spend caps.
   - _Revisit if:_ Schema-free multi-region document requirements dominate.
6. **Exclude unverified and deprecated models from recommendations by default.**
   - _Context:_ Outbound fetches were blocked in the sandbox (`407`/timeout), leaving provisional Groq rates conflicting and several Llama models retired.
   - _Options:_ Recommend unverified prices anyway vs. gate them behind `pricingVerified !== false` and `lifecycleStatus`.
   - _Chosen:_ Gate out unverified/deprecated entries (while keeping them selectable as current baselines with warnings).
   - _Trade-off:_ Lower headline savings in demo workloads when the cheapest provider is unverified, preserving credibility and honest pricing provenance.
   - _Revisit when:_ Owner pastes official live pricing tables confirming Groq `gpt-oss` / `qwen3.8-27b` rates.

## Deployment topology & scaling to 10,000 reports/day

Single Render Node `22.22.0` web service (`render.yaml`, build: `npm ci && npm run build`, start: `npm run start --workspace=server`, health check: `/api/health`) connected to Neon Postgres. Required/optional env vars are listed in `.env.example` and [`docs/deploy-checklist.md`](docs/deploy-checklist.md).

To scale to `10,000` reports/day (planned, not load-tested): first measure query latency, pool saturation, and OG render times; then cache generated PNG OG buffers in object storage/CDN (eliminating repeated `satori`/`resvg` renders), move email delivery to a bounded queue, add read replicas or connection pooling (PgBouncer/Neon pooler), and horizontally scale stateless Express instances.
