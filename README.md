# TokenLedger — LLM Cost Optimizer

TokenLedger (built in the `Credex` repository for the Meterline LLM Cost Optimizer take-home) is an early-stage, free LLM cost optimizer for engineering teams that want to understand and compare their model spend. The current build includes a 6-provider / 21-model pricing and quality-tier catalog (with lifecycle status flags and unverified entries excluded from recommendations), a deterministic 5-lever cost engine in `/shared`, an accessible React workload form (with optional plain-English AI intake) and results page with a lazy-loaded lever chart, server-side report saving and shareable `/r/:id` URLs with Express-injected Open Graph tags and dynamic SVG preview cards, lead capture with optional Resend email delivery, independent hand-check fixtures, and a hardened Express + Neon Postgres (Drizzle ORM) backend.

See [docs/assumptions.md](./docs/assumptions.md) for all default engine modeling assumptions, and [ARCHITECTURE.md](./ARCHITECTURE.md) for the lever order and system design.

This project is built with an AI coding agent. Shivesh owns, reviews, and directs the work; AI-generated code and documentation are disclosed and must be verified by the owner.

## Quick start

Requirements: Node.js 22.12 or newer, npm, and a Neon/PostgreSQL connection string for running the server.

1. Install dependencies from the repository root:

   ```powershell
   npm ci
   ```

2. Create a local environment file and set `DATABASE_URL` to a Neon Postgres connection string. Never commit `.env`:

   ```powershell
   Copy-Item .env.example .env
   ```

3. Apply the initial Postgres schema migration once `DATABASE_URL` is configured (`server/drizzle.config.ts` loads the root `.env` automatically):

   ```powershell
   npm run db:migrate --workspace=server
   ```

4. Start the API in one terminal:

   ```powershell
   npm run dev --workspace=server
   ```

5. Start the client in another terminal:

   ```powershell
   npm run dev --workspace=client
   ```

The API health endpoint is `http://localhost:3000/api/health` (independent of the database), and the database ping endpoint is `http://localhost:3000/api/health/db`; the Vite client prints its local URL when it starts. From the root, use `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run hand-check`, and `npm run smoke`.

## Screenshots, demo, and deployment

- Screenshots: to be added after the workload and results flows exist.
- Demo video: to be added.
- Deployed URL: to be added after the owner creates and deploys the Render web service.

### Render deployment

Follow [`docs/deploy-checklist.md`](docs/deploy-checklist.md) and [`render.yaml`](render.yaml):

1. Create a Render Blueprint or New Web Service from this repository.
2. Use `npm ci && npm run build` as the build command.
3. Use `npm run start --workspace=server` as the start command.
4. Set `NODE_VERSION` (`22.12.0`), `NODE_ENV` (`production`), `DATABASE_URL`, `AI_ENABLED` (`"false"`), and, only when used, `OPENAI_API_KEY`, `OPENAI_INTAKE_MODEL`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, and `PUBLIC_BASE_URL` in the Render dashboard. Never put secret values in `render.yaml` or Git.
5. Set the health-check path to `/api/health`.
6. Free-tier instances sleep; the first request after sleep may be slow.

## Current limits

The deterministic cost engine, pricing/tier tables, initial Neon Postgres schema/migration, client workload form, client results page (including lazy-loaded SVG lever chart), plain-English AI intake endpoint (`AI_ENABLED` default `"false"`), report persistence and public share URLs (`/r/:id` with dynamic SVG OG image `/api/reports/:id/og.svg`), and lead/Resend email capture API are implemented. Some social platforms prefer raster PNG Open Graph images over SVG; PNG rasterization is not yet added. Live AI extraction and Resend delivery are untested against live upstream APIs in this sandbox and degrade cleanly when keys are unset. Pricing entries were checked via search summaries; page text not fetched; owner spot-check pending. Remaining unverified caching and provisional Groq open-weight fields are marked `TODO: verify`, and prices may change. `TokenLedger` was chosen by the AI agent as the proposed product name on 2026-12-17 (replacing the temporary `Credex` placeholder, subject to owner veto).

## Decisions

- Database choice (changed on 2026-12-16): Switched from MongoDB Atlas (MERN) to Neon Postgres with Drizzle ORM (PERN: Postgres, Express, React, Node). Postgres handles nested workload/result payloads via `jsonb`, relational `leads` with foreign-key funnel queries to `reports`, atomic daily spend-cap and rate-limit counters (`INSERT ... ON CONFLICT DO UPDATE`), and versioned SQL migrations.
- Shared engine location: `/shared` keeps deterministic pricing and tier logic usable by client and server with no LLM in arithmetic.
- Lever order: downgrade, caching, batch, routing, then 20% committed capacity. Each later saving is marginal on the remaining spend.
- Deployment approach: Express serves both `/api` and the built Vite app under one Render web service.
- Verification policy: official provider URLs and checked dates are source metadata; unknown cache/batch values remain TODO rather than guesses.
- Engine assumptions: documented in [docs/assumptions.md](./docs/assumptions.md).
