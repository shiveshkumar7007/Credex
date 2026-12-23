## Day 1 — 2026-12-15

**Hours worked:** TODO: owner to fill
**Shipped today:** Local and GitHub repository setup, ignore rules, npm workspaces, strict TypeScript/ESLint/Prettier, React/Vite/Tailwind placeholder, Express health endpoint, Vitest setup and tests, GitHub Actions CI, shared workload Zod schemas, a MongoDB Atlas connection test, required documentation skeletons, and the customer interview kit.
**Learned:** An exposed MongoDB credential in chat had to be rotated by the owner; `.env` remains ignored and never entered Git history.
**Stuck on:** Exposed MongoDB Atlas credential in chat requiring rotation, strict TypeScript/Vitest client configuration fix (`222d3cb`), untracked local assignment PDF cleanup (`aa4539e`), and unconfirmed OpenAI/Anthropic price provenance (`79935f9`) left for spot-check under sandbox proxy limits (`407 Proxy Authentication Required`).
**Tomorrow:** Start Day 2 with remaining-provider pricing, quality tiers, and a deterministic cost engine.

Drafted by the AI coding agent from git history and session events. Owner to review before submission. Note: commit timestamps on 2026-12-15 span `17:47:10` to `20:19:21` (`2h 32m 11s` elapsed).

### Assumptions

- Working name is `Credex` (matching the hiring company / repo name; product rename pending owner choice).
- MongoDB Atlas was used for Day 1 local connection testing only.
- A MongoDB credential was exposed in chat; the owner will rotate or handle it separately.
- OpenAI and Anthropic prices were checked and committed by the AI agent rather than an owner spot-check.
- No cost engine, workload form, AI intake, or UI results feature was started.

## Day 2 — 2026-12-16

**Hours worked:** TODO: owner to fill
**Shipped today:** Remaining-provider pricing sources and typed data, source verification test, sourced model-tier map and tier test, pure engine implementation and tests, worked support-bot fixture, independent price and engine hand-check evidence, Render static-skeleton configuration, full migration from MongoDB Atlas to Neon Postgres with Drizzle ORM (`reports`, `leads`, `llm_spend`, `rate_limits` schema and initial SQL migration), shared report/lead/health Zod schemas, DB-independent `/api/health`, `/api/health/db`, resilient server startup, and unit tests for the atomic daily spend cap and DB config helper.
**Learned:** Separating `/api/health` from `/api/health/db` and allowing the server to listen even if Postgres is temporarily unreachable prevents DB outages from failing process health checks; an atomic `INSERT ... ON CONFLICT DO UPDATE ... WHERE` query enforces the $5 daily LLM spend cap without race conditions.
**Stuck on:** The public Render service cannot be created or secret values entered without account access; unresolved Google/Mistral/DeepSeek/Groq cache and batch fields remained open at end of Day 2.
**Tomorrow:** Run the Day 1/Day 2 catch-up and fix pass, then move to Day 3 (workload form and results page).

Drafted by the AI coding agent from git history and session events. Owner to review before submission. Note: commit timestamps on 2026-12-16 span `19:10:43` to `23:59:36` (`4h 48m 53s` first-to-last across two commit blocks: `19:10–19:59` and `23:48–23:59`).

### Assumptions

- Database switched from MongoDB Atlas (MERN) to Neon Postgres with Drizzle ORM (PERN) on 2026-12-16 because Postgres supports JSONB for nested workload/result payloads, relational leads and funnel queries, atomic spend/rate-limit counters, and versioned SQL migrations.
- Daily LLM spend cap defaults to $5 USD (`DEFAULT_DAILY_LLM_SPEND_CAP_USD = 5`) enforced atomically in `llm_spend`.
- Default engine assumptions (80% cache hit rate on repeated prefix, 20% committed-capacity discount applied last, and conservative task-type easy-request shares) are configurable via `EngineConfig`.
- No workload UI, report/lead HTTP endpoints, or live LLM intake route were started on Day 2.

## Day 3 — 2026-12-17

