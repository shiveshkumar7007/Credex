# Engine hand-check

This document records a plain-arithmetic verification of the cost engine. The script recomputes numbers without importing the engine implementation.

## Hand-check 1: downgrade case

Support bot assumptions:

- GPT-6.2 Sol current model
- 40,000 requests/month
- 1,200 input tokens/request
- 350 output tokens/request
- Recommended model: Mistral Small 4
- Quality requirement: good-enough

### Arithmetic

Current input: `40,000 × 1,200 × ($2.00 / 1,000,000) = $96.00`

Current output: `40,000 × 350 × ($10.00 / 1,000,000) = $140.00`

Current total: `$96.00 + $140.00 = $236.00`

Recommended input: `40,000 × 1,200 × ($0.15 / 1,000,000) = $7.20`

Recommended output: `40,000 × 350 × ($0.60 / 1,000,000) = $8.40`

After downgrade: `$7.20 + $8.40 = $15.60`

Downgrade saving: `$236.00 - $15.60 = $220.40`

Committed capacity: `20% × $15.60 = $3.12`

Final monthly cost: `$15.60 - $3.12 = $12.48`

The engine fixture reports current `$236.00`, downgrade saving `$220.40`, committed saving `$3.12`, and final `$12.48`.

## Hand-check 2: must-stay-frontier case

Assumptions:

- GPT-6.3 Astra current model
- 40,000 requests/month
- 1,200 input tokens/request
- 350 output tokens/request
- Frontier-only requirement
- Cheapest selected frontier model: DeepSeek V4 Pro

### Arithmetic

Astra current input: `40,000 × 1,200 × ($8.00 / 1,000,000) = $384.00`

Astra current output: `40,000 × 350 × ($40.00 / 1,000,000) = $560.00`

Astra current: `$944.00`

DeepSeek V4 Pro input: `40,000 × 1,200 × ($0.66 / 1,000,000) = $31.68`

DeepSeek V4 Pro output: `40,000 × 350 × ($1.98 / 1,000,000) = $27.72`

Frontier recommended cost: `$31.68 + $27.72 = $59.40`

Downgrade saving: `$944.00 - $59.40 = $884.60`

This remains within the frontier tier and does not route to a mid or small model.

## Comparison method

The hand-check script is `shared/scripts/hand-check.ts`. It prints the plain-arithmetic support-bot breakdown. The Vitest hand-check test compares the engine line totals to these expected values.

No mismatch was found in the two hand-checked support-bot amounts.
