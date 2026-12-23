# Customer interview kit

Use this guide for 10–15 minute conversations with people who pay for LLM APIs. Ask permission before recording or quoting anyone. Do not fill in answers later from memory if no notes were taken.

## Interview questions

1. About how much does your team spend on LLM APIs in a typical month, and how much does that vary?
2. Which providers and models do you use, and what workloads does each handle?
3. How do you currently decide which model is appropriate for a workload?
4. What have you tried to reduce LLM cost, and what happened?
5. Before this conversation, how familiar were you with prompt caching? Do you use it, and what makes it easier or harder?
6. How familiar are you with batch pricing or asynchronous processing? Which workloads could wait up to 24 hours?
7. What would you need to see in a cost report before trusting its savings estimate?
8. Which assumptions or missing details would make you reject a cost report (for example, an assumed 80% cache hit rate or 20% committed-use discount)?
9. What would make you share a report with a teammate or decision-maker?
10. Would you trust a 20% committed-use discount estimate enough to talk to a vendor about committed LLM capacity? What terms or evidence would you need first?

## LinkedIn/X DM — editable draft

Hi [name] — I’m Shivesh, a B.Tech student at MNNIT Allahabad, building an open personal project called TokenLedger to help teams analyze LLM API costs. Would you be open to a 10–15 minute conversation about how your team manages model usage and spend? This is research, not a sales call. I’ll only use notes or quotes with your permission.

## Email — editable draft

**Subject:** 10–15 minutes on how your team manages LLM API spend?

Hi [name],

I’m Shivesh, a B.Tech student at MNNIT Allahabad. I’m researching how teams that pay for LLM APIs choose models and manage costs for a personal open-source project (TokenLedger). Would you be available for a 10–15 minute conversation? This is not a sales call, and I’ll only include notes or quotes with your permission.

Thanks,
Shivesh

## Discord or Slack community post — editable draft

Hey everyone — I’m a final-year CS student building an open, deterministic LLM API cost optimizer and FinOps workbench (TokenLedger). Looking to chat for 10–15 minutes with anyone paying for OpenAI / Anthropic / Gemini / DeepSeek / Groq APIs in production to sanity-check what actually matters in a cost breakdown (caching assumptions, batch trade-offs, committed spend). Pure research, not selling anything — happy to share the finished tool once live! DM if you have 10 mins this week.

## What to do with the notes

1. During the call, capture raw phrases verbatim in the note-taking template below; ask explicitly before naming the person or quoting them.
2. Immediately after the call (while memory is fresh), copy the completed note into `CUSTOMER_CONVERSATIONS.md` under `## Conversation N`, recording **one surprising insight** and **what it changed in the product**.
3. Cross-check whether interviewees challenge any default assumption (for example, 80% cache hit rate, 20% committed discount, or routing shares) and adjust `docs/assumptions.md`, `GTM.md`, or `LANDING_COPY.md` accordingly, referencing the conversation number.
4. Keep `CUSTOMER_CONVERSATIONS.md` free of invented placeholders or paraphrased memories; mark unverified spend numbers as approximate (`~`).

## Note-taking template

- Name or initials:
- Role:
- Company stage:
- Approximate monthly LLM spend:
- Date and duration:
- Direct quotes (at least three, verbatim; include only with permission): 1. 2. 3.
- Most surprising thing they said:
- What it changed in the product:
- Permission for attribution:
