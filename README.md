# TokenLedger — LLM Cost Optimizer & FinOps Workbench

**TokenLedger** is a free, open, deterministic LLM API cost optimizer and FinOps decision-support workbench for engineers, founders, and platform teams building on foundation models.

It helps teams answer _what they spend_, _why they spend it_, _which compatible alternatives make sense_, _when caching/batching/routing/self-hosting/fine-tuning actually pay off_, and _what to do next_ — with **zero LLM math** and transparent assumptions.

## Highlights

- **Multi-host model & pricing intelligence (`10` providers / `32` entries):** Covers OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, Groq, Together AI, Fireworks AI, xAI, and Cohere — separating model creators from hosting providers, modeling regional multipliers (`us-only` / `eu-only`), date-aware future pricing (`scheduledChanges`), and lifecycle gating (`deprecated` / `phasing-out` / `pricingVerified: false` excluded by default).
- **Deterministic 5-lever cost engine (`/shared`):** Sequential downgrade → prompt caching → batch processing → small-tier routing → assumed committed capacity, with Hamilton largest-remainder cent reconciliation so headlines and charts match to the exact cent.
- **Plain-English decision report:** Headline verdict, step-by-step savings receipt (`Start → −Step → Remaining → Final`), research-backed reality checks (`worth doing` / `watch out` / `skip for now`), 12-section engineering report, strategy scenario simulator, 3/6/12-month forecast bands, **Print / Save PDF**, and **CSV / JSON / Markdown** exports (with CWE-1236 CSV neutralization).
- **FinOps Workbench:** Interactive log-scaled **Pareto frontier** scatter plot, up-to-5-model token lifecycle cost matrix, **prompt caching break-even hit-rate slider**, **context-cliff alerts**, **Direct vs. Managed Router vs. Self-Hosted Proxy** overhead comparison, and unit-economics attribution (`$/active user`, `$/ticket`).
- **Research Lab ([RESEARCH.md](./RESEARCH.md)):** 5 interactive simulators grounded in **13 verified papers & frameworks** — _FrugalGPT_, _RouteLLM_, _Hybrid LLM_, _AutoMix_, _LLMLingua_, _LLMLingua-2_, _Prompt Cache_, _SGLang RadixAttention_, _GPTCache_, _Speculative Decoding_, _TALE_, _s1 Budget Forcing_, and _FinOps for AI_.
- **Optional plain-English AI intake:** Provider-agnostic `LlmClient` (`OpenAI` / `Gemini` / `Anthropic` + `FakeLlmClient`), prompt-injection delimiters, strict Zod validation, atomic daily spend cap (`$2` default, `$5` clamped), salted IP rate limits, and a mandatory editable review table before calculation.
- **Shareable reports & previews:** Public PII-free `/r/:id` snapshots stored in Neon Postgres (recomputed server-side), Express crawler meta injection (`noindex` 404 on missing IDs), lime-and-white dynamic PNG/SVG Open Graph cards (`/og/:id.png`), lead/price-alert capture with honeypot and optional Resend email delivery.
- **Lime-and-white + dark mode UI:** Responsive React/Vite/Tailwind design system with an accessible navbar Dark/Light toggle (`localStorage`-persisted, zero inline scripts for strict `script-src 'self'` CSP).

See [ARCHITECTURE.md](./ARCHITECTURE.md) for system design and trade-offs, [docs/assumptions.md](./docs/assumptions.md) for default modeling assumptions, [PRICING_SOURCES.md](./PRICING_SOURCES.md) for pricing provenance, and [RESEARCH.md](./RESEARCH.md) for the paper registry.

_Transparency note: Built by Shivesh with an AI coding agent; Shivesh owns, reviews, directs, and maintains the architecture, pricing policy, and verification standards._

## Quick start

Requirements: **Node.js 22.22.0** (matching `.nvmrc`, `.github/workflows/ci.yml`, and `render.yaml`; minimum `>=22.13.0`), npm, and a PostgreSQL connection string (e.g. Neon) for saving/sharing reports and rate limiting. Local calculator math works without a database.

