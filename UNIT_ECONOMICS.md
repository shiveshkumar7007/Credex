# Unit economics (TokenLedger -> Meterline)

> **Hypothetical planning model.** Every dollar figure, discount, margin, and conversion rate below is an **assumption**, not verified Meterline commercial terms or observed usage. **Owner must review after the 3 customer calls in `CUSTOMER_CONVERSATIONS.md`.**

## Baseline workload & hypothetical revenue model

The assignment states Meterline sells committed-use API capacity at a discount and assumes **20% off list price** inside the optimizer. It does _not_ state Meterline's wholesale cost or margin. For modeling only:

- **Pre-optimisation customer spend `[ASSUMPTION]`:** `$30,000/mo` (`$360,000/yr`)
- **Architectural optimisation reduction `[ASSUMPTION]`:** `50%` via downgrade, caching, batching, and routing _before_ Meterline's discount
- **Post-optimisation addressable spend `[FORMULA]`:** `$30,000 × (1 − 0.50) = $15,000/mo` (`$180,000/yr`) — _Meterline revenue uses this reduced base, never pre-optimisation spend_
- **Hypothetical wholesale discount Meterline negotiates `[ASSUMPTION]`:** `30%` off list price
- **Customer discount passed through (engine default):** `20%` (`$15,000 × 0.20 = $3,000/mo` net customer saving; `$12,000/mo` billed)
- **Hypothetical Meterline spread `[FORMULA]`:** `(30% − 20%) × $15,000 = $1,500/mo` = **`$18,000/yr` ACV**
- **Gross margin after billing/routing/support `[ASSUMPTION]`:** `80%` -> **`$14,400/yr` gross profit** (`$28,800` LTV over an assumed 2-year lifetime)

## Sensitivity analysis (per converted customer, all assumptions)

| Scenario         | Post-opt spend/mo | Wholesale / Cust. / Spread | Meterline ACV/yr | Year-1 GP (margin) | Customers for `$1M` ARR |
| ---------------- | ----------------- | -------------------------- | ---------------- | ------------------ | ----------------------- |
| **Conservative** | `$10,000`         | `25% / 20% / 5%`           | `$6,000`         | `$4,500` (`75%`)   | `167` net               |
| **Base**         | `$15,000`         | `30% / 20% / 10%`          | `$18,000`        | `$14,400` (`80%`)  | `56` net                |
| **Upside**       | `$25,000`         | `32% / 20% / 12%`          | `$36,000`        | `$28,800` (`80%`)  | `28` net                |

## Acquisition cost (CAC) & funnel break-even

Assume fully loaded cost to produce each qualified `highSavings` report lead is **`$40`** `[ASSUMPTION]` (hosting, content, AI intake capped `<= $0.02/call`), plus channel effort:

- **Organic / community (`Show HN`, Slack, Discord):** `$500/mo` founder time ÷ `1` win = **`$500` CAC** `[ASSUMPTION]`
- **Warm outbound pre-call reports:** `$2,500/mo` SE time ÷ `2` wins = **`$1,250` CAC** `[ASSUMPTION]`
- **SEO / content calculators:** `$1,500/mo` ÷ `1` win = **`$1,500` CAC** `[ASSUMPTION]`

In the **Base** scenario (`15%` report -> booked call × `20%` call -> customer = **`3%`** overall conversion):

- `1 ÷ 0.03 = 33.3` qualified reports -> `5` calls -> `1` customer (`$1,333` report cost vs `$14,400` year-1 GP, payback `< 2 months`).
- Break-even with `$1,500` sales overhead + `$40`/report stays profitable down to **`~1%`** overall conversion (`$5,500` cost < `$14,400` GP).

## $1M ARR in 18 months (Base scenario math)

`$1,000,000 ÷ $18,000 ACV = 55.6` -> **`56` net customers** (`62` gross wins allowing `~10%` churn):

- `62 ÷ 0.03 = 2,067` qualified `highSavings` reports over 18 months (`~115/mo`)
- `2,067 × 0.15 = 310` booked calls (`~17/mo`) -> `310 × 0.20 = 62` closed deals (`~3.4/mo`)

## Key risks & what must be validated

- **Discount availability:** Does Meterline actually secure `>= 30%` wholesale discounts across multi-provider traffic?
- **Utilization & churn:** Minimum commitment risk if customer traffic drops after contract signing.
- **Workload mix & price compression:** Frontier price cuts shrink gross dollar ACV per seat.
- **Quality & trust:** Downgrade recommendations must pass customer evals so leads do not churn at discovery.
