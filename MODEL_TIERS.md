# Model quality tiers

**Status:** Initial source-backed placement for the models with verified or source-backed pricing. Placement is not a guarantee of workload accuracy. Groq Llama entries remain TODO until hosted prices are available.

For every tier placement below, the source is an official provider model page or pricing documentation checked on 2026-12-16. Provider documentation establishes capability or intended use but does not prove every task-specific ranking; judgment notes are explicit.

## Tier definitions

| Tier     | Meaning                                                                                      |
| -------- | -------------------------------------------------------------------------------------------- |
| frontier | Strongest available model class for demanding or agentic work; use for `must stay frontier`. |
| mid      | Balanced task quality and cost; may be accepted by `good enough is fine`.                    |
| small    | Cheapest credible class for a task; may be accepted by `cheapest that works`.                |

## Quality requirement mapping

| Quality requirement   | Acceptable tiers                                                                              |
| --------------------- | --------------------------------------------------------------------------------------------- |
| `must-stay-frontier`  | frontier only                                                                                 |
| `good-enough`         | frontier or mid                                                                               |
| `cheapest-that-works` | frontier, mid, or small only where the judgment notes say that class is credible for the task |

For code generation and agentic multi-step work, only frontier or mid models are accepted as a default. Small models are retained as routing candidates only when the task line explicitly allows it and its workload is judged easy.

## Tier table

| Model                 | Chat     | Classification/extraction | Summarisation | Code generation | RAG-Q&A  | Agentic  | Sources and judgment                                                                                                                                                                                                              |
| --------------------- | -------- | ------------------------- | ------------- | --------------- | -------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GPT-6.3 Astra         | frontier | frontier                  | frontier      | frontier        | frontier | frontier | https://developers.openai.com/api/docs/pricing — OpenAI’s flagship positioning; judgment: frontier for all task types.                                                                                                            |
| GPT-6.2 Sol           | mid      | mid                       | mid           | mid             | mid      | mid      | https://developers.openai.com/api/docs/pricing — judgment: documented everyday-work model, not the smallest or strongest tier.                                                                                                    |
| GPT-6 Luna            | small    | small                     | small         | small           | small    | small    | https://developers.openai.com/api/docs/models/gpt-6-luna — provider describes it as efficient/high-volume; judgment: best suited to routing and easy tasks.                                                                       |
| Gemini 2.5 Pro        | frontier | frontier                  | frontier      | frontier        | frontier | frontier | https://cloud.google.com/vertex-ai/generative-ai/pricing — judgment: strongest tier of the three selected Gemini models.                                                                                                          |
| Gemini 2.5 Flash      | mid      | mid                       | mid           | mid             | mid      | mid      | https://cloud.google.com/vertex-ai/generative-ai/pricing — judgment: balanced mid-tier selection.                                                                                                                                 |
| Gemini 2.5 Flash-Lite | small    | small                     | small         | small           | small    | small    | https://cloud.google.com/vertex-ai/generative-ai/pricing — judgment: smallest selected Gemini class.                                                                                                                              |
| Mistral Large 4       | frontier | frontier                  | frontier      | mid             | frontier | mid      | https://docs.mistral.ai/models/mistral-large-4-0 — provider calls it the most capable agentic/cybersecurity model; judgment: frontier for most text tasks and mid for coding/agentic because no direct task benchmark was opened. |
| Mistral Small 4       | mid      | mid                       | mid           | mid             | mid      | mid      | https://docs.mistral.ai/models/mistral-small-4-0-26-03 — provider describes hybrid instruct/reasoning/coding; judgment: mid across tasks.                                                                                         |
| Ministral 3 3B        | small    | small                     | small         | small           | small    | small    | https://docs.mistral.ai/models/ministral-3-3b-25-12 — provider describes best-in-class edge AI; judgment: small and credible only for easy workloads.                                                                             |
| DeepSeek V4 Pro       | frontier | frontier                  | frontier      | frontier        | frontier | frontier | https://api-docs.deepseek.com/quick_start/pricing — judgment: stronger DeepSeek model of the two selected; no direct public benchmark was opened for per-task placement.                                                          |
| DeepSeek V4.1 Flash   | mid      | mid                       | mid           | mid             | mid      | mid      | https://api-docs.deepseek.com/quick_start/pricing — provider describes Flash as optimized for long-context coding/agentic work; judgment: mid rather than frontier.                                                               |
| Claude Fable 5.2      | frontier | frontier                  | frontier      | frontier        | frontier | frontier | https://platform.claude.com/docs/en/models/fable-5-2/overview — provider describes demanding reasoning and long-horizon agentic work.                                                                                             |
| Claude Opus 5.5       | frontier | frontier                  | frontier      | frontier        | frontier | frontier | https://platform.claude.com/docs/en/models/opus-5-5/overview — provider describes long-running agentic coding and knowledge work.                                                                                                 |
| Claude Sonnet 5.5     | mid      | mid                       | mid           | mid             | mid      | mid      | https://platform.claude.com/docs/en/models/sonnet-5-5/overview — provider describes the speed/intelligence balance.                                                                                                               |
| Claude Haiku 5.5      | small    | small                     | mid           | small           | small    | small    | https://platform.claude.com/docs/en/models/haiku-5-5/overview — provider describes high-volume classification, extraction and routing; judgment: mid for summarisation.                                                           |

## Judgment notes

- A provider model description is not a public benchmark score. It supports only a conservative task-family placement.
- The placements for GPT-6.2 Sol, Gemini 2.5 Flash, Mistral Small 4, DeepSeek V4.1 Flash, and Claude Sonnet 5.5 are judgment calls until direct task-specific public evaluations are added.
- Code-generation and agentic routing should retain at least mid-tier quality unless a customer explicitly accepts lower quality in a `cheapest that works` line.
- Groq-hosted Llama models are omitted from this table until input/output prices are verified; no tier may be invented from unverified hosting data.
