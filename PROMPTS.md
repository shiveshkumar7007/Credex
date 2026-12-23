# Prompts

**Status:** Implemented on Day 4 (`2026-12-23`) in [`server/src/services/intake.ts`](server/src/services/intake.ts) (`INTAKE_SYSTEM_PROMPT`). `AI_ENABLED` defaults to `false`; no LLM call is made unless both `AI_ENABLED="true"` and `OPENAI_API_KEY` are configured server-side.

## Plain-English workload intake prompt

`INTAKE_SYSTEM_PROMPT` instructs the model (`OPENAI_INTAKE_MODEL`, defaulting to `gpt-4o-mini`, `temperature: 0`, `response_format: { type: "json_object" }`) to:

1. Return strictly valid JSON with `lines` (1 to 20 workload objects) and `notes` (short assumption strings).
2. **Never calculate costs, savings, discounts, or token prices.** All cost arithmetic runs deterministically inside `@credex/shared`.
3. Choose `provider` and `modelId` strictly from the active verified catalog injected into the system prompt at startup.
4. Set all per-field `inferred` booleans (`provider`, `modelId`, `requestsPerMonth`, `averageInputTokens`, `averageOutputTokens`, `taskType`, `qualityRequirement`, `repeatedPrefixShare`, `batchableShare`), marking any unstated or ambiguous value `true` and recording the assumption in `notes`.

## Output schema & safety bounds

- Request validation: `intakeRequestSchema` (`10` to `2,000` characters) in [`shared/src/report.ts`](shared/src/report.ts).
- Response validation: `intakeResponseSchema` reusing `workloadLinesSchema` (`shared/src/workload.ts` + `shared/src/report.ts`), rejecting unknown fields and provider/model mismatches.
- Bounds: per-IP fixed-window rate limit (`10/hour` via `rate_limits`), atomic `$5` daily spend cap (`llm_spend`, reserving `$0.02` before the request), and `10s` timeout.
- Failure behaviour: disabled, rate-limited, over-budget, timed-out, or invalid responses return structured JSON errors so the client falls back cleanly to manual entry.
- Review requirement: extracted lines populate the editable form with `"Inferred by AI — review:"` badges that clear per field as the user edits them.

## Rationale and experiments

Prompt tuning against live OpenAI traffic has **not** been run in this sandbox (outbound HTTPS is blocked and `AI_ENABLED` defaults to `false`). No live prompt experiments are claimed.
