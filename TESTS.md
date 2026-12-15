# Tests

These tests reflect the current Day 1 code. Run all workspace tests from the repository root with `npm test`; run one workspace with `npm test --workspace=<workspace>`.

| Test file                     | Coverage                                                                                                                                 | Run command                   |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| `client/src/App.test.tsx`     | Server-rendered placeholder title/content; confirms it does not claim that estimates are available.                                      | `npm test --workspace=client` |
| `server/src/app.test.ts`      | Starts Express on an ephemeral port and makes a real HTTP request to `GET /api/health`; checks status and JSON body.                     | `npm test --workspace=server` |
| `shared/src/health.test.ts`   | Accepts `{ status: 'ok' }` and rejects a different status using the shared schema.                                                       | `npm test --workspace=shared` |
| `shared/src/workload.test.ts` | Accepts a valid workload, rejects an excessive request count and out-of-range share, and rejects missing inference flags/unknown fields. | `npm test --workspace=shared` |
| `shared/src/pricing.test.ts`  | Verifies each model/pricing variant has an HTTPS source URL and checked date, and that price values are finite and non-negative.         | `npm test --workspace=shared` |

Pricing provenance tests and data remain uncommitted until the requested owner spot-check is complete.
