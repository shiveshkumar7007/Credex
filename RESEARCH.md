# Research Foundation & Sector Landscape

TokenLedger's optimization engines, FinOps workbench, and Research Lab are grounded in peer-reviewed LLM systems research and production AI gateway economics (verified via web search on `2026-12-23`). Zero benchmark scores or unverified claims are fabricated.

## 1. Seminal Papers Integrated

| Paper / Framework                                           | Authors & Venue                        | Core Mechanism Integrated                                                                                    |
| ----------------------------------------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| [FrugalGPT](https://arxiv.org/abs/2305.05176)               | Chen, Zaharia, Zou (2023)              | Sequential LLM cascade cost model & exact break-even escalation ceiling `e* = 1 - (c_s + c_v) / c_f`.        |
| [RouteLLM](https://arxiv.org/abs/2406.18665)                | Ong et al., UC Berkeley / LMSYS (2024) | Binary query router model & break-even small-traffic share `p* = c_r / (c_f - c_s)`.                         |
| [Hybrid LLM](https://arxiv.org/abs/2404.14618)              | Ding et al. (2024)                     | Quality-aware dynamic routing framing (explicitly distinguishing qualitative defaults from trained routers). |
| [AutoMix](https://arxiv.org/abs/2310.12963)                 | Aggarwal et al. (2023)                 | Self-verification overhead (`c_v`) accounted inside sequential cascade economics.                            |
| [LLMLingua](https://arxiv.org/abs/2310.05736)               | Jiang et al. (2023)                    | Prompt compression guidance in decision report (`$0` auto-assumed).                                          |
| [LLMLingua-2](https://arxiv.org/abs/2403.12968)             | Pan et al. (2024)                      | Faithful prompt shortening factor option inside distillation/fine-tuning payback modeling.                   |
| [Prompt Cache](https://arxiv.org/abs/2311.04934)            | Gim et al., MLSys 2024                 | Modular prefix KV reuse and write-vs-read cache break-even math.                                             |
| [SGLang / RadixAttention](https://arxiv.org/abs/2312.07104) | Zheng et al. (2023)                    | Multi-turn prefix-cached vs. uncached `O(N²)` token growth simulator.                                        |
| [GPTCache](https://aclanthology.org/2023.nlposs-1.24/)      | Bang (2023, NLP-OSS)                   | Semantic caching listed as theoretical lever with explicit stateful/agentic risk caveat.                     |
| [Speculative Decoding](https://arxiv.org/abs/2211.17192)    | Leviathan et al. (2023)                | Self-hosted throughput context (distinguished from managed API token billing).                               |
| [TALE](https://arxiv.org/abs/2412.18547)                    | Han et al. (2024)                      | Token-budget-aware reasoning overhead multiplier & hypothetical cap comparison.                              |
| [s1 Budget Forcing](https://arxiv.org/abs/2501.19393)       | Muennighoff et al. (2025)              | Test-time compute scaling cost multiplier.                                                                   |
| [FinOps for AI](https://www.finops.org/)                    | FinOps Foundation                      | Unit-economics attribution, cost-per-task tracking, spend caps, and CSV/JSON BI exports.                     |

## 2. Industry Platform Patterns Reviewed

- **Artificial Analysis:** Log-scaled Pareto frontier scatter plots and multi-axis trade-offs (cost vs. tier/latency) → integrated in `ParetoFrontierChart.tsx` (explicitly using catalog tiers rather than invented benchmark scores).
- **Helicone / Langfuse:** Disaggregated token lifecycle costs (uncached input, cache read, cache write, storage, output, batch) and trace-level attribution → integrated in `FinOpsWorkbench.tsx` and `cliff-detector.ts`.
- **OpenRouter vs. LiteLLM:** Managed percentage-fee router (`~5.5%` adjustable credit fee ref.) vs. self-hosted proxy infra break-even → integrated in `gateway-comparison.ts`.
- **Not Diamond / Martian / Cloudflare AI Gateway / Requesty:** Dynamic routing, fallbacks, rate limiting, hard dollar spend caps, and geo-pinning (`us-only`, `eu-only`) → reflected in routing defaults, residency multipliers, and Postgres spend/rate guards.
- **Self-Hosting (H100 / vLLM) & Distillation:** Utilization Tax (`1 / utilization`) for fixed hourly GPU rentals vs. variable API tokens, plus fine-tuning payback amortization (`C_train / monthlyNetSaving`) with a 6-month base-model rotation risk flag.

## 3. Code Locations

- Verified citation registry: [`shared/src/research-citations.ts`](shared/src/research-citations.ts)
- Deterministic Research Lab math: [`shared/src/research-lab.ts`](shared/src/research-lab.ts)
- Interactive UI: [`client/src/components/ResearchLab.tsx`](client/src/components/ResearchLab.tsx)