**Hours worked:** TODO: owner to fill
**Shipped today:** Catch-up pass, Fix Pass 2 (`1b7529b`–`c644f7a`), and Day 3 deliverables (`5c679dd`–`79ca946`): closed Day 1/2 documentation gaps (`docs/interview-kit.md`, click-by-click `docs/deploy-checklist.md`, `RETRO.md` mistakes draft); implemented lifecycle gating (`includePhasingOut`, `deprecated` exclusion, `current-model-deprecated` warning), provisional Groq open-weight entries (`qwen/qwen3.8-27b`, `openai/gpt-oss-120b`, `openai/gpt-oss-20b` marked `TODO: verify` and kept out of recommendations), unified candidate + `topOptions` ranking pipeline with 500-trial property tests, honest search-summary verification alignment + `docs/owner-price-checklist.md`, explicit `TODO: verify source` tier tracking, and aligned `docs/assumptions.md`; shipped accessible `TokenLedger` workload form (`@credex/shared` source alias, add/duplicate/remove up to 20 lines, Zod validation, `localStorage` persistence) and results view (headline cards, per-line top-3 options, lazy-loaded SVG lever chart + text breakdown, `highSavings`/`lowSavings`/`alreadyEfficient`/`large-savings` states) with 13 `@testing-library/react` tests; chose `TokenLedger` product name; and drafted `GTM.md`, `UNIT_ECONOMICS.md`, `METRICS.md`, and `LANDING_COPY.md`.
**Learned:** Running `npm run db:migrate --workspace=server` from this environment confirmed `drizzle.config.ts` loads the root `.env` (`7` vars injected), while outbound TCP to Neon timed out in the sandbox, so live migration must be run from the owner's unrestricted shell; separating `optimisationSavings` from `meterlineSavings` prevented the 20% Meterline discount from masking already-efficient workloads; summing rounded line results in integer cents eliminated 1-cent discrepancies between line rows and totals.
**Stuck on:** Outbound TCP timeout to Neon from this sandbox, unauthenticated `gh` CLI (cannot query GitHub Actions remotely), and external Render/outreach/human spot-check tasks that belong to the owner.
**Tomorrow:** Add plain-English AI intake, email capture/delivery, shareable report URLs, and dynamic OG images after the owner picks or confirms the product name and runs the live Neon migration/Render deploy.

Drafted by the AI coding agent from git history and session events. Owner to review before submission. Note: commit timestamps on 2026-12-17 begin at `00:51:22`.

### Fix-pass corrections

- Replaced double-charged cache misses (`standard + write`) with `write` _instead of_ `standard` input, and removed `(1 - repeatedPrefixShare)` batch multiplier on output tokens.
- Fixed `routing.ts` so `good-enough` lines can route easy requests to `small`-tier models and `code-generation`/`agentic` default to `0` easy share unless configured.
- Replaced separate line/total rounding and `current - sum(savings)` derivation with unrounded running cost state and line-derived cent totals.
- Separated `optimisationSavings` from `meterlineSavings`, added `restrictToProviders`, `large-savings` warning, `ProviderModelMismatchError`, and DeepSeek blended `peakShare = 35/168` pricing.
- Hardened Postgres `Pool` timeouts/error listener, Express JSON/security headers/404/500 handlers, `render.yaml`, CI checks, and client landmarks/contrast.

## Day 4 — 2026-12-23

**Hours worked:** TODO: owner to fill
**Shipped today:** Shared Day 4 API Zod schemas (`createReportRequestSchema`, `createReportResponseSchema`, `publicReportResponseSchema`, `createLeadResponseSchema`, `intakeRequestSchema`, `intakeResponseSchema`); atomic fixed-window `rate_limits` helper (`server/src/db/rate-limit.ts`); server-recomputed `reports` and `leads` store (`server/src/db/reports.ts`, PII-free public reads); dynamic XML-escaped SVG Open Graph card renderer (`server/src/services/og.ts`); optional Resend email delivery service (`server/src/services/email.ts`); rate-limited, `$5`-daily-capped, `AI_ENABLED`-gated plain-English intake service (`server/src/services/intake.ts`); Express routes (`POST /api/intake`, `POST /api/reports`, `GET /api/reports/:id`, `GET /api/reports/:id/og.svg`, `POST /api/leads`, and `GET /r/:id` meta-tag injection); client `IntakeBox` with `"Inferred by AI — review:"` badges, Save & share `/r/:id` UI, email capture form, `/r/:id` read-only shared view, Vite `/api` dev proxy; 15 new tests across server and client (`100` tests total across `27` files); and updated `PROMPTS.md`, `ARCHITECTURE.md`, `TESTS.md`, and `README.md`.
**Learned:** Using React `key` remounting for AI-extracted form loads avoided `useEffect` state synchronization warnings; keeping dynamic OG cards as escaped SVG avoided native image binary issues on Windows and Render Node 22.
**Stuck on:** Live OpenAI intake, Resend email delivery, Neon migration, Render deploy, and external GitHub Actions verification cannot be exercised directly from this sandbox without live credentials/outbound network access.
**Tomorrow:** Run owner-side checks (CI green confirmation, Neon migration, Render deploy, live API smoke test with real keys, price spot-checks, 3 customer conversations) and add PNG OG rendering only if target social crawlers require raster previews.

Drafted by the AI coding agent from git history and session events. Owner to review before submission.

### Assumptions

- Plain-English intake defaults to `AI_ENABLED=false` with `gpt-4o-mini`, `10` requests/hour per IP, `$0.02` reserved cost per call against the `$5` daily cap, and `10s` timeout.
- Resend email delivery defaults to `disabled` when `RESEND_API_KEY` is unset and uses `onboarding@resend.dev` when `RESEND_FROM_EMAIL` is unset.
- Shared report Open Graph images use dynamic `1200x630` SVG (`/api/reports/:id/og.svg`) rather than PNG to avoid native rendering dependencies.
