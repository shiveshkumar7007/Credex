# Go-to-market plan (TokenLedger -> Meterline)

> **Status & review notice:** All numbers below are **explicit assumptions** (zero live usage or interview data exists yet). **Owner must review and adjust after holding the 3 real customer calls in `CUSTOMER_CONVERSATIONS.md`.**

## Exact target user

**VP of Engineering, Head of AI, or Staff Platform Engineer** at a **Series A to Series B SaaS company (20–120 employees)** spending **$5,000–$75,000/month (assumption)** across OpenAI, Anthropic, or Gemini in production—big enough that a monthly bill triggers CFO margin scrutiny, small enough that no dedicated FinOps engineer owns LLM procurement.

## Trigger moment and search intent

The trigger moment is **monthly cloud/AI invoice shock or gross-margin review before a board meeting or pricing tier change**. High-intent searches include:

- `openai vs anthropic prompt caching cost calculator`
- `reduce llm api bill without switching everything`
- `anthropic batch api 50 percent discount worth it`
- `open source vs proprietary llm cost comparison production`

## Specific online communities, newsletters, and lists

- **Communities:** Latent Space Discord, MLOps Community Slack (`#llm-ops`), r/LocalLLaMA, Hacker News ("Show HN"), Hugging Face Discord.
- **Newsletters:** _Latent Space_, _Ben's Bites_, _Import AI_, _TLDR AI_, _Pragmatic Engineer_ (sponsorships excluded during zero-budget month 1; target editorial/community mentions).
- **X lists:** AI infrastructure engineers, Applied AI founders, LLM eval/observability builders.

## First 100 users in 30 days with no paid budget

- **Days 1–7:** Direct outreach + 10–15 minute workflow reviews from the MLOps Slack and Latent Space communities; share pre-filled example reports for common patterns (support bot + nightly batch tagging) using `/r/:id` snapshots once live.
- **Days 8–18:** Publish a transparent teardown post (_"Why prompt caching and batch discounts don't stack everywhere"_) with an open link to TokenLedger on Hacker News ("Show HN") and Dev.to/Substack.
- **Days 19–30:** Add a zero-friction "Load your own workload" preset library (RAG Q&A, code assistant, ticket classifier) shared in engineering Slack channels and founder WhatsApp/Discord groups.

## Distribution channel only Meterline can use

**Existing Meterline committed-capacity / procurement pipeline:** Meterline sales engineers and advisors can send prospects a pre-filled TokenLedger audit link ahead of capacity calls, showing exact architectural savings (`optimisationSavings`) separately from Meterline's assumed 20% committed discount (`meterlineSavings`), turning an abstract discount pitch into a transparent, CFO-shareable savings memo.

## Good week-1 numbers (all assumptions)

- **100** unique visitors from community shares and "Show HN" (assumption)
- **35** completed workload calculations (**35%** calculator completion rate, assumption)
- **8** email leads or report shares captured (**~23%** of completed reports, assumption)
- **2** qualified calls booked from `highSavings` (`>$1,000/mo`) reports (assumption)

## Customer conversation validation placeholder

`TODO: owner to update after recording 3 real conversations in CUSTOMER_CONVERSATIONS.md.` Specifically test: which communities they actually read, whether trigger moment is CFO invoice review vs latency/eval failure, and what would make them forward a report internally.
