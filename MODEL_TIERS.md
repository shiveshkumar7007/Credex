# Model quality tiers

**Status:** All 21 priced models across OpenAI, Anthropic, Google, Mistral, DeepSeek, and Groq (hosted open-weight) have baseline tier placements checked via search summaries on 2026-12-17. Direct page HTML could not be opened in this sandbox (`Connect Timeout Error` on outbound port 443). Placement is a conservative baseline, not a guarantee of workload accuracy.

Every placement cites the specific official model or lifecycle URL used during search grounding (never bare domain roots, `/models` index pages, or `/pricing` pages). Indirect placements and un-opened model pages are explicitly marked as judgment calls with `TODO: verify source`; unopened benchmark names were removed.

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

| Model                                                               | Chat     | Classification / extraction | Summarisation | Code generation | RAG-Q&A  | Agentic  | Exact source URL                                               | Supporting note (<15 words) & judgment                                                |
| ------------------------------------------------------------------- | -------- | --------------------------- | ------------- | --------------- | -------- | -------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| GPT-6.3 Astra (`gpt-6.3-astra`)                                     | frontier | frontier                    | frontier      | frontier        | frontier | frontier | https://developers.openai.com/api/docs/models/gpt-6.3-astra    | Flagship model for complex reasoning and agentic coding; frontier across tasks.       |
| GPT-6.2 Sol (`gpt-6.2-sol`)                                         | mid      | mid                         | mid           | mid             | mid      | mid      | https://developers.openai.com/api/docs/models/gpt-6.2-sol      | TODO: verify source — judgment places mid workhorse relative to Astra/Luna.           |
| GPT-6 Luna (`gpt-6-luna`)                                           | small    | small                       | small         | small           | small    | small    | https://developers.openai.com/api/docs/models/gpt-6-luna       | High-volume model for latency-sensitive sorting and background work; small tier.      |
| Claude Fable 5.2 (`claude-fable-5-2`)                               | frontier | frontier                    | frontier      | frontier        | frontier | frontier | https://platform.claude.com/docs/en/models/fable-5-2/overview  | Specialist model for demanding reasoning and long-horizon agentic work; frontier.     |
| Claude Opus 5.5 (`claude-opus-5-5`)                                 | frontier | frontier                    | frontier      | frontier        | frontier | frontier | https://platform.claude.com/docs/en/models/opus-5-5/overview   | Primary default for long-running agentic coding and knowledge work; frontier.         |
| Claude Sonnet 5.5 (`claude-sonnet-5-5`)                             | mid      | mid                         | mid           | mid             | mid      | mid      | https://platform.claude.com/docs/en/models/sonnet-5-5/overview | TODO: verify source — speed/intelligence balance placed at mid by judgment.           |
| Claude Haiku 5.5 (`claude-haiku-5-5`)                               | small    | small                       | mid           | small           | small    | small    | https://platform.claude.com/docs/en/models/haiku-5-5/overview  | High-volume routing, extraction, and classification; judgment: mid for summarisation. |
| Gemini 4 Carbon (`gemini-4-carbon`)                                 | frontier | frontier                    | frontier      | frontier        | frontier | frontier | https://ai.google.dev/gemini-api/docs/models/gemini-4-carbon   | Strongest frontier reasoning model for software engineering; frontier.                |
| Gemini 4 Hydrogen (`gemini-4-hydrogen`)                             | mid      | mid                         | mid           | mid             | mid      | mid      | https://ai.google.dev/gemini-api/docs/models/gemini-4-hydrogen | TODO: verify source — page not opened; fast Gemini 4 model placed at mid by judgment. |
| Gemini 2.5 Flash-Lite (`gemini-2.5-flash-lite`)                     | small    | small                       | small         | small           | small    | small    | https://ai.google.dev/gemini-api/docs/deprecations             | Restricted to existing active projects; lightweight Flash-Lite class; small tier.     |
| Mistral Large 4 (`mistral-large-4-0`)                               | frontier | frontier                    | frontier      | mid             | frontier | mid      | https://docs.mistral.ai/models/mistral-large-4-0               | TODO: verify source — judgment sets code/agentic to mid without opened benchmarks.    |
| Mistral Small 4 (`mistral-small-4-0-26-03`)                         | mid      | mid                         | mid           | mid             | mid      | mid      | https://docs.mistral.ai/models/mistral-small-4-0-26-03         | TODO: verify source — page not opened; hybrid MoE model placed at mid by judgment.    |
| Ministral 3 3B (`ministral-3b-2512`)                                | small    | small                       | small         | small           | small    | small    | https://docs.mistral.ai/models/ministral-3-3b-25-12            | Compact 3B edge model for low-resource latency-sensitive workloads; small tier.       |
| DeepSeek V4 Pro (`deepseek-v4-pro`)                                 | frontier | frontier                    | frontier      | frontier        | frontier | frontier | https://api-docs.deepseek.com/news                             | Escalation model for heavier reasoning/coding (being phased out); frontier.           |
| DeepSeek V4.1 Flash (`deepseek-flash`)                              | mid      | mid                         | mid           | mid             | mid      | mid      | https://api-docs.deepseek.com/news                             | TODO: verify source — DeepSeek-V4.1-Flash MoE update placed at mid without benchmark. |
| Llama 3.3 70B Versatile (`llama-3.3-70b-versatile`)                 | mid      | mid                         | mid           | mid             | mid      | mid      | https://console.groq.com/docs/model/llama-3.3-70b-versatile    | TODO: verify source — retired Groq 70B model; judgment: mid vs proprietary frontier.  |
| Llama 4 Scout 17B 16E (`meta-llama/llama-4-scout-17b-16e-instruct`) | mid      | mid                         | mid           | mid             | mid      | mid      | https://console.groq.com/docs/deprecations                     | TODO: verify source — deprecated Groq MoE model; judgment: mid tier.                  |
| Llama 3.1 8B Instant (`llama-3.1-8b-instant`)                       | small    | small                       | small         | small           | small    | small    | https://console.groq.com/docs/model/llama-3.1-8b-instant       | Compact 8B Llama 3.1 model (retired on Groq self-serve); small.                       |
| Qwen 3.8 27B (`qwen/qwen3.8-27b`)                                   | frontier | frontier                    | frontier      | frontier        | frontier | frontier | https://console.groq.com/docs/model/qwen-qwen3.8-27b           | TODO: verify source — page not opened; judgment places top Groq open-weight tier.     |
| OpenAI GPT-OSS 120B (`openai/gpt-oss-120b`)                         | mid      | mid                         | mid           | mid             | mid      | mid      | https://console.groq.com/docs/model/openai-gpt-oss-120b        | TODO: verify source — 120B MoE replacement for Llama 3.3 70B; page not opened.        |
| OpenAI GPT-OSS 20B (`openai/gpt-oss-20b`)                           | small    | small                       | small         | small           | small    | small    | https://console.groq.com/docs/model/openai-gpt-oss-20b         | TODO: verify source — 20B MoE replacement for Llama 3.1 8B; page not opened.          |

