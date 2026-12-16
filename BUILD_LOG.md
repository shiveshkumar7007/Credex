## Day 1 — 2026-12-15

**Hours worked:** ~2.5 hours (estimated from first and last commit timestamps; owner to confirm)
**Shipped today:** Local and GitHub repository setup, ignore rules, npm workspaces, strict TypeScript/ESLint/Prettier, React/Vite/Tailwind placeholder, Express health endpoint, Vitest setup and tests, GitHub Actions CI, shared workload Zod schemas, a MongoDB Atlas connection test, required documentation skeletons, and the customer interview kit.
**Learned:** A credential was exposed in chat and was removed from Git history consideration; .env remains ignored and untracked.
**Stuck on:** Draft — owner to edit in their own words.
**Tomorrow:** Start Day 2 with remaining-provider pricing, quality tiers, and a deterministic cost engine.

Drafted by the AI coding agent from git history and session events. Owner to review before submission.

### Assumptions

- Product name is Credex, matching the repository name.
- MongoDB Atlas was used for Day 1 local connection testing only.
- A MongoDB credential was exposed in chat; the owner will rotate or handle it separately.
- OpenAI and Anthropic prices were checked and committed by the AI agent rather than an owner spot-check.
- No cost engine, workload form, AI intake, or UI results feature was started.

## Day 2 — 2026-12-16

**Hours worked:** ~4.8 hours (estimated from first and last commit timestamps: 19:10–23:59; owner to confirm)
**Shipped today:** Remaining-provider pricing sources and typed data, source verification test, sourced model-tier map and tier test, pure engine implementation and tests, worked support-bot fixture, independent price and engine hand-check evidence, Render static-skeleton configuration, full migration from MongoDB Atlas to Neon Postgres with Drizzle ORM (`reports`, `leads`, `llm_spend`, `rate_limits` schema and initial SQL migration), shared report/lead/health Zod schemas, DB-independent `/api/health`, `/api/health/db`, resilient server startup, and unit tests for the atomic daily spend cap and DB config helper.
**Learned:** Separating `/api/health` from `/api/health/db` and allowing the server to listen even if Postgres is temporarily unreachable prevents DB outages from failing process health checks; an atomic `INSERT ... ON CONFLICT DO UPDATE ... WHERE` query enforces the $5 daily LLM spend cap without race conditions.
**Stuck on:** The public Render service cannot be created or secret values entered without account access; unresolved Google/Mistral/DeepSeek/Groq cache and batch fields remain TODO.
**Tomorrow:** Complete public Render deployment, apply the initial Postgres migration against the live Neon database, run the deployed health and page smoke checks, and start the workload UI and report persistence routes.

Drafted by the AI coding agent from git history and session events. Owner to review before submission.

### Assumptions

- Database switched from MongoDB Atlas (MERN) to Neon Postgres with Drizzle ORM (PERN) on 2026-12-16 because Postgres supports JSONB for nested workload/result payloads, relational leads and funnel queries, atomic spend/rate-limit counters, and versioned SQL migrations.
- Daily LLM spend cap defaults to $5 USD (`DEFAULT_DAILY_LLM_SPEND_CAP_USD = 5`) enforced atomically in `llm_spend`.
- Default engine assumptions (80% cache hit rate on repeated prefix, 20% committed-capacity discount applied last, and conservative task-type easy-request shares) are configurable via `EngineConfig`.
- Groq-hosted Llama pricing and unresolved cache/batch fields remain marked `TODO: verify` until live official tables can be confirmed.
- No workload UI, report/lead HTTP endpoints, or live LLM intake route were started today.
