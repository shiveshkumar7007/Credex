# Model quality tiers

**Status:** All 21 priced models across OpenAI, Anthropic, Google, Mistral, DeepSeek, and Groq (hosted open-weight) have source-backed tier placements checked on 2026-12-17. Placement is a conservative baseline, not a guarantee of workload accuracy.

Every placement cites the exact model-specific documentation page or lifecycle/release-notes page opened by the AI agent (never bare domain roots, `/models` index pages, or `/pricing` pages). Indirect placements carry explicit judgment notes.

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

| Model                                                               | Chat     | Classification / extraction | Summarisation | Code generation | RAG-Q&A  | Agentic  | Exact source URL                                               | Supporting note (<15 words) & judgment                                                   |
| ------------------------------------------------------------------- | -------- | --------------------------- | ------------- | --------------- | -------- | -------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| GPT-6.3 Astra (`gpt-6.3-astra`)                                     | frontier | frontier                    | frontier      | frontier        | frontier | frontier | https://developers.openai.com/api/docs/models/gpt-6.3-astra    | Flagship model for complex reasoning and agentic coding; frontier across tasks.          |
| GPT-6.2 Sol (`gpt-6.2-sol`)                                         | mid      | mid                         | mid           | mid             | mid      | mid      | https://developers.openai.com/api/docs/models/gpt-6.2-sol      | Balanced workhorse for everyday tasks and coding; judgment: mid across tasks.            |
| GPT-6 Luna (`gpt-6-luna`)                                           | small    | small                       | small         | small           | small    | small    | https://developers.openai.com/api/docs/models/gpt-6-luna       | High-volume model for latency-sensitive sorting and background work; small tier.         |
| Claude Fable 5.2 (`claude-fable-5-2`)                               | frontier | frontier                    | frontier      | frontier        | frontier | frontier | https://platform.claude.com/docs/en/models/fable-5-2/overview  | Specialist model for demanding reasoning and long-horizon agentic work; frontier.        |
| Claude Opus 5.5 (`claude-opus-5-5`)                                 | frontier | frontier                    | frontier      | frontier        | frontier | frontier | https://platform.claude.com/docs/en/models/opus-5-5/overview   | Primary default for long-running agentic coding and knowledge work; frontier.            |
| Claude Sonnet 5.5 (`claude-sonnet-5-5`)                             | mid      | mid                         | mid           | mid             | mid      | mid      | https://platform.claude.com/docs/en/models/sonnet-5-5/overview | Best speed and intelligence balance for scoped tasks; judgment: mid.                     |
| Claude Haiku 5.5 (`claude-haiku-5-5`)                               | small    | small                       | mid           | small           | small    | small    | https://platform.claude.com/docs/en/models/haiku-5-5/overview  | High-volume routing, extraction, and classification; judgment: mid for summarisation.    |
| Gemini 4 Carbon (`gemini-4-carbon`)                                 | frontier | frontier                    | frontier      | frontier        | frontier | frontier | https://ai.google.dev/gemini-api/docs/models/gemini-4-carbon   | Strongest frontier reasoning model for software engineering and cybersecurity; frontier. |
| Gemini 4 Hydrogen (`gemini-4-hydrogen`)                             | mid      | mid                         | mid           | mid             | mid      | mid      | https://ai.google.dev/gemini-api/docs/models/gemini-4-hydrogen | Fast high-intelligence model for everyday multimodal and agent workflows; judgment: mid. |
| Gemini 2.5 Flash-Lite (`gemini-2.5-flash-lite`)                     | small    | small                       | small         | small           | small    | small    | https://ai.google.dev/gemini-api/docs/deprecations             | Restricted to existing active projects; lightweight Flash-Lite class; small tier.        |
| Mistral Large 4 (`mistral-large-4-0`)                               | frontier | frontier                    | frontier      | mid             | frontier | mid      | https://docs.mistral.ai/models/mistral-large-4-0               | Flagship generalist; judgment sets code/agentic to mid without direct opened benchmark.  |
| Mistral Small 4 (`mistral-small-4-0-26-03`)                         | mid      | mid                         | mid           | mid             | mid      | mid      | https://docs.mistral.ai/models/mistral-small-4-0-26-03         | Hybrid MoE instruct, reasoning, and agentic coding model; judgment: mid.                 |
| Ministral 3 3B (`ministral-3b-2512`)                                | small    | small                       | small         | small           | small    | small    | https://docs.mistral.ai/models/ministral-3-3b-25-12            | Compact 3B edge model for low-resource latency-sensitive workloads; small tier.          |
| DeepSeek V4 Pro (`deepseek-v4-pro`)                                 | frontier | frontier                    | frontier      | frontier        | frontier | frontier | https://api-docs.deepseek.com/news                             | Escalation model for heavier reasoning/coding (being phased out); frontier.              |
| DeepSeek V4.1 Flash (`deepseek-flash`)                              | mid      | mid                         | mid           | mid             | mid      | mid      | https://api-docs.deepseek.com/news                             | DeepSeek-V4.1-Flash-1214 MoE for agentic tool-use and Terminal-Bench 4.1; judgment: mid. |
| Llama 3.3 70B Versatile (`llama-3.3-70b-versatile`)                 | mid      | mid                         | mid           | mid             | mid      | mid      | https://console.groq.com/docs/model/llama-3.3-70b-versatile    | 70B Llama 3.3 model (retired on Groq self-serve); judgment: mid.                         |
| Llama 4 Scout 17B 16E (`meta-llama/llama-4-scout-17b-16e-instruct`) | mid      | mid                         | mid           | mid             | mid      | mid      | https://console.groq.com/docs/deprecations                     | Multimodal MoE Llama 4 Scout (deprecated on Groq); judgment: mid.                        |
| Llama 3.1 8B Instant (`llama-3.1-8b-instant`)                       | small    | small                       | small         | small           | small    | small    | https://console.groq.com/docs/model/llama-3.1-8b-instant       | Compact 8B Llama 3.1 model (retired on Groq self-serve); small.                          |
| Qwen 3.8 27B (`qwen/qwen3.8-27b`)                                   | frontier | frontier                    | frontier      | frontier        | frontier | frontier | https://console.groq.com/docs/model/qwen-qwen3.8-27b           | Active Groq open-weight preview model; judgment: flagship open-weight on Groq.           |
| OpenAI GPT-OSS 120B (`openai/gpt-oss-120b`)                         | mid      | mid                         | mid           | mid             | mid      | mid      | https://console.groq.com/docs/model/openai-gpt-oss-120b        | Active 120B production MoE replacement for Llama 3.3 70B on Groq; judgment: mid.         |
| OpenAI GPT-OSS 20B (`openai/gpt-oss-20b`)                           | small    | small                       | small         | small           | small    | small    | https://console.groq.com/docs/model/openai-gpt-oss-20b         | Active 20B production MoE replacement for Llama 3.1 8B on Groq; small.                   |

## Judgment notes

- Where direct per-task public leaderboard tables were not opened (`gpt-6.2-sol`, `gemini-4-hydrogen`, `mistral-small-4-0-26-03`, `deepseek-flash`, `claude-sonnet-5-5`, and Groq Llama 70B/Scout), placements remain explicit judgment calls backed by each model's official documentation.
- Unverified benchmark references that were not directly opened were removed.
- `getModelTier` throws an explicit error when a model or task placement is missing rather than returning `undefined` via type cast.
- `code-generation` and `agentic` require `mid` or `frontier` quality by default to avoid recommending undersized models on multi-step or code synthesis tasks.