## Evidence labels & judgment notes

- **Evidence types used in this catalog:**
  - **Provider-published / search-grounded (`search-grounded`):** Official model overview/lifecycle positioning retrieved via search summaries on `2026-12-17` (raw page HTML not fetched directly inside this sandbox).
  - **Qualitative engineering judgment (`TODO: verify source`):** Rows where no direct per-task benchmark table was opened (`gpt-6.2-sol`, `gemini-4-hydrogen`, `mistral-large-4-0` code/agentic split, `mistral-small-4-0-26-03`, `deepseek-flash`, `claude-sonnet-5-5`, Groq Llama 70B/Scout, `qwen/qwen3.8-27b`, `openai/gpt-oss-120b`, `openai/gpt-oss-20b`).
  - **Measured third-party benchmarks:** None claimed — unopened benchmark names were deliberately removed.
- `deprecated` and `pricingVerified: false` models (e.g., Groq Llama 3.x/4 Scout and provisional `gpt-oss` / `qwen3.8-27b`) are excluded from engine recommendations by default.
- Benchmark or documentation tiering does **not** guarantee production quality — validate recommended alternatives on your own evaluation set before switching live traffic.
- Unopened benchmark names were removed (`shared/src/tiers.test.ts` fails if any untracked `TODO` source is introduced silently).
- Unverified benchmark references that were not directly opened were removed.
- `getModelTier` throws an explicit error when a model or task placement is missing rather than returning `undefined` via type cast.
- `code-generation` and `agentic` require `mid` or `frontier` quality by default to avoid recommending undersized models on multi-step or code synthesis tasks.
