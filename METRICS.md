# Metrics (TokenLedger)

> **Status & review notice:** Zero usage telemetry is implemented yet and **measured results = none**. Every percentage and count below is a **proposed target / assumption**, not observed data, to be calibrated after the owner's 3 customer calls in `CUSTOMER_CONVERSATIONS.md`.

## North Star metric and why it fits an infrequently used lead-generation tool

**North Star metric:** **Qualified High-Savings Reports Shared or Exported per Week** (completed calculations with verified/valid workload inputs where estimated monthly savings exceed `$1,000/month`, shared via `/r/:id` or captured for email/call follow-up).

- **Why not DAU/MAU?** Teams audit their LLM model mix **2–4 times a year** (around pricing updates, new model releases, or quarterly budget reviews), not daily. Optimizing for DAU would encourage noisy gimmicks instead of accurate audits that travel from an engineer to a VP Eng or CFO.

## Three input metrics

1. **Form completion rate (`calculated_reports / landing_sessions`):** Target **`>= 35%`** (assumption) — measures whether pricing presets (`Load example`) and plain-English intake eliminate data-entry friction.
2. **Internal share / email capture rate (`(shared_reports + lead_emails) / completed_reports`):** Target **`>= 25%`** (assumption) — measures whether the breakdown, top-3 trade-offs, and lever chart are credible enough to show a teammate or manager.
3. **`highSavings` report -> booked Meterline call rate (`calls_booked / high_savings_reports`):** Target **`>= 15%`** (assumption) — measures commercial pull without cheapening the calculator for `lowSavings` or `alreadyEfficient` users.

## First instrumentation to add

Once `/api/reports` and `/api/leads` go live:

1. **Server-side events (no invasive PII tracking):** `workload_calculated` (line count, flag Booleans `highSavings` / `lowSavings` / `alreadyEfficient` / `large-savings`), `report_created` (`/r/:id`), `report_viewed` (distinguishing creator vs external referrer views on `/r/:id`), and `lead_submitted` (with optional `spendBand`).
2. **Client timing/validation counter:** aggregate validation error rate per field to spot confusing inputs (for example, `repeatedPrefixShare` vs `batchableShare`).

## Number that would trigger a change in direction

**If fewer than `10%` of `highSavings` (`>$1,000/mo`) reports convert to a share, email export, or call booking after `100` real completed high-spend audits (assumption):** stop top-of-funnel distribution and audit why users distrust the numbers (e.g. missing latency constraints, disbelief in `20%` committed capacity, or inability to ingest actual provider billing CSVs).

## Customer conversation validation placeholder

`TODO: owner to update after recording 3 real conversations in CUSTOMER_CONVERSATIONS.md.` Confirm whether engineering buyers judge trust by model quality benchmarks, latency metrics, or real invoice reconciliation.
