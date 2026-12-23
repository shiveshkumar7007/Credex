# TokenLedger — LLM Cost Optimizer

TokenLedger (built in the `Credex` repository for the Meterline LLM Cost Optimizer take-home) is a free, deterministic LLM API cost optimizer for engineering teams spending meaningfully on foundation models. It combines a 6-provider / 21-model pricing and quality-tier catalog (with date-aware `scheduledChanges`), a pure 5-lever TypeScript cost engine in `/shared`, a lime-and-white React workload form (plus optional plain-English AI intake behind a fully editable review table), shareable `/r/:id` reports with Express-injected Open Graph meta tags and dynamic PNG previews (`/og/:id.png`), lead/price-alert capture with optional Resend email delivery, and a CSP-hardened Express + Neon Postgres (Drizzle ORM) backend.

See [docs/assumptions.md](./docs/assumptions.md) for all default engine modeling assumptions and [ARCHITECTURE.md](./ARCHITECTURE.md) for the lever order, abuse limits, and system design.

This project is built with an AI coding agent. Shivesh owns, reviews, and directs the work; AI-generated code and documentation are disclosed honestly and must be verified by the owner.

## Quick start

Requirements: **Node.js 22.22.0** (matching `.nvmrc`, `.github/workflows/ci.yml`, and `render.yaml`; minimum `>=22.13.0`), npm, and a Neon/PostgreSQL connection string for persistence.

1. Install dependencies from the repository root:

   ```powershell
   npm ci
   ```

2. Create a local environment file and configure `DATABASE_URL` (optional flags `AI_ENABLED`, `LLM_PROVIDER`, `LLM_DAILY_CAP_USD`, `RATE_LIMIT_SALT`, `RESEND_API_KEY`, `EMAIL_FROM`, `PUBLIC_BASE_URL`, `BOOKING_URL` documented in `.env.example`). Never commit `.env`:

   ```powershell
   Copy-Item .env.example .env
   ```

3. Apply Postgres migrations (`0000` and `0001`) once `DATABASE_URL` is set:

   ```powershell
   npm run db:migrate --workspace=server
   ```

4. Start the API and client locally:

   ```powershell
   npm run dev --workspace=server
   npm run dev --workspace=client
   ```

- Root checks (`npm test` runs `114` unit/API/UI tests across `29` files plus `3` Postgres-gated integration tests on CI): `npm run check:text`, `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run hand-check`, and `npm run smoke`.

## Screenshots, demo video, and deployed URL

- **Screenshot 1 (workload form & AI intake review table):** _to be added by owner_
- **Screenshot 2 (results page, lazy SVG lever chart & top-3 options):** _to be added by owner_
- **Screenshot 3 (shared `/r/:id` report & `/og/:id.png` social preview):** _to be added by owner_
- **Demo video:** _to be added by owner_
- **Deployed URL:** _to be added after the owner creates and deploys the Render web service_

### Render deployment

Follow [`docs/deploy-checklist.md`](docs/deploy-checklist.md) and [`render.yaml`](render.yaml) (build: `npm ci && npm run build`, start: `npm run start --workspace=server`, health check: `/api/health`, Node: `22.22.0`). Free-tier instances sleep after inactivity.

## Lighthouse mobile scores (pending owner measurement)

Targets: Performance `>= 85`, Accessibility `>= 90`, Best Practices `>= 90`. Chrome is not available in this sandbox, so no scores are claimed yet — run Chrome DevTools -> Lighthouse -> Mobile against the live URL and paste actual results here.

## Current limits

- Pricing entries were checked via search summaries; raw page text could not be fetched directly inside this sandbox (`owner spot-check pending`). Remaining unverified caching and provisional Groq open-weight fields remain marked `TODO: verify` and are excluded from engine recommendations.
- Live OpenAI/Gemini/Anthropic intake calls and live Resend emails were tested via offline fakes/mocks only (note: Resend's sandbox sender only delivers to the account owner until a custom domain is verified).
- `TokenLedger` was proposed by the AI agent on 2026-12-17 and awaits owner confirmation or veto.

## Decisions (real engineering trade-offs)

1. **Neon Postgres instead of MongoDB Atlas (switched 2026-12-16):** `jsonb` fits nested `workload`/`result` report snapshots cleanly while relational `leads` reference `reports` with foreign keys and unique `(email, report_id, intent)` deduplication, atomic `INSERT ... ON CONFLICT DO UPDATE` powers `llm_spend` and `rate_limits`, and Drizzle SQL migrations are versioned.
2. **Shared deterministic cost engine in `/shared`:** Keeping pure TypeScript arithmetic and Zod schemas in `/shared` guarantees client previews and server-recomputed `POST /api/reports` results match identically with zero LLM math.
3. **React + Vite + Express meta injection instead of Next.js:** One Node process serves the compiled SPA, JSON API, dynamic PNG OG cards (`/og/:id.png` via `satori` + `@resvg/resvg-js` + `@fontsource/inter`), and server-injected `<title>` / `og:*` / `twitter:*` tags on `/r/:id` without React Server Components complexity.
4. **Deterministic model-hint alias mapping instead of letting the LLM pick catalog IDs:** `POST /api/intake` asks the LLM for informal nullable `modelHint` strings inside `intakeLlmOutputSchema`; `resolveModelHint` maps them deterministically against active verified models and leaves unresolvable hints `null` for the user to choose.
5. **Unverified & deprecated models excluded from recommendations:** Lifecycle gating keeps `deprecated`, `phasing-out` (unless opted in), and `pricingVerified: false` models out of recommendations and routing targets rather than advertising questionable savings.
