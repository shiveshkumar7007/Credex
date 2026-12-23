# Go-to-market plan (TokenLedger -> Meterline)

> **Evidence labels:** `[FACT]` = assignment brief; `[VERIFIED]` = community/newsletter confirmed active via search on 2026-12-23; `[HYPOTHESIS]` / `[ASSUMPTION]` = unvalidated estimate awaiting the 3 real customer calls in `CUSTOMER_CONVERSATIONS.md`.

## Exact target user & trigger moment

- **Target user `[HYPOTHESIS]`:** VP of Engineering, Head of AI, or Staff Platform Engineer at a Series A–B SaaS company (20–120 employees) spending **$5,000–$75,000/month `[ASSUMPTION]`** on OpenAI, Anthropic, or Gemini APIs without a dedicated FinOps team.
- **Trigger moment `[HYPOTHESIS]`:** Sudden monthly AI invoice jump or gross-margin review ahead of a board meeting or pricing change.
- **High-intent search queries `[ASSUMPTION]`:** `openai vs anthropic prompt caching cost calculator`, `reduce llm api bill without switching everything`, `anthropic batch api 50 percent discount worth it`, `llm cost optimization tool`.

## Distribution channels

- **Confirmed active communities & newsletters `[VERIFIED]`:**
  - **Hacker News ("Show HN"):** High concentration of engineering buyers reacting directly to transparent math teardowns.
  - **Latent Space** (newsletter & Discord): AI engineering builders shipping production agents and RAG systems.
  - **MLOps Community Slack:** Practitioners managing latency, model routing, and inference cost at scale.
  - **r/LocalLLaMA:** Builders comparing hosted open-weight alternatives against proprietary frontier models.
  - **TLDR AI** & **Pragmatic Engineer** (newsletters): Reach engineering leaders during zero-budget editorial pitches (no paid sponsorships in month 1).
- **Unverified candidate channels:** Niche X lists for AI infra engineers (`unverified candidate — curate manually before outreach`).

## Launch & first 100 users (30 days, $0 paid budget)

1. **Days 1–7 (validation & direct seeding):** Share pre-filled example audits (support bot + nightly batch tagging) with 15–20 engineers in MLOps Community Slack and Latent Space Discord while booking 10–15 minute discovery calls.
2. **Days 8–18 (technical launch):** Post `"Show HN: TokenLedger — deterministic LLM cost optimizer (no LLM math)"` plus a short teardown (_"Why prompt caching and batch discounts don't stack everywhere"_) and a Product Hunt listing `[HYPOTHESIS: ~100–200 visits]`.
3. **Days 19–30 (presets & sharing loop):** Publish reusable workload links (`/r/:id`) for RAG Q&A, code assistants, and classifiers so engineers share concrete reports internally with VPs and CFOs.

## Acquisition funnel & Meterline advantage

`Visitor -> Completed calculation -> Saved/shared /r/:id report (or email) -> highSavings (>$1,000/mo) lead -> Meterline capacity call`.

- **Why users trust it:** No login gate, deterministic math separated from LLM intake, explicit assumptions (`80%` hit rate, `20%` Meterline discount), `alreadyEfficient` honesty, and cited source URLs with check dates.
- **Meterline-only channel `[FACT + HYPOTHESIS]`:** Meterline sales engineers send prospects a pre-filled TokenLedger link before committed-capacity calls, framing architectural savings separately from Meterline's assumed committed discount in one CFO-ready memo.

## Key risks, objections & 30-day experiment targets

- **Risks:** Skepticism toward `20%` committed discount, fear of quality regressions on downgrades, and outdated pricing tables.
- **Week-1 / 30-day experiment targets `[ASSUMPTION — not measured]`:**
  - `100` unique visitors in week 1; `35%` calculator completion rate (`35` reports)
  - `25%` saved/shared or emailed reports (`~9` captures)
  - `15%` of `highSavings` (`>$1,000/mo`) reports requesting a capacity review call (`>= 2` calls)
  - **Pivot trigger:** Fewer than `10%` of `highSavings` reports shared or emailed after `100` completed audits signals a trust or missing-feature gap (e.g., CSV invoice upload or latency constraints).
