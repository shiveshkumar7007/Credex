# Verified pricing sources

All prices below are USD per 1 million tokens and were checked on 2026-12-15. The OpenAI Batch API and Anthropic Message Batches are modeled at their published 50% discount from standard input/output rates. Cache write values use the documented default-duration multipliers: OpenAI 30-minute writes and Anthropic 5-minute writes.

## OpenAI

- GPT-6.3 Astra (`gpt-6.3-astra`): input $8.00 / output $40.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-15
- Prompt caching, GPT-6.3 Astra: write $10.00 / read $0.40 per 1M tokens — https://developers.openai.com/api/docs/pricing; https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-15
- Batch, GPT-6.3 Astra: input $4.00 / output $20.00 per 1M tokens — https://developers.openai.com/api/docs/guides/batch — checked 2026-12-15
- GPT-6.2 Sol (`gpt-6.2-sol`): input $2.00 / output $10.00 per 1M tokens — https://developers.openai.com/api/docs/pricing — checked 2026-12-15
- Prompt caching, GPT-6.2 Sol: write $2.50 / read $0.10 per 1M tokens — https://developers.openai.com/api/docs/pricing; https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-15
- Batch, GPT-6.2 Sol: input $1.00 / output $5.00 per 1M tokens — https://developers.openai.com/api/docs/guides/batch — checked 2026-12-15
- GPT-6 Luna (`gpt-6-luna`): input $0.10 / output $0.50 per 1M tokens — https://developers.openai.com/api/docs/models/gpt-6-luna — checked 2026-12-15
- Prompt caching, GPT-6 Luna: write $0.125 / read $0.01 per 1M tokens — https://developers.openai.com/api/docs/models/gpt-6-luna; https://developers.openai.com/api/docs/guides/prompt-caching — checked 2026-12-15
- Batch, GPT-6 Luna: input $0.05 / output $0.25 per 1M tokens — https://developers.openai.com/api/docs/models/gpt-6-luna; https://developers.openai.com/api/docs/guides/batch — checked 2026-12-15
- GPT-6 Luna long-context rate, prompts over 272,000 input tokens: input $0.20 / output $0.75 per 1M tokens — https://developers.openai.com/api/docs/models/gpt-6-luna — checked 2026-12-15
- Prompt caching, GPT-6 Luna long-context rate: write $0.25 / read $0.02 per 1M tokens — https://developers.openai.com/api/docs/models/gpt-6-luna — checked 2026-12-15
- Batch, GPT-6 Luna long-context rate: input $0.10 / output $0.375 per 1M tokens — https://developers.openai.com/api/docs/models/gpt-6-luna; https://developers.openai.com/api/docs/guides/batch — checked 2026-12-15

## Anthropic

- Claude Opus 5.5 (`claude-opus-5-5`): input $4.00 / output $20.00 per 1M tokens — https://platform.claude.com/docs/en/models/opus-5-5/overview — checked 2026-12-15
- Prompt caching, Claude Opus 5.5 (5-minute write): write $5.00 / read $0.20 per 1M tokens — https://platform.claude.com/docs/en/models/opus-5-5/overview; https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-15
- Batch, Claude Opus 5.5: input $2.00 / output $10.00 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/batch-processing — checked 2026-12-15
- Claude Sonnet 5.5 (`claude-sonnet-5-5`): input $2.00 / output $10.00 per 1M tokens — https://platform.claude.com/docs/en/models/sonnet-5-5/overview — checked 2026-12-15
- Prompt caching, Claude Sonnet 5.5 (5-minute write): write $2.50 / read $0.10 per 1M tokens — https://platform.claude.com/docs/en/models/sonnet-5-5/overview; https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-15
- Batch, Claude Sonnet 5.5: input $1.00 / output $5.00 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/batch-processing — checked 2026-12-15
- Claude Haiku 5.5 (`claude-haiku-5-5`), prompts up to 100,000 tokens: input $0.10 / output $0.50 per 1M tokens — https://platform.claude.com/docs/en/models/haiku-5-5/overview — checked 2026-12-15
- Prompt caching, Claude Haiku 5.5 (5-minute write; prompts up to 100,000 tokens): write $0.125 / read $0.01 per 1M tokens — https://platform.claude.com/docs/en/models/haiku-5-5/overview; https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-15
- Batch, Claude Haiku 5.5 (prompts up to 100,000 tokens): input $0.05 / output $0.25 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/batch-processing — checked 2026-12-15
- Claude Haiku 5.5, prompts over 100,000 tokens: input $0.50 / output $2.50 per 1M tokens — https://platform.claude.com/docs/en/models/haiku-5-5/overview — checked 2026-12-15
- Prompt caching, Claude Haiku 5.5 (5-minute write; prompts over 100,000 tokens): write $0.625 / read $0.05 per 1M tokens — https://platform.claude.com/docs/en/models/haiku-5-5/overview; https://platform.claude.com/docs/en/build-with-claude/prompt-caching — checked 2026-12-15
- Batch, Claude Haiku 5.5 (prompts over 100,000 tokens): input $0.25 / output $1.25 per 1M tokens — https://platform.claude.com/docs/en/build-with-claude/batch-processing — checked 2026-12-15
