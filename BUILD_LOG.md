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

**Hours worked:** ~0.8 hours (estimated from first and last commit timestamps: 19:10–19:59; owner to confirm)
**Shipped today:** Neon Postgres connection migration, remaining-provider pricing sources and typed data, source verification test, sourced model-tier map and tier test, pure engine implementation and tests, worked support-bot fixture, independent price and engine hand-check evidence, and Render static-skeleton configuration.
**Learned:** The first Neon/Postgres startup succeeded with a `SELECT 1` ping and the health endpoint returned `{"status":"ok"}`; the second provider's pricing required a manual source due to schema changes; and the engine's pure TypeScript implementation passed all tests.
**Stuck on:** The public Render service cannot be created or secret values entered without account access; unresolved Google/Mistral/DeepSeek/Groq cache and batch fields remain TODO.
**Tomorrow:** Complete public Render deployment, run the deployed health and page smoke checks, finish documentation consistency, and start the next planned feature only after verification.

Drafted by the AI coding agent from git history and session events. Owner to review before submission.

### Assumptions

- Product name is Credex, matching the repository name.
- MongoDB Atlas was used for Day 1 local connection testing only.
- A MongoDB credential was exposed in chat; the owner will rotate or handle it separately.
- OpenAI and Anthropic prices were checked and committed by the AI agent rather than an owner spot-check.
- No cost engine, workload form, AI intake, or UI results feature was started.
