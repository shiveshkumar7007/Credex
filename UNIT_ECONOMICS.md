# Unit economics (TokenLedger -> Meterline)

> **Status & review notice:** All figures below are **planning assumptions**, not observed metrics. **Owner must review and adjust after holding the 3 real customer calls in `CUSTOMER_CONVERSATIONS.md`.**

## Converted-customer value and margin assumptions

Assume Meterline sells committed LLM capacity / managed routing agreements to teams surfaced by TokenLedger:

- **Target customer monthly pre-optimisation LLM spend (assumption):** `$15,000/month` (`$180,000/year`)
- **Average annual contract value / ACV to Meterline (assumption):** **`$36,000` ARR** (`$3,000/month` net platform / committed-spend fee equivalent at an assumed **20%** take/margin spread on `$15k/mo` retained volume, or a flat `$3k/mo` enterprise commitment)
- **Gross margin (assumption):** **`75%`** (software margin plus thin infrastructure/support overhead)
- **Gross profit per converted customer per year (assumption):** `$36,000 × 0.75 = $27,000/year` (assuming 12-month retention; **`$54,000`** LTV at an assumed 2-year lifetime)

## CAC by GTM channel (assumptions)

| Channel                                                              | Cost components (monthly)                      | Assumed customers won / mo | Assumed CAC               |
| -------------------------------------------------------------------- | ---------------------------------------------- | -------------------------- | ------------------------- |
| **Founder / community organic** (Show HN, MLOps Slack, open presets) | `$500/mo` in founder time allocation + hosting | `1` customer / month       | **`$500`** (assumption)   |
| **Meterline outbound / warm pipeline pre-call reports**              | `$2,500/mo` AE/SE time allocation              | `2` customers / month      | **`$1,250`** (assumption) |
| **Content / SEO calculators** (caching, batch comparisons)           | `$1,500/mo` writing + maintenance              | `1` customer / month       | **`$1,500`** (assumption) |

Even at `$1,500` blended CAC vs `$27,000` year-1 gross profit, **LTV:CAC ≈ 36×** (or `18×` year-1 payback in `< 1 month` once onboarded, assumption). Max break-even CAC at 75% year-1 gross margin is `$27,000`.

## Report-to-call and call-to-customer conversion needed for profitability

Assume each qualified report lead costs **`$40`** fully loaded (content + hosting + AI intake at `<$0.02/report`):

- **At `15%` report -> booked call** and **`20%` call -> paying customer** (overall **`3%`** report-to-customer conversion, assumption):
  - `33.3` qualified reports yield `5` calls and `1` paying customer (`$36,000` ACV / `$27,000` year-1 GP).
  - Effective report-acquisition cost = `33.3 × $40 = $1,333` per won customer (`< 5%` of year-1 gross profit).
- **Minimum break-even threshold (at `$1,500` sales/onboarding cost + `$40`/report):** even `1%` overall conversion (`100` reports -> `10` calls -> `1` customer = `$5,500` cost) stays profitable against `$27,000` year-1 gross profit.

## Conditions and math for $1M ARR in 18 months

- **Target:** `$1,000,000` ARR at **`$36,000` average ACV** requires **`28` net paying customers** (`28 × $36,000 = $1,008,000` ARR, assuming `0%` net churn adjustment or `31` gross wins allowing `~10%` logo churn, assumption).
- **Funnel arithmetic over 18 months (using the 15% × 20% = 3% assumption):**
  - `31` gross customers ÷ `3%` overall conversion = **`1,034` qualified `highSavings` reports** over 18 months (**~`58` qualified reports/month**), generating **`155` booked calls** (~`9` calls/month) and ~`1.7` closed deals/month.
- **Conditions required:**
  1. Engine recommendations survive technical quality evaluations (no fabricated savings).
  2. Shareable `/r/:id` reports convert engineers into internal champions forwarding to VP Eng / CFO.
  3. Meterline delivers genuine committed-capacity discounts and SLA support so year-1 churn stays `<= 10%`.

## Customer conversation validation placeholder

`TODO: owner to update after recording 3 real conversations in CUSTOMER_CONVERSATIONS.md.` Verify realistic monthly spend bands, whether `20%` committed discount feels credible, and willingness to book a procurement call at `>$1,000/mo` savings.
