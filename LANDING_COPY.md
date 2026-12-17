# Landing copy (TokenLedger)

> **Status & review notice:** Drafted for the Day 3 UI launch. **Owner must review and adjust copy after holding the 3 real customer calls in `CUSTOMER_CONVERSATIONS.md`.**

## Hero headline (10 words or fewer)

Find real LLM API savings across six providers. _(7 words)_

## Subheadline (25 words or fewer)

TokenLedger models tier downgrades, prompt caching, batching, routing, and committed capacity with auditable math across six providers. _(17 words)_

## Primary CTA

Estimate my LLM savings

## Social proof

**MOCKED — not real customer evidence. Do not publish before real customer permission.**

> **[MOCKED]** "Seeing caching and batch discounts separately stopped us from double-counting savings in our Q4 budget deck." — _Placeholder Staff Engineer, Series B B2B SaaS (MOCKED — replace after customer interviews)_

## FAQ

### Is my data stored?

In the current Day 3 build, your workload lines are saved only in your browser's `localStorage` so refreshes keep your numbers; nothing is sent to a server. Once public report sharing (`/r/:id`) ships on Day 4, only explicitly submitted report snapshots and optional lead emails will be saved in Postgres.

### How accurate is this?

All cost arithmetic is deterministic and based on official provider per-1M-token rates checked via search summaries on `2026-12-17` (human spot-check pending). Savings are estimates driven by transparent assumptions—an 80% cache hit rate on repeated prefixes, task-based routing shares, DeepSeek blended peak/off-peak hours (`35/168`), and a 20% Meterline committed discount applied last. You should benchmark quality on your own prompts before migrating.

### Is the tool free?

Yes. TokenLedger's workload calculator, comparison breakdown, and assumptions are completely free to run without creating an account.

### Do you send my prompts to an LLM?

No. The calculator runs pure TypeScript pricing math locally in your browser. When the optional plain-English intake helper launches in a future milestone, only the short workload summary you choose to paste will be sent to the server, strictly under a daily spend cap and human review step.

### Can I share a report?

Not yet—shareable `/r/:id` report URLs and Open Graph preview cards are scheduled for Day 4. Today you can adjust inputs, duplicate lines, and screenshot or inspect every assumption directly on the page.

## Customer conversation validation placeholder

`TODO: owner to update after recording 3 real conversations in CUSTOMER_CONVERSATIONS.md.` Replace the MOCKED social proof only with verbatim, permission-granted quotes, and refine FAQ objections based on real buyer skepticism.
