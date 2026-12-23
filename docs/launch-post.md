# Launch Post Drafts (TokenLedger)

> **Draft only — do not publish until live URL, screenshots, pricing spot-checks, and owner review are complete.** Zero traction, customer quotes, or user counts are claimed.

## 1. Hacker News — "Show HN"

**Title:** `Show HN: TokenLedger – Deterministic LLM API cost optimizer (no LLM math)`

**Body:**

We built **TokenLedger** (`<DEPLOYED_URL>` — placeholder), a free LLM API cost optimizer for engineering teams comparing spend across OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, and Groq (hosted open-weight).

Most calculators we saw either double-count caching and batch discounts or ask an LLM to guess pricing math. TokenLedger keeps all cost arithmetic 100% deterministic in a shared TypeScript engine (`/shared`):

1. **Candidate selection / downgrade** across task-specific quality tiers (with lifecycle gating excluding deprecated/unverified models)
2. **Prompt caching** on the chosen model (misses pay write price _instead of_ standard input where charged)
3. **Batch pricing** across both input and output tokens (stacking with caching only where officially documented)
4. **Small-tier routing** for conservative task-specific easy shares (skipped for `must-stay-frontier`, `code-generation`, and `agentic` by default)
5. **Committed capacity** (flat 20% discount applied last, tracked separately from `optimisationSavings` so already-efficient stacks are called out honestly)

Optional plain-English intake uses an LLM strictly to extract nullable fields inside a Zod schema behind a mandatory human review table, deterministic model-hint alias mapping, salted IP rate limits, and a clamped daily spend cap. Shared reports live at unguessable `/r/:id` URLs with Express-injected Open Graph tags and dynamic PNG previews (`/og/:id.png`) containing zero email or company data.

**Honest limits:** pricing entries were checked via search summaries (`2026-12-17`) with unverified fields flagged `TODO: verify` and excluded from recommendations; this project was built with an AI coding agent directed and reviewed by the owner.

Repo: `<GITHUB_REPO_URL>`

---

## 2. X / LinkedIn short post

Prompt caching and batch discounts don't stack everywhere — and applying a flat committed discount hides when your LLM stack is already efficient.

I built **TokenLedger** (`<DEPLOYED_URL>` — placeholder), a deterministic LLM cost optimizer across 6 providers:

- 5 marginal levers reconciled to the exact cent (no double-counting)
- Separates architectural savings from committed-capacity discounts
- Optional plain-English intake with an editable review table (zero LLM math)
- Shareable `/r/:id` links with dynamic PNG OG cards and zero PII

Pricing assumptions and lifecycle exclusions are documented openly. Would love feedback on what real invoice friction we missed.

_(Drafted by AI agent; replace `<DEPLOYED_URL>`, add screenshots, and edit in owner's own voice before posting.)_
