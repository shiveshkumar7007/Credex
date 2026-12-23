# Deployment checklist (Render + Neon Postgres)

Do not store secrets in Git or `render.yaml`. Set secret values in the Render dashboard and local `.env` only.

## 1. Neon Postgres setup

1. Create a Neon project in the Neon Console and copy its pooled/direct PostgreSQL connection string (`postgresql://...?sslmode=require`).
2. Add `DATABASE_URL=<your-neon-connection-string>` to your local `.env` (already ignored by `.gitignore`; never commit `.env`).
3. Apply both SQL migrations (`0000_wooden_mercury.sql` and `0001_skinny_black_knight.sql`) from the repository root (`server/drizzle.config.ts` loads the root `.env` automatically):

   ```powershell
   npm ci
   npm run db:migrate --workspace=server
   ```

4. Confirm the 4 expected tables (`leads`, `llm_spend`, `rate_limits`, `reports`) and the new `leads` columns (`intent`, `email_status`, `email_sent_at`) exist in Neon via Neon SQL Editor or `psql`:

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
   - **Name:** `tokenledger-llm-cost-optimizer` (or your preferred service slug)
   - **Runtime:** `Node`
   - **Region:** closest region to your Neon project
   - **Build Command:** `npm ci && npm run build`
   - **Start Command:** `npm run start --workspace=server`
   - **Instance Type:** `Free`
4. Open **Advanced** -> **Health Check Path** and set it to `/api/health`.
5. Under **Environment Variables**, add these exact variable **names** (never paste secrets into Git):
   - `NODE_VERSION` = `22.22.0`
   - `NODE_ENV` = `production`
   - `DATABASE_URL` = _(paste your Neon connection string)_
   - `AI_ENABLED` = `"false"` _(set `"true"` only after configuring an LLM key)_
   - `LLM_PROVIDER` = `openai` _(`openai`, `gemini`, or `anthropic`)_
   - `LLM_MODEL` = _(optional override; leave blank for provider default)_
   - `LLM_DAILY_CAP_USD` = `2` _(clamped at max `5`)_
   - `OPENAI_API_KEY` / `GEMINI_API_KEY` / `ANTHROPIC_API_KEY` = _(set only the key matching `LLM_PROVIDER`)_
   - `RATE_LIMIT_SALT` = _(random secret string used to SHA-256 hash client IPs)_
   - `RESEND_API_KEY` = _(optional; note Resend's sandbox sender delivers only to the account owner until a custom domain is verified)_
   - `EMAIL_FROM` = _(optional, e.g. `TokenLedger <reports@yourdomain.com>`)_
   - `PUBLIC_BASE_URL` = _(e.g. `https://<your-service>.onrender.com`, used for OG/canonical links and emails)_
   - `BOOKING_URL` = _(optional Calendly / Cal.com URL shown in the `highSavings` Meterline block)_
6. Click **Create Web Service** and wait for the initial build and `/api/health` check to turn live.

## 3. Post-deploy smoke verification

Free-tier Render services sleep after inactivity, so the first request may take 30–60 seconds.

1. `GET https://<your-service>.onrender.com/api/health` -> expect `200` `{"status":"ok"}`.
2. `GET https://<your-service>.onrender.com/api/health/db` -> expect `200` `{"status":"ok","database":"ok"}` once `DATABASE_URL` is configured.
3. `GET https://<your-service>.onrender.com/` -> expect `200` HTML app page.
4. Create one report via UI, open `/r/<id>`, and verify `/og/<id>.png` returns a `1200×630` PNG with no email or company name.
5. Add the live URL to [`README.md`](../README.md).
6. Run Lighthouse Mobile in Chrome DevTools (**Inspect -> Lighthouse -> Mobile -> Analyze page load**) against the deployed URL and record actual scores (targets: Performance >= 85, Accessibility >= 90, Best Practices >= 90). Do not claim unmeasured scores.
