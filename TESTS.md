# Tests

These tests reflect the current Day 2 + catch-up pass codebase. Run all workspace tests from the repository root with `npm test`, or run one workspace with `npm test --workspace=<workspace>`.

| Test file                                | Coverage                                                                                                                                                                               | Run command                   |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| `client/src/App.test.tsx`                | Verifies the placeholder copy, removal of stale Day 1 text, and `<header>`/`<footer>` landmarks outside `<main>`.                                                                      | `npm test --workspace=client` |
| `server/src/app.test.ts`                 | Verifies `GET /api/health` returns 200 independently of DB state and `GET /api/health/db` returns 200 when healthy or 503 when unreachable.                                            | `npm test --workspace=server` |
| `server/src/database.test.ts`            | Verifies `getDatabaseConfig` rejects missing/non-Postgres URLs without leaking secrets and configures TLS properly.                                                                    | `npm test --workspace=server` |
| `server/src/db/spend.test.ts`            | Verifies `recordDailyLlmSpend` uses `INSERT ... ON CONFLICT DO UPDATE`, accumulates within the $5 cap, and refuses charges once reached.                                               | `npm test --workspace=server` |
| `shared/src/health.test.ts`              | Accepts `{ status: 'ok' }` and rejects other status values using the shared schema.                                                                                                    | `npm test --workspace=shared` |
| `shared/src/report.test.ts`              | Validates `reportRecordSchema`, `leadInputSchema` nullable fields/report IDs, `alreadyEfficient`, and `llmSpendInputSchema` $5 cap default.                                            | `npm test --workspace=shared` |
| `shared/src/workload.test.ts`            | Accepts valid workloads, rejects excessive request counts and out-of-range shares, and rejects missing inference flags or unknown fields.                                              | `npm test --workspace=shared` |
| `shared/src/pricing.test.ts`             | Validates HTTPS URLs in `sourceUrls`, ISO `checkedOn` dates, non-negative rates/discount fractions, all 6 providers, and Groq Llama pricing.                                           | `npm test --workspace=shared` |
| `shared/src/tiers.test.ts`               | Confirms every priced model has a non-pricing-only sourced tier per task type, `getModelTier` throws on missing models, and `code-generation`/`agentic` require >=`mid`.               | `npm test --workspace=shared` |
| `shared/src/engine/current-cost.test.ts` | Hand-calculated monthly cost, zero-request handling, `UnknownModelError`, and schema bounds.                                                                                           | `npm test --workspace=shared` |
| `shared/src/engine/caching.test.ts`      | Verifies cache misses pay the write rate instead of standard input (hand-calculated) and clamping at 0 savings.                                                                        | `npm test --workspace=shared` |
| `shared/src/engine/batch.test.ts`        | Verifies batch share 0/1, inclusion of output tokens, non-stacking fallback on OpenAI, and stacking on Anthropic.                                                                      | `npm test --workspace=shared` |
| `shared/src/engine/routing.test.ts`      | Verifies small-tier routing fires on `good-enough` chat, skips `must-stay-frontier`, skips `code-generation`/`agentic` by default, and skips when already cheapest.                    | `npm test --workspace=shared` |
| `shared/src/engine/downgrade.test.ts`    | Verifies post-cache+batch candidate selection, `current-below-requirement` warning, long-context pricing + warning, `alreadyEfficient`, cent reconciliation, and 1–20 line validation. | `npm test --workspace=shared` |
| `shared/src/engine/engine.test.ts`       | Verifies hand-calculated costs, tier boundaries, recommended-model caching, routing, committed-last discount, strict no-double-count proof, and efficient/zero-spend flags.            | `npm test --workspace=shared` |
| `shared/src/engine/properties.test.ts`   | Seeded deterministic property test (100 generated workloads) asserting non-negativity, `<1e-6` unrounded reconciliation, cent-exact chart sums, and tier/top-option invariants.        | `npm test --workspace=shared` |
| `shared/src/engine/examples.test.ts`     | Worked support-bot + nightly 200k-ticket tagging fixture with reconciled totals and real batch/routing savings.                                                                        | `npm test --workspace=shared` |
| `shared/src/engine/hand-check.test.ts`   | Compares the independent plain-arithmetic `shared/scripts/hand-check.ts` calculations against `calculateEngine` and `calculateEngineLineUnrounded`.                                    | `npm test --workspace=shared` |

## Additional verification scripts

- `npm run hand-check` — prints the independent plain-arithmetic verification breakdown from `shared/scripts/hand-check.ts`.
- `npm run smoke` — boots the built server (`server/dist/index.js`) with `DATABASE_URL=""` and verifies `GET /api/health` (`200`), `GET /api/health/db` (`503`), and `GET /` (HTML placeholder).
