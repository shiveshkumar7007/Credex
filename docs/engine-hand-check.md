# Engine hand-check

This document records a plain-arithmetic verification of the cost engine. The verification script [`shared/scripts/hand-check.ts`](../shared/scripts/hand-check.ts) recomputes every case from raw pricing numbers without importing any engine code.

Run the script from the repo root with:

```powershell
npm run hand-check
```

## Hand-check 1: support bot (`good-enough`, downgrade + batch + routing + committed)

Assumptions:

- Current model: `gpt-6.2-sol` ($2.00/1M input, $10.00/1M output)
- 40,000 requests/month, 1,200 input tokens/request, 350 output tokens/request
- Task: `chat`, quality requirement: `good-enough`, `repeatedPrefixShare = 0.6`, `batchableShare = 0.25`
- Chosen candidate (`mid`): `meta-llama/llama-4-scout-17b-16e-instruct` ($0.11/1M input, $0.34/1M output, 50% batch, no prompt caching)
- Routing target (`small`): `llama-3.1-8b-instant` ($0.05/1M input, $0.08/1M output, 50% batch), 20% easy share for `chat`

### Arithmetic

- Current: `40,000 × 1,200 × ($2.00 / 1M) + 40,000 × 350 × ($10.00 / 1M) = $96.00 + $140.00 = $236.00`
- Candidate list (`llama-4-scout`): `40,000 × 1,200 × ($0.11 / 1M) + 40,000 × 350 × ($0.34 / 1M) = $5.28 + $4.76 = $10.04`
- Downgrade saving: `$236.00 - $10.04 = $225.96`
- Caching saving: `$0.00` (no caching on `llama-4-scout`)
- Batch saving (25% batchable × 50% off across both input and output): `$10.04 × 0.25 × 0.5 = $1.255` → `$8.785`
- Small target (`llama-3.1-8b-instant`) post-batch: `($2.40 + $1.12) × (1 - 0.25 × 0.5) = $3.52 × 0.875 = $3.08`
- Routing saving (20% of requests moved from `$8.785` to `$3.08`): `0.20 × ($8.785 - $3.08) = $1.141` → `$7.644`
- Committed capacity (20% off remainder): `$7.644 × 0.20 = $1.5288` → final `$6.1152` (rounded `$6.12`)

## Hand-check 2: nightly 200k-ticket tagging job (batch on input + output)

Assumptions:

- Current model: `gpt-6.2-sol`, 200,000 requests/month, 500 input tokens, 100 output tokens
- Task: `classification-extraction`, quality requirement: `cheapest-that-works`, `repeatedPrefixShare = 0.1`, `batchableShare = 1.0`
- Chosen candidate (`small`): `llama-3.1-8b-instant` ($0.05/1M input, $0.08/1M output, 50% batch)

### Arithmetic

- Current: `200,000 × 500 × ($2.00 / 1M) + 200,000 × 100 × ($10.00 / 1M) = $200.00 + $200.00 = $400.00`
- Candidate list: `200,000 × 500 × ($0.05 / 1M) + 200,000 × 100 × ($0.08 / 1M) = $5.00 + $1.60 = $6.60`
- Downgrade saving: `$400.00 - $6.60 = $393.40`
- Batch saving (100% batchable × 50% off input and output): `$6.60 × 0.5 = $3.30` → `$3.30`
- Routing saving: `$0.00` (already `small`)
- Committed capacity (20% off `$3.30`): `$0.66` → final `$2.64`

## Hand-check 3: `must-stay-frontier` caching (`deepseek-v4-pro`, `code-generation`, blended peak/off-peak)

Assumptions:

- Current model: `gpt-6.3-astra` ($8.00/1M input, $40.00/1M output), 40,000 requests, 1,200 in / 350 out, `taskType = code-generation`, `repeatedPrefixShare = 0.6`, `batchableShare = 0`
- Chosen frontier candidate: `deepseek-v4-pro` (off-peak $0.66/1M in, $1.98/1M out, $0.022/1M cache read; peak is 2× for `35/168` UTC hours, so blended multiplier = `1 + 35/168 = 29/24`: `$0.7975` in, `$2.3925` out, `$0.0265833333...` cache read; no separate write surcharge, no batch)

### Arithmetic

- Current: `$384.00 + $560.00 = $944.00`
- Candidate list (`deepseek-v4-pro` blended): `48 × $0.7975 + 14 × $2.3925 = $38.28 + $33.495 = $71.775` (downgrade saves `$872.225`)
- Repeated tokens: `40,000 × 1,200 × 0.6 = 28.8M`
- Standard repeated input cost: `28.8 × $0.7975 = $22.968`
- Cache cost (80% hits @ `$0.0265833333...` + 20% misses @ `$0.7975`): `23.04 × $0.0265833333... + 5.76 × $0.7975 = $0.61248 + $4.5936 = $5.20608`
- Caching saving: `$22.968 - $5.20608 = $17.76192` (rounded `$17.76`) → `$54.01308`
- Committed capacity (20% off `$54.01308`): `$10.802616` → final `$43.210464` (rounded `$43.21`)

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
