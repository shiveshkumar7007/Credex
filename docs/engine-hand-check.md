# Engine hand-check

This document records a plain-arithmetic verification of the cost engine. The verification script [`shared/scripts/hand-check.ts`](../shared/scripts/hand-check.ts) recomputes every case from raw pricing numbers without importing any engine code.

Run the script from the repo root with:

```powershell
npm run hand-check
```

## Hand-check 1: support bot (`good-enough`, active catalog)

Assumptions:

- Current model: `gpt-6.2-sol` ($2.00/1M input, $10.00/1M output)
- 40,000 requests/month, 1,200 input tokens/request, 350 output tokens/request
- Task: `chat`, quality requirement: `good-enough`, `repeatedPrefixShare = 0.6`, `batchableShare = 0.25`
- Chosen active candidate (`mid`): `mistral-small-4-0-26-03` ($0.15/1M input, $0.60/1M output, 50% batch, caching `TODO: verify` -> omitted; retired `llama-4-scout` excluded)
- Routing target (active `small`): `ministral-3b-2512` ($0.10/1M input, $0.10/1M output, 50% batch; retired `llama-3.1-8b-instant` excluded), 20% easy share for `chat`

### Arithmetic

- Current: `40,000 × 1,200 × ($2.00 / 1M) + 40,000 × 350 × ($10.00 / 1M) = $96.00 + $140.00 = $236.00`
- Candidate list (`mistral-small-4-0-26-03`): `40,000 × 1,200 × ($0.15 / 1M) + 40,000 × 350 × ($0.60 / 1M) = $7.20 + $8.40 = $15.60`
- Downgrade saving: `$236.00 - $15.60 = $220.40`
- Caching saving: `$0.00` (no verified caching rate on `mistral-small-4-0-26-03`)
- Batch saving (25% batchable × 50% off across both input and output): `$15.60 × 0.25 × 0.5 = $1.95` → `$13.65`
- Small target (`ministral-3b-2512`) post-batch: `($4.80 + $1.40) × (1 - 0.25 × 0.5) = $6.20 × 0.875 = $5.425`
- Routing saving (20% of requests moved from `$13.65` to `$5.425`): `0.20 × ($13.65 - $5.425) = $1.645` → `$12.005`
- Committed capacity (20% off remainder): `$12.005 × 0.20 = $2.401` → final `$9.604` (rounded `$9.60`; largest-remainder levers: downgrade `$220.40`, batch `$1.95`, routing `$1.65`, committed `$2.40`)

## Hand-check 2: nightly 200k-ticket tagging job (batch on input + output, active catalog)

Assumptions:

- Current model: `gpt-6.2-sol`, 200,000 requests/month, 500 input tokens, 100 output tokens
- Task: `classification-extraction`, quality requirement: `cheapest-that-works`, `repeatedPrefixShare = 0.1`, `batchableShare = 1.0`
- Chosen active candidate (`small`): `ministral-3b-2512` ($0.10/1M input, $0.10/1M output, 50% batch)

### Arithmetic

- Current: `200,000 × 500 × ($2.00 / 1M) + 200,000 × 100 × ($10.00 / 1M) = $200.00 + $200.00 = $400.00`
- Candidate list: `200,000 × 500 × ($0.10 / 1M) + 200,000 × 100 × ($0.10 / 1M) = $10.00 + $2.00 = $12.00`
- Downgrade saving: `$400.00 - $12.00 = $388.00`
- Batch saving (100% batchable × 50% off input and output): `$12.00 × 0.5 = $6.00` → `$6.00`
- Routing saving: `$0.00` (already cheapest active `small`)
- Committed capacity (20% off `$6.00`): `$1.20` → final `$4.80`

## Hand-check 3: `must-stay-frontier` caching (`gemini-4-carbon`, `code-generation`, active catalog)

Assumptions:

- Current model: `gpt-6.3-astra` ($8.00/1M input, $40.00/1M output), 40,000 requests, 1,200 in / 350 out, `taskType = code-generation`, `repeatedPrefixShare = 0.6`, `batchableShare = 0`
- Chosen active frontier candidate (`includePhasingOut: false`): `gemini-4-carbon` ($4.00/1M input, $20.00/1M output, $0.20/1M implicit cache read, no separate write surcharge, no storage fee; phasing-out `deepseek-v4-pro` excluded by default)

### Arithmetic

- Current: `$384.00 + $560.00 = $944.00`
- Candidate list (`gemini-4-carbon`): `48 × $4.00 + 14 × $20.00 = $192.00 + $280.00 = $472.00` (downgrade saves `$472.00`)
- Repeated tokens: `40,000 × 1,200 × 0.6 = 28.8M`
- Standard repeated input cost: `28.8 × $4.00 = $115.20`
- Cache cost (80% hits @ `$0.20` + 20% misses @ `$4.00`): `23.04 × $0.20 + 5.76 × $4.00 = $4.608 + $23.04 = $27.648`
- Caching saving: `$115.20 - $27.648 = $87.552` (rounded `$87.55`) → `$384.448`
- Committed capacity (20% off `$384.448`): `$76.8896` → final `$307.5584` (rounded `$307.56`)

_(When `EngineConfig.includePhasingOut` is set to `true`, `deepseek-v4-pro` blended at `peakShare = 35/168` (`$0.7975` in / `$2.3925` out / `$0.0265833...` read) re-enters the pool with list `$71.775`, downgrade `$872.225`, caching `$17.76192`, committed `$10.802616`, final `$43.21`.)_

## Hand-check 4: cache-miss write replacement + non-stacking batch (`gpt-6.2-sol`)

Assumptions:

- 1,000 requests, 1,000 input tokens (1.0M total), 500 output tokens (0.5M total), `repeatedPrefixShare = 0.6`, `batchableShare = 1.0`
- `gpt-6.2-sol`: $2.00/1M input, $10.00/1M output, $2.50/1M 30m cache write, $0.10/1M cache read, $1.00/$5.00 batch (non-stacking)

### Arithmetic

- Base list: `1.0 × $2.00 + 0.5 × $10.00 = $7.00`
- Repeated input (`0.6M`): `0.48 × $0.10 + 0.12 × $2.50 = $0.048 + $0.30 = $0.348` (misses pay `$2.50` write _instead of_ `$2.00` standard input)
- Caching saving: `0.6 × $2.00 - $0.348 = $1.20 - $0.348 = $0.852` → `$6.148`
- Non-stacking batch (`batchableShare = 1.0`):
  - Non-repeated input (`0.4M`): `0.4 × ($2.00 - $1.00) = $0.40`
  - Output (`0.5M`): `0.5 × ($10.00 - $5.00) = $2.50`
  - Repeated input: effective cache rate `$0.58/M` is cheaper than batch `$1.00/M`, so non-stacking takes cache (`$0` extra)
- Batch saving: `$0.40 + $2.50 = $2.90` → `$3.248`

## Comparison result

`shared/src/engine/hand-check.test.ts` compares all four plain-arithmetic hand-checks against `calculateEngine` and the lever modules. **0 mismatches.**
