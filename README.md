# Credex — LLM Cost Optimizer

Credex is an early-stage, free LLM cost optimizer for engineering teams that want to understand and compare their model spend. The Day 1 build provides the monorepo foundation, a server health endpoint, shared workload schemas, and a static placeholder; it does not yet calculate costs or accept workloads.

This project is built with an AI coding agent. Shivesh owns, reviews, and directs the work; AI-generated code and documentation are disclosed and must be verified by the owner.

## Quick start

Requirements: Node.js 22.12 or newer, npm, and a Neon/PostgreSQL connection string for running the server.

1. Install dependencies from the repository root:

   ```powershell
   npm ci
   ```

2. Create a local environment file and set `DATABASE_URL` to a Neon connection string. Never commit `.env`:

   ```powershell
   Copy-Item .env.example .env
   ```

3. Start the API in one terminal:

   ```powershell
   npm run dev --workspace=server
   ```

4. Start the client in another terminal:

   ```powershell
   npm run dev --workspace=client
   ```

The API health endpoint is `http://localhost:3000/api/health`; the Vite client prints its local URL when it starts. To run checks from the root, use `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`.

## Screenshots, demo, and deployment

- Screenshots: to be added after the workload and results flows exist.
- Demo video: to be added.
- Deployed URL: to be added after the owner creates and deploys the Render web service.

### Render deployment

1. Create a Render Blueprint or New Web Service from this repository.
2. Use `npm ci && npm run build` as the build command.
3. Use `npm run start --workspace=server` as the start command.
4. Set `NODE_ENV=production`, `DATABASE_URL`, `AI_ENABLED=false`, and, only when used, `OPENAI_API_KEY` and `RESEND_API_KEY` in the Render dashboard. Never put secret values in `render.yaml` or Git.
5. Set the health-check path to `/api/health`.
6. Free-tier instances sleep; the first request after sleep may be slow.

## Current limits

The workload form, cost engine, LLM intake, report storage, email capture, public report pages, and Open Graph image endpoint are not implemented yet. Pricing entries were checked against official provider pages by the AI coding agent on 2026-12-15; the owner did not independently spot-check them, and prices may change.