1. Install dependencies from the repository root:

   ```powershell
   npm ci
   ```

2. Create a local `.env` and fill in `DATABASE_URL` (plus optional `AI_ENABLED`, `LLM_PROVIDER`, `LLM_MODEL`, `LLM_DAILY_CAP_USD`, `RATE_LIMIT_SALT`, `RESEND_API_KEY`, `EMAIL_FROM`, `PUBLIC_BASE_URL`, `BOOKING_URL` documented in `.env.example`). Never commit `.env`:

   ```powershell
   Copy-Item .env.example .env
   ```

3. Apply Postgres migrations (`0000` and `0001`):

   ```powershell
   npm run db:migrate --workspace=server
   ```

4. Run locally:

   ```powershell
   npm run dev --workspace=server
   npm run dev --workspace=client
   ```

   Or run the production build on a single port (`http://localhost:3000`):

   ```powershell
   npm run build
   npm run start --workspace=server
   ```

## Verification commands

- `npm run check:text` — verifies tracked text files have no BOM or NUL bytes
- `npm run format:check` — Prettier check
- `npm run lint` — ESLint check across workspaces
- `npm run typecheck` — strict TypeScript check (`shared`, `client`, `server`)
- `npm test` — `138` unit/API/UI tests (`87` shared, `20` client, `31` server) + `3` Postgres-gated integration tests on CI
- `npm run build` — builds all workspaces
- `npm run hand-check` — independent plain-arithmetic engine verification
- `npm run smoke` — boots the compiled server without a DB and checks `/api/health`, `/api/health/db`, and `/`

## Deployment, screenshots, and roadmap

- **Render deployment:** Follow [`docs/deploy-checklist.md`](docs/deploy-checklist.md) and [`render.yaml`](render.yaml) (build: `npm ci && npm run build`, start: `npm run start --workspace=server`, health check: `/api/health`, Node: `22.22.0`).
- **Live URL:** _to be added after deploying_
- **Screenshots & demo walkthrough:** _to be added_
- **Lighthouse Mobile scores:** _not measured yet_ (targets: Performance `>= 85`, Accessibility `>= 90`, Best Practices `>= 90`)

## Current honest limits

- **Pricing verification:** Core catalog rates were checked via search summaries against official URLs; direct page HTML spot-checks are still pending. The `14` unverified/provisional entries (`3` Groq + `11` expanded multi-host/specialist entries) stay gated out of automatic recommendations until directly verified.
- **No fabricated benchmarks:** Model quality tiers are labeled as qualitative placements (`22` entries flagged `TODO: verify source`), never invented benchmark scores.
- **Offline tests for external services:** Live OpenAI/Gemini/Anthropic intake calls and Resend email delivery are verified via offline fakes/mocks unless API keys are configured.
- **Internal monorepo scope:** Package namespaces remain `@credex/shared` and `@credex/server` (matching the repository folder name) to avoid unnecessary churn across imports.

## Key engineering decisions

1. **Neon Postgres + Drizzle ORM:** `jsonb` holds nested workload/result snapshots while relational `leads`, foreign keys, unique `(email, report_id, intent)` deduplication, and atomic `INSERT ... ON CONFLICT DO UPDATE` counters handle funnels, rate limits, and daily spend caps safely.
2. **Deterministic shared engine (`/shared`):** Client previews and server-recomputed `POST /api/reports` results run the exact same TypeScript formulas — zero LLM arithmetic.
3. **React + Vite + Express meta injection:** One Node process hosts the SPA, JSON API (`/api/catalog`, `/api/reports/:id/decision`, etc.), crawler meta injection on `/r/:id`, and dynamic lime-and-white PNG OG cards (`/og/:id.png` via `satori` + `@resvg/resvg-js` + `@fontsource/inter`).
4. **Deterministic alias mapping + review step:** `POST /api/intake` extracts nullable informal `modelHint` strings; `resolveModelHint` maps them deterministically into an editable review table before calculation.
5. **Conservative gating:** Unverified, deprecated, expired, and future-dated rates are excluded from recommendations by default rather than inflating headline savings.
