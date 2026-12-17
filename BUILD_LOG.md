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
**Shipped today:** Catch-up and fix passes 1 & 2 (`1b7529b` through `eac78f1` and Day 3 documentation/tier/cleanup commits): fixed cache-miss write replacement, batch calculation including output tokens with provider stacking rules, small-tier routing, post-cache+batch candidate selection, running unrounded cost state, largest-remainder line-to-total cent reconciliation, `optimisationSavings` vs `meterlineSavings` separation for `alreadyEfficient`, `EngineConfig.restrictToProviders`, `large-savings` warning, `ProviderModelMismatchError` + schema refinement, DeepSeek blended peak/off-peak pricing (`peakShare = 35/168`), honest unchanged-recommendation reasons, 200-trial seeded property tests, expanded `hand-check.ts` + `npm run hand-check`, completed Groq Llama / Google Gemini 4 / Claude Fable 5.2 / Mistral batch pricing, strict `getModelTier` lookup, Postgres `Pool` timeouts and idle error listener, Express hardening (`trust proxy`, `express.json`, JSON 400/404/500 handlers, security headers, missing client fallback), `scripts/smoke.mjs`, CI `format:check`/`build`/`smoke`, `docs/deploy-checklist.md`, `drizzle.config.ts` root `.env` loading, client landmarks/contrast, and `ARCHITECTURE.md`/`TESTS.md`/`README.md` updates.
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
