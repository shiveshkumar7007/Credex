# Prompts

**Status:** Draft in progress. No LLM prompt is implemented on Day 1, and no LLM request is made by the current app. `AI_ENABLED` defaults to `false`.

## Planned plain-English workload intake

TODO: add the exact production prompt only after the intake endpoint and schema are implemented. The prompt must request structured workload extraction, preserve uncertainty, avoid inventing absent values, and leave all extracted fields reviewable by the user.

## Output schema

The current manual workload contract is defined in `shared/src/workload.ts`. It includes per-field `inferred` flags. Reuse that schema for server-side LLM output validation rather than duplicating a second definition.

## Rationale and experiments

TODO: document prompt design decisions and actual failed experiments after they have been run. No experiments are claimed for Day 1.
