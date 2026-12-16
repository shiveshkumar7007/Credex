# Deployment checklist (Render + Neon Postgres)

Do not store secrets in Git or `render.yaml`. Set secret values in the Render dashboard and local `.env` only.

## 1. Neon Postgres setup

1. Create a Neon project and copy its pooled/direct PostgreSQL connection string (`postgresql://...?sslmode=require`).
2. Add `DATABASE_URL` to your local `.env` (already ignored by `.gitignore`).
3. Apply the initial schema migration from the repository root (`server/drizzle.config.ts` loads the root `.env` automatically):

   ```powershell
   npm run db:migrate --workspace=server
   ```

4. Confirm the 4 tables exist in Neon (`leads`, `llm_spend`, `rate_limits`, `reports`) via Neon SQL Editor or `psql`.

## 2. Render web service setup

1. In Render, create a **New Blueprint** or **New Web Service** connected to this repository (configuration matches [`render.yaml`](../render.yaml)):
   - **Runtime:** Node (`NODE_VERSION=22.12.0`)
   - **Build command:** `npm ci && npm run build`
   - **Start command:** `npm run start --workspace=server`
   - **Health check path:** `/api/health`
2. Configure these environment variable **names** in the Render dashboard (never paste values into Git):
   - `NODE_VERSION` (`22.12.0`)
   - `NODE_ENV` (`production`)
   - `DATABASE_URL` (your Neon connection string)
   - `AI_ENABLED` (`"false"` until the LLM intake feature is enabled)
   - `OPENAI_API_KEY` (leave unset or empty while `AI_ENABLED="false"`)
   - `RESEND_API_KEY` (leave unset or empty until email delivery is implemented)

## 3. Post-deploy smoke verification

Free-tier Render services sleep after inactivity, so the first request may take 30–60 seconds.

1. `GET https://<your-service>.onrender.com/api/health` -> expect `200` `{"status":"ok"}`.
2. `GET https://<your-service>.onrender.com/api/health/db` -> expect `200` `{"status":"ok","database":"ok"}` once `DATABASE_URL` is configured.
3. `GET https://<your-service>.onrender.com/` -> expect `200` HTML placeholder page.
4. Add the live URL to [`README.md`](../README.md).
