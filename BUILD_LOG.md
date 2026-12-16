## Day 1 — 2026-12-15

**Hours worked:** ~2.5 hours (`20:19:21 - 17:47:10 = 2h 32m 11s`, derived from first commit `e4f12ab` to last commit `1077083` on 2026-12-15; owner to confirm)
**Shipped today:** Local and GitHub repository setup, ignore rules, npm workspaces, strict TypeScript/ESLint/Prettier, React/Vite/Tailwind placeholder, Express health endpoint, Vitest setup and tests, GitHub Actions CI, shared workload Zod schemas, a MongoDB Atlas connection test, required documentation skeletons, and the customer interview kit.
**Learned:** An exposed MongoDB credential in chat had to be rotated by the owner; `.env` remains ignored and never entered Git history.
**Stuck on:** Draft — owner to edit in their own words.
**Tomorrow:** Start Day 2 with remaining-provider pricing, quality tiers, and a deterministic cost engine.

Drafted by the AI coding agent from git history and session events. Owner to review before submission.

### Assumptions

- Working name is `Credex` (matching the hiring company / repo name; product rename pending owner choice).
- MongoDB Atlas was used for Day 1 local connection testing only.
- A MongoDB credential was exposed in chat; the owner will rotate or handle it separately.
- OpenAI and Anthropic prices were checked and committed by the AI agent rather than an owner spot-check.
- No cost engine, workload form, AI intake, or UI results feature was started.

## Day 2 — 2026-12-16

**Hours worked:** ~1.0 hour active across two commit blocks (`19:10:43–19:59:06` = `48m 23s` and `23:48:17–23:59:36` = `11m 19s`; `4h 48m 53s` = `~4.8 hours` first-to-last elapsed from `c3a4b1a` to `7312484`; owner to confirm)
**Shipped today:** Remaining-provider pricing sources and typed data, source verification test, sourced model-tier map and tier test, pure engine implementation and tests, worked support-bot fixture, independent price and engine hand-check evidence, Render static-skeleton configuration, full migration from MongoDB Atlas to Neon Postgres with Drizzle ORM (`reports`, `leads`, `llm_spend`, `rate_limits` schema and initial SQL migration), shared report/lead/health Zod schemas, DB-independent `/api/health`, `/api/health/db`, resilient server startup, and unit tests for the atomic daily spend cap and DB config helper.
**Learned:** Separating `/api/health` from `/api/health/db` and allowing the server to listen even if Postgres is temporarily unreachable prevents DB outages from failing process health checks; an atomic `INSERT ... ON CONFLICT DO UPDATE ... WHERE` query enforces the $5 daily LLM spend cap without race conditions.
**Stuck on:** The public Render service cannot be created or secret values entered without account access; unresolved Google/Mistral/DeepSeek/Groq cache and batch fields remained open at end of Day 2.
**Tomorrow:** Run the Day 1/Day 2 catch-up and fix pass, then move to Day 3 (workload form and results page).

Drafted by the AI coding agent from git history and session events. Owner to review before submission.

### Assumptions

- Database switched from MongoDB Atlas (MERN) to Neon Postgres with Drizzle ORM (PERN) on 2026-12-16 because Postgres supports JSONB for nested workload/result payloads, relational leads and funnel queries, atomic spend/rate-limit counters, and versioned SQL migrations.
- Daily LLM spend cap defaults to $5 USD (`DEFAULT_DAILY_LLM_SPEND_CAP_USD = 5`) enforced atomically in `llm_spend`.
- Default engine assumptions (80% cache hit rate on repeated prefix, 20% committed-capacity discount applied last, and conservative task-type easy-request shares) are configurable via `EngineConfig`.
- No workload UI, report/lead HTTP endpoints, or live LLM intake route were started on Day 2.

## Catch-up and fix pass — 2026-12-17 (pre-Day 3)

**Hours worked:** ~0.3 hours (`01:08:54 - 00:51:22 = 17m 32s` from `1b7529b` through `5a88c46`, plus final docs commit; owner to confirm)
**Shipped today:** Fixed cost engine bugs (candidate selection after caching+batch, `current-below-requirement` warning instead of upgrading to a pricier model, cache misses paying write rate instead of standard input, batch applied to all batchable input+output tokens with provider stacking rules, routing targeting small-tier models and firing on mid-tier chat, running unrounded cost state, largest-remainder cent rounding at the presentation boundary, long-context pricing + warning, `alreadyEfficient` flag, 1–20 line validation, typed `UnknownModelError`), added 100-trial seeded property tests, expanded `shared/scripts/hand-check.ts` + `npm run hand-check`, completed Groq Llama / Google Gemini 4 / Claude Fable 5.2 / Mistral batch / DeepSeek off-peak pricing and model-doc/Arena-backed tiers, added `scripts/smoke.mjs`, updated CI with `format:check`/`build`/`smoke`, added `docs/deploy-checklist.md`, fixed `drizzle.config.ts` root `.env` loading, fixed client `<header>`/`<footer>` landmarks and contrast, and updated `ARCHITECTURE.md` and `TESTS.md`.
**Learned:** Running `npm run db:migrate --workspace=server` from this environment confirmed `drizzle.config.ts` loads the root `.env` (`7` vars injected), while outbound TCP to Neon timed out in the sandbox, so live migration must be run from the owner's unrestricted shell; in the engine, independent 2-decimal rounding caused a 1-cent discrepancy until largest-remainder cent allocation was introduced.
**Stuck on:** Outbound TCP timeout to Neon from this sandbox, unauthenticated `gh` CLI (cannot query GitHub Actions remotely), and external Render/outreach/human spot-check tasks that belong to the owner.
**Tomorrow:** Day 3 (workload form, results page, and report/lead flows) after the owner chooses a product name and runs the live Neon migration/Render deploy.

Drafted by the AI coding agent from git history and session events. Owner to review before submission.

### Catch-up pass corrections

- Replaced double-charged cache misses (`standard + write`) with `write` _instead of_ `standard` input.
- Removed the erroneous `(1 - repeatedPrefixShare)` batch multiplier on output tokens and added provider-accurate stacking (`stacksBatchWithCaching = true` only for Anthropic).
- Fixed `routing.ts` so `good-enough` lines can route easy requests to `small`-tier models and `code-generation`/`agentic` default to `0` easy share unless configured.
- Replaced premature `.toFixed(10)` rounding and `current - sum(savings)` final-cost derivation with an unrounded running cost state and boundary largest-remainder cent reconciliation.
- Replaced stale Gemini 2.5 Pro/Flash entries with Gemini 4 Carbon/Hydrogen, added missing `claude-fable-5-2`, added real Groq Llama pricing, removed `hostedLlamaTodoModels`, and made `getModelTier` throw on missing placements.
- Fixed `render.yaml` quoting + pinned `NODE_VERSION`, fixed `client/src/App.tsx` landmarks and footer contrast, replaced `client/README.md` Vite boilerplate, fixed `ARCHITECTURE.md` Mermaid labels + Vite vs Next.js rationale, and corrected `BUILD_LOG.md` calculations.
