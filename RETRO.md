# Retrospective

**Draft in progress.** Owner to complete in their own words after the work period. Do not infer personal reactions or ratings from the code history.

## 1. Hardest bug and how I found it

Draft in progress — owner to write what they suspected, tried, and what worked.

## 2. A decision I reversed and what changed my mind

Draft in progress — owner to complete.

## 3. How my intake prompt evolved

Draft in progress — include a real input that broke an early version only after that experiment occurs.

## 4. How I used AI coding tools

Draft in progress — disclose tools and use honestly, state what was not trusted, and give a real example of a caught error. Do not claim the owner wrote AI-generated code.

### Mistakes I corrected (draft running list for the owner to rewrite in their own words)

- **Day 1:** Caught an exposed MongoDB Atlas credential in chat (kept out of Git history, rotated by owner); fixed client Vitest strict TypeScript config (`222d3cb`); added `.gitignore` rule for the untracked assignment PDF (`aa4539e`); flagged pending OpenAI/Anthropic price verification instead of guessing (`79935f9`).
- **Day 2 -> Fix Pass 1:** Caught double-charged cache misses (`standard + write` instead of `write` replacing `standard`), wrong batch multiplier `(1 - repeatedPrefixShare)` applied to output tokens, broken `routing.ts` leaving `good-enough` lines on mid-tier models instead of routing easy shares to `small`-tier models, deriving `finalCost` as `current - sum(savings)` instead of tracking unrounded running state, rounding lines/totals separately (causing 1-cent mismatch), and throwing/failing silently on missing `getModelTier` entries or `tsx` missing from `shared/package.json`.
- **Day 3 -> Fix Pass 2:** Caught the 20% Meterline discount masking `alreadyEfficient` (`optimisationSavings` vs `meterlineSavings` split), DeepSeek priced off-peak only (`peakShare = 35/168`), missing `restrictToProviders` and `ProviderModelMismatchError`, index/pricing URLs cited for model tiers instead of model/benchmark pages, paraphrases placed inside quote marks in `docs/price-verification.md` (resolved into honest paraphrase vs verbatim columns), ignoring explicit cache storage (`cacheStoragePerMillionPerHour`), leaving unflagged deprecated/phasing-out Groq/DeepSeek models, and listing unimplemented fields/warnings (`context-window-exceeded`, `contextWindowTokens`, `long-context-active` vs `long-context-applied`, 2M vs 10M limit, unsourced Groq 2h TTL) in `docs/assumptions.md`.
- **Gate A / Days 4–6:** Caught `jsdom@31` and `eslint@10` exceeding Node `22.12.0` (`22.22.0` now aligned across `.nvmrc`, CI, and `render.yaml`, with `jsdom@^26.1.0` declared in `client/package.json` and hoisted cleanly); caught `UNIT_ECONOMICS.md` basing Meterline revenue on pre-optimisation spend instead of post-optimisation addressable spend; caught `isResolvedWorkloadLine` type predicate missing `IntakeMappedLine` intersection; split cold-start `satori`/`resvg` PNG OG render into its own `30s` test case after it exceeded the combined `20s` test timeout.

## 5. Self-rating

Draft in progress — owner to provide a 1–10 rating and one sentence each for discipline, code quality, design sense, problem-solving, and product thinking.
