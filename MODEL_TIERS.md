# Model quality tiers

**Status:** All 18 priced models across OpenAI, Anthropic, Google, Mistral, DeepSeek, and Groq (hosted Llama) have source-backed tier placements checked on 2026-12-17. Placement is a conservative baseline, not a guarantee of workload accuracy.

Every placement below cites official provider model documentation or Arena leaderboard comparisons (`arena.ai`) rather than pricing-only pages; indirect judgment calls are noted explicitly.

## Tier definitions

| Tier     | Meaning                                                                                       |
| -------- | --------------------------------------------------------------------------------------------- |
| frontier | Strongest available model class for demanding or agentic work; use for `must-stay-frontier`.  |
| mid      | Balanced task quality and cost; acceptable for `good-enough` and all `cheapest-that-works`.   |
| small    | Cheapest credible class for a task; acceptable for `cheapest-that-works` on non-complex work. |

## Quality requirement mapping

| Quality requirement   | Acceptable tiers                                                                                       |
| --------------------- | ------------------------------------------------------------------------------------------------------ |
| `must-stay-frontier`  | `frontier` only                                                                                        |
| `good-enough`         | `frontier` or `mid`                                                                                    |
| `cheapest-that-works` | `frontier`, `mid`, or `small` (except `code-generation` and `agentic`, which require `frontier`/`mid`) |

For `code-generation` and `agentic` work, `isTierAcceptable` requires at least `mid` tier even under `cheapest-that-works`, and default routing skips small-tier routing for those two task types unless explicitly configured in `EngineConfig`.

## Tier table

| Model                                                               | Chat     | Classification / extraction | Summarisation | Code generation | RAG-Q&A  | Agentic  | Sources and judgment                                                                                                                                       |
| ------------------------------------------------------------------- | -------- | --------------------------- | ------------- | --------------- | -------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GPT-6.3 Astra (`gpt-6.3-astra`)                                     | frontier | frontier                    | frontier      | frontier        | frontier | frontier | https://developers.openai.com/api/docs/models & https://arena.ai — flagship evaluations (Terminal-Bench 4.1, Text Arena); frontier across tasks.           |
| GPT-6.2 Sol (`gpt-6.2-sol`)                                         | mid      | mid                         | mid           | mid             | mid      | mid      | https://developers.openai.com/api/docs/models — documented everyday workhorse (~90–95% of Astra capability); judgment: mid across tasks.                   |
| GPT-6 Luna (`gpt-6-luna`)                                           | small    | small                       | small         | small           | small    | small    | https://developers.openai.com/api/docs/models/gpt-6-luna — efficient high-volume sorting/routing model; small tier.                                        |
| Claude Fable 5.2 (`claude-fable-5-2`)                               | frontier | frontier                    | frontier      | frontier        | frontier | frontier | https://platform.claude.com/docs/en/models/fable-5-2/overview & https://arena.ai — top reasoning/long-horizon agentic model; frontier.                     |
| Claude Opus 5.5 (`claude-opus-5-5`)                                 | frontier | frontier                    | frontier      | frontier        | frontier | frontier | https://platform.claude.com/docs/en/models/opus-5-5/overview & https://arena.ai — long-running agentic coding/knowledge model; frontier.                   |
| Claude Sonnet 5.5 (`claude-sonnet-5-5`)                             | mid      | mid                         | mid           | mid             | mid      | mid      | https://platform.claude.com/docs/en/models/sonnet-5-5/overview — speed/intelligence balance; judgment: mid across tasks.                                   |
| Claude Haiku 5.5 (`claude-haiku-5-5`)                               | small    | small                       | mid           | small           | small    | small    | https://platform.claude.com/docs/en/models/haiku-5-5/overview — high-volume extraction/routing; judgment: mid for summarisation.                           |
| Gemini 4 Carbon (`gemini-4-carbon`)                                 | frontier | frontier                    | frontier      | frontier        | frontier | frontier | https://ai.google.dev/gemini-api/docs/models & https://arena.ai — Google flagship reasoning model; frontier across tasks.                                  |
| Gemini 4 Hydrogen (`gemini-4-hydrogen`)                             | mid      | mid                         | mid           | mid             | mid      | mid      | https://ai.google.dev/gemini-api/docs/models — balanced Gemini 4 tier for everyday coding/agents; judgment: mid.                                           |
| Gemini 2.5 Flash-Lite (`gemini-2.5-flash-lite`)                     | small    | small                       | small         | small           | small    | small    | https://ai.google.dev/gemini-api/docs/models — lightweight active Flash-Lite tier; small.                                                                  |
| Mistral Large 4 (`mistral-large-4-0`)                               | frontier | frontier                    | frontier      | mid             | frontier | mid      | https://docs.mistral.ai/models/mistral-large-4-0 — flagship generalist; judgment lowers code/agentic to mid without direct public coding benchmark opened. |
| Mistral Small 4 (`mistral-small-4-0-26-03`)                         | mid      | mid                         | mid           | mid             | mid      | mid      | https://docs.mistral.ai/models/mistral-small-4-0-26-03 — hybrid instruct/reasoning/coding model; judgment: mid.                                            |
| Ministral 3 3B (`ministral-3b-2512`)                                | small    | small                       | small         | small           | small    | small    | https://docs.mistral.ai/models/ministral-3-3b-25-12 — edge-focused 3B model; small tier for easy workloads.                                                |
| DeepSeek V4 Pro (`deepseek-v4-pro`)                                 | frontier | frontier                    | frontier      | frontier        | frontier | frontier | https://api-docs.deepseek.com & https://arena.ai — flagship DeepSeek model (reported DeepSWE/Terminal-Bench); frontier.                                    |
| DeepSeek V4.1 Flash (`deepseek-flash`)                              | mid      | mid                         | mid           | mid             | mid      | mid      | https://api-docs.deepseek.com — high-throughput MoE V4.1 Flash engine; judgment: mid rather than frontier.                                                 |
| Llama 3.3 70B Versatile (`llama-3.3-70b-versatile`)                 | mid      | mid                         | mid           | mid             | mid      | mid      | https://console.groq.com/docs/models & https://arena.ai — Groq-hosted 70B Llama; judgment: mid relative to proprietary frontier.                           |
| Llama 4 Scout 17B 16E (`meta-llama/llama-4-scout-17b-16e-instruct`) | mid      | mid                         | mid           | mid             | mid      | mid      | https://console.groq.com/docs/models — Groq-hosted Llama 4 Scout MoE; judgment: mid tier.                                                                  |
| Llama 3.1 8B Instant (`llama-3.1-8b-instant`)                       | small    | small                       | small         | small           | small    | small    | https://console.groq.com/docs/models — Groq-hosted 8B Llama 3.1 for high-volume low-latency tasks; small tier.                                             |

## Judgment notes

- Provider model cards and overview comparisons support conservative tiering; where direct task-specific leaderboard scores were not opened (`gpt-6.2-sol`, `gemini-4-hydrogen`, `mistral-small-4-0-26-03`, `deepseek-flash`, `claude-sonnet-5-5`, and Groq Llama 70B/Scout), placements remain explicit judgment calls.
- `getModelTier` throws an explicit error when a model or task placement is missing rather than returning `undefined` via type cast.
- `code-generation` and `agentic` require `mid` or `frontier` quality by default to avoid recommending undersized models on multi-step or code synthesis tasks.
