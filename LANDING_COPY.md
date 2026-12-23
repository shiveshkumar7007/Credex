# Landing copy (TokenLedger)

> **Status & review notice:** Updated to match the Day 4–6 implementation. **Owner must review and adjust copy after holding the 3 real customer calls in `CUSTOMER_CONVERSATIONS.md`.**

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

Manual workload drafts are kept in your browser's `localStorage` so refreshes preserve your inputs. When you click **Generate shareable link** or submit **Save & email report** / **Notify me**, your workload estimate snapshot and server-recomputed result are stored in Neon Postgres at an unguessable `/r/:id` URL (public URLs and PNG previews contain **no** email, company, or role). Your email, optional company/role/spend band, and intent are stored privately in the `leads` table and never exposed publicly. If you opt in to the optional plain-English AI intake (when `AI_ENABLED="true"`), the short description (`<= 1,000` chars) is sent server-side to the configured LLM provider strictly for JSON extraction and is not stored in Postgres.

### How accurate is this?

All cost arithmetic is deterministic and based on official provider per-1M-token rates checked via search summaries on `2026-12-17` (human spot-check pending). Savings are estimates driven by transparent assumptions—an 80% cache hit rate on repeated prefixes, task-based routing shares, DeepSeek blended peak/off-peak hours (`35/168`), and a 20% Meterline committed discount applied last. Always benchmark quality on your own prompts before migrating.

### Is the tool free?

Yes. TokenLedger's workload calculator, comparison breakdown, and assumptions are completely free to run without creating an account.

### Do you send my prompts to an LLM?

No for calculations—the cost engine runs pure TypeScript pricing math with zero LLM calls. Only when you explicitly click **Fill form from description** (and the server enables `AI_ENABLED="true"`) is your short workload summary sent to the configured LLM provider behind a daily spend cap and mandatory review table.

### Can I share a report?

Yes. After calculating, click **Generate shareable link** to create an unguessable `/r/:id` URL with Express-injected Open Graph tags and a dynamic `1200×630` PNG preview (`/og/:id.png`). Email and company details are never included on shared URLs or preview images.

## Customer conversation validation placeholder

`TODO: owner to update after recording 3 real conversations in CUSTOMER_CONVERSATIONS.md.` Replace the MOCKED social proof only with verbatim, permission-granted quotes, and refine FAQ objections based on real buyer skepticism.
