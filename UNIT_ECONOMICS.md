# Unit economics (TokenLedger -> Meterline)

> **Status & review notice:** All figures below are **planning assumptions**, not observed metrics or Meterline's actual provider contract terms. **Owner must review and adjust after holding the 3 real customer calls in `CUSTOMER_CONVERSATIONS.md`.**

## Meterline revenue model (assumption)

Assume Meterline resells pooled committed LLM capacity to teams surfaced by TokenLedger:

- **Customer pre-optimisation monthly spend (assumption):** `$30,000/month` (`$360,000/year`)
- **Architectural optimisation reduction (assumption):** **`50%`** saved through downgrade, caching, batching, and routing _before_ Meterline's discount
- **Optimised addressable monthly spend (assumption):** `$30,000 × (1 − 0.50) = $15,000/month` (`$180,000/year`) — _all Meterline revenue math below uses this post-optimisation base, never pre-optimisation spend_
- **Wholesale provider discount Meterline negotiates (assumption):** **`30%`** off list price on pooled committed volume
- **Discount passed to the customer (matching engine default):** **`20%`** off post-optimisation spend (`$15,000 × 0.20 = $3,000/month` customer savings -> `$12,000/month` billed to customer)
- **Meterline spread / ACV (assumption):** `30% − 20% = 10%` of post-optimisation addressable spend:
  - `$15,000 × 0.10 = $1,500/month` = **`$18,000/year` ACV**
- **Gross margin after support/billing/routing infra (assumption):** **`80%`**
- **Annual gross profit per converted customer (assumption):** `$18,000 × 0.80 = $14,400/year` (**`$28,800`** LTV at an assumed 2-year lifetime)

## CAC by GTM channel (assumptions)

| Channel                                                              | Cost components (monthly)                      | Assumed customers won / mo | Assumed CAC               |
| -------------------------------------------------------------------- | ---------------------------------------------- | -------------------------- | ------------------------- |
| **Founder / community organic** (Show HN, MLOps Slack, open presets) | `$500/mo` in founder time allocation + hosting | `1` customer / month       | **`$500`** (assumption)   |
| **Meterline outbound / warm pipeline pre-call reports**              | `$2,500/mo` AE/SE time allocation              | `2` customers / month      | **`$1,250`** (assumption) |
| **Content / SEO calculators** (caching, batch comparisons)           | `$1,500/mo` writing + maintenance              | `1` customer / month       | **`$1,500`** (assumption) |

At `$1,500` blended CAC vs `$28,800` 2-year LTV, **LTV:CAC ≈ 19.2×** (`9.6×` year-1 gross profit, payback `< 2 months` once onboarded, assumption). Maximum break-even CAC at 80% year-1 gross margin is `$14,400`.

## Report-to-call and call-to-customer conversion needed for profitability

Assume each qualified `highSavings` report lead costs **`$40`** fully loaded (content + hosting + AI intake capped at `<= $0.02/request` reservation):

- **At `15%` report -> booked call** and **`20%` call -> paying customer** (overall **`3%`** report-to-customer conversion, assumption):
  - `1 / 0.03 = 33.3` qualified reports yield `5` calls and `1` paying customer (`$18,000` ACV / `$14,400` year-1 GP).
  - Effective report-acquisition cost = `33.3 × $40 = $1,333` per won customer (`~9.3%` of year-1 gross profit).
- **Minimum break-even threshold (at `$1,500` sales/onboarding cost + `$40`/report):** even **`1%`** overall conversion (`100` reports -> `10` calls -> `1` customer = `$5,500` total cost) stays profitable against `$14,400` year-1 gross profit.

## Conditions and math for $1M ARR in 18 months

- **Target:** `$1,000,000` ARR (measured as Meterline net spread revenue) at **`$18,000` ACV** requires **`56` net paying customers** (`56 × $18,000 = $1,008,000` ARR).
- Allowing **`~10%`** logo churn over 18 months requires **`62` gross wins** (`62 × 0.90 = 55.8`).
- **Funnel arithmetic over 18 months (at `15% × 20% = 3%` overall conversion, assumption):**
  - `62 ÷ 0.03 = 2,067` qualified `highSavings` reports (**~`115`/month**)
  - `2,067 × 0.15 = 310` booked calls (**~`17`/month**)
  - `310 × 0.20 = 62` closed deals (**~`3.4`/month**)
- **Conditions required:**
  1. Engine recommendations survive real quality evaluations (no fabricated savings).
  2. Shareable `/r/:id` reports convert engineers into internal champions forwarding to VP Eng / CFO.
  3. Meterline can genuinely source `>= 30%` wholesale committed capacity discounts so passing `20%` leaves a viable `10%` spread.

## Customer conversation validation placeholder

`TODO: owner to update after recording 3 real conversations in CUSTOMER_CONVERSATIONS.md.` Verify realistic post-optimisation spend bands, whether a `20%` committed discount feels credible, and willingness to book a procurement call at `>$1,000/mo` savings.
