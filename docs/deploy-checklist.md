# Deployment checklist (Render + Neon Postgres)

Do not store secrets in Git or `render.yaml`. Set secret values in the Render dashboard and local `.env` only.

## 1. Neon Postgres setup

1. Create a Neon project in the Neon Console and copy its pooled/direct PostgreSQL connection string (`postgresql://...?sslmode=require`).
2. Add `DATABASE_URL=<your-neon-connection-string>` to your local `.env` (already ignored by `.gitignore`; never commit `.env`).
3. Apply the initial schema migration from the repository root (`server/drizzle.config.ts` loads the root `.env` automatically):

   ```powershell
   npm ci
   npm run db:migrate --workspace=server
   ```

4. Confirm the 4 expected tables (`leads`, `llm_spend`, `rate_limits`, `reports`) exist in Neon via Neon SQL Editor or `psql` with this read-only query:

   ```sql
   SELECT tablename
   FROM pg_tables
   WHERE schemaname = 'public'
   ORDER BY tablename;
   ```

## 2. Render web service setup (click-by-click)

1. Sign in to Render (`https://dashboard.render.com`) and click **New +** -> **Web Service** (or **Blueprint** to read [`render.yaml`](../render.yaml) directly).
2. Under **Build and deploy from a Git repository**, select your GitHub repository (`Credex`) and set branch to `main`.
3. Fill in the service settings:
   - **Name:** `credex-llm-cost-optimizer` (or your preferred service slug)
   - **Runtime:** `Node`
   - **Region:** closest region to your Neon project
   - **Build Command:** `npm ci && npm run build`
   - **Start Command:** `npm run start --workspace=server`
   - **Instance Type:** `Free`
4. Open **Advanced** -> **Health Check Path** and set it to `/api/health`.
5. Under **Environment Variables**, add these exact variable **names** (never paste secrets into Git):
   - `NODE_VERSION` = `22.12.0`
   - `NODE_ENV` = `production`
   - `DATABASE_URL` = _(paste your Neon connection string)_
   - `AI_ENABLED` = `"false"` _(until Day 4 AI intake is enabled)_
   - `OPENAI_API_KEY` = _(leave unset or empty while `AI_ENABLED="false"`)_
   - `RESEND_API_KEY` = _(leave unset or empty until email delivery is implemented)_
6. Click **Create Web Service** and wait for the initial build and `/api/health` check to turn live.

## 3. Post-deploy smoke verification

Free-tier Render services sleep after inactivity, so the first request may take 30–60 seconds.

1. `GET https://<your-service>.onrender.com/api/health` -> expect `200` `{"status":"ok"}`.
2. `GET https://<your-service>.onrender.com/api/health/db` -> expect `200` `{"status":"ok","database":"ok"}` once `DATABASE_URL` is configured.
3. `GET https://<your-service>.onrender.com/` -> expect `200` HTML placeholder page.
4. Add the live URL to [`README.md`](../README.md).
