export interface ResearchCitation {
  id: string
  shortName: string
  title: string
  authors: string
  year: number
  venue: string
  url: string
  topic: 'routing' | 'caching' | 'compression' | 'reasoning' | 'decoding' | 'finops'
  keyFinding: string
  integratedIn: string
  caveat: string
}

/**
 * Curated registry of peer-reviewed papers and industry frameworks verified
 * via search on 2026-12-23. No unverified arXiv IDs, authors, or invented scores.
 */
export const RESEARCH_CITATIONS: readonly ResearchCitation[] = [
  {
    id: 'frugalgpt',
    shortName: 'FrugalGPT',
    title:
      'FrugalGPT: How to Use Large Language Models While Reducing Cost and Improving Performance',
    authors: 'Lingjiao Chen, Matei Zaharia, James Zou',
    year: 2023,
    venue: 'arXiv:2305.05176',
    url: 'https://arxiv.org/abs/2305.05176',
    topic: 'routing',
    keyFinding:
      'Formalizes prompt adaptation, LLM approximation, and LLM cascades across heterogeneous commercial API pricing.',
    integratedIn: 'Research Lab → Router vs. Cascade (exact break-even escalation ceiling e*)',
    caveat:
      'Headline savings depend heavily on query difficulty distribution and verifier calibration on real data.',
  },
  {
    id: 'routellm',
    shortName: 'RouteLLM',
    title: 'RouteLLM: Learning to Route LLMs with Preference Data',
    authors:
      'Isaac Ong, Amjad Almahairi, Vincent Wu, Wei-Lin Chiang, Tianhao Wu, Joseph E. Gonzalez, M. Waleed Kadous, Ion Stoica',
    year: 2024,
    venue: 'arXiv:2406.18665 (UC Berkeley / LMSYS)',
    url: 'https://arxiv.org/abs/2406.18665',
    topic: 'routing',
    keyFinding:
      'Binary routers trained on human preference data direct easy queries to cheaper models and hard queries to stronger models.',
    integratedIn: 'Research Lab → Router vs. Cascade (binary router cost & p* break-even)',
    caveat:
      'Out-of-distribution enterprise tasks require internal preference/eval data before trusting router thresholds.',
  },
  {
    id: 'hybrid-llm',
    shortName: 'Hybrid LLM',
    title: 'Hybrid LLM: Cost-Efficient and Quality-Aware Query Routing',
    authors:
      'Dujian Ding, Ankur Mallick, Chi Wang, Robert Sim, Subhabrata Mukherjee, Victor Rühle, Laks V. S. Lakshmanan, Ahmed Hassan Awadallah',
    year: 2024,
    venue: 'arXiv:2404.14618',
    url: 'https://arxiv.org/abs/2404.14618',
    topic: 'routing',
    keyFinding:
      'Uses probabilistic quality-gap prediction to route queries dynamically between small and large models.',
    integratedIn: 'Cost engine small-tier routing + Research Lab Router simulator',
    caveat:
      'TokenLedger uses explicit conservative easy-share defaults rather than claiming a trained router model.',
  },
  {
    id: 'automix',
    shortName: 'AutoMix',
    title: 'AutoMix: Automatically Mixing Language Models',
    authors:
      'Pranjal Aggarwal, Aman Madaan, Ankit Anand, Srividya Pranavi Potharaju, Swaroop Mishra, Pei Zhou, Aditya Gupta, Dheeraj Rajagopal, Karthik Kappaganthu, Yiming Yang, Shyam Upadhyay, Manaal Faruqui, Mausam',
    year: 2023,
    venue: 'arXiv:2310.12963',
    url: 'https://arxiv.org/abs/2310.12963',
    topic: 'routing',
    keyFinding:
      'Routes via self-verification and a POMDP-based meta-verifier to decide when to escalate from a small model to a large model.',
    integratedIn: 'Research Lab → Cascade verifier overhead (c_v) modeling',
    caveat: 'Self-verification consumes extra tokens/calls and must be included in c_v.',
  },
  {
    id: 'llmlingua',
    shortName: 'LLMLingua',
    title: 'LLMLingua: Compressing Prompts for Accelerated Inference of Large Language Models',
    authors: 'Huiqiang Jiang et al.',
    year: 2023,
    venue: 'arXiv:2310.05736',
    url: 'https://arxiv.org/abs/2310.05736',
    topic: 'compression',
    keyFinding:
      'Coarse-to-fine prompt compression removes redundant tokens prior to calling an expensive LLM.',
    integratedIn: 'Decision report theoretical optimization notes ($0 auto-assumed)',
    caveat: 'Aggressive compression can drop grounding details in legal, medical, or code tasks.',
  },
  {
    id: 'llmlingua-2',
    shortName: 'LLMLingua-2',
    title:
      'LLMLingua-2: Data Distillation for Efficient and Faithful Task-Agnostic Prompt Compression',
    authors: 'Zhuoshi Pan, Qianhui Wu, Huiqiang Jiang et al.',
    year: 2024,
    venue: 'arXiv:2403.12968',
    url: 'https://arxiv.org/abs/2403.12968',
    topic: 'compression',
    keyFinding:
      'Frames prompt compression as token classification distilled from a strong model for lower latency and higher faithfulness.',
    integratedIn: 'Decision report compression guidance & fine-tuning prompt-shortening factor',
    caveat: 'Compressor model latency and hosting overhead must be measured in-line.',
  },
  {
    id: 'prompt-cache',
    shortName: 'Prompt Cache',
    title: 'Prompt Cache: Modular Attention Reuse for Low-Latency Inference',
    authors: 'In Gim et al.',
    year: 2024,
    venue: 'MLSys 2024 · arXiv:2311.04934',
    url: 'https://arxiv.org/abs/2311.04934',
    topic: 'caching',
    keyFinding:
      'Precomputes and reuses attention (KV) states across prompts sharing overlapping system/context modules.',
    integratedIn: 'Prompt caching lever, break-even hit-rate analyzer & multi-turn simulator',
    caveat: 'Commercial APIs bill explicit cache writes and TTL refreshes; reuse is never free.',
  },
  {
    id: 'sglang-radix',
    shortName: 'SGLang RadixAttention',
    title: 'SGLang: Efficient Execution of Structured Language Model Programs',
    authors:
      'Lianmin Zheng, Liangsheng Yin, Zhiqiang Xie, Jeff Huang, Chuyue Sun, Cody Hao Yu, Shiyi Cao, Christos Kozyrakis, Ion Stoica, Joseph E. Gonzalez, Clark Barrett, Ying Sheng',
    year: 2023,
    venue: 'arXiv:2312.07104',
    url: 'https://arxiv.org/abs/2312.07104',
    topic: 'caching',
    keyFinding:
      'RadixAttention manages KV caches in a radix tree to automatically reuse prefixes across multi-turn chats and agent branches.',
    integratedIn: 'Research Lab → Multi-turn prefix-cached vs. uncached O(N²) simulation',
    caveat:
      'GPU KV pool eviction under bursty agent traffic can collapse cache hit rates without pool guardrails.',
  },
  {
    id: 'gptcache',
    shortName: 'GPTCache',
    title:
      'GPTCache: An Open-Source Semantic Cache for LLM Applications Enabling Faster Answers and Cost Savings',
    authors: 'Fu Bang',
    year: 2023,
    venue: 'NLP-OSS Workshop (ACL Anthology)',
    url: 'https://aclanthology.org/2023.nlposs-1.24/',
    topic: 'caching',
    keyFinding:
      'Semantic similarity caching serves repeated or paraphrased queries without invoking the upstream LLM.',
    integratedIn: 'Decision report theoretical optimization notes ($0 auto-assumed)',
    caveat:
      'Semantic caches carry false-positive risks on stateful, personalized, or tool-dependent agentic turns.',
  },
  {
    id: 'speculative-decoding',
    shortName: 'Speculative Decoding',
    title: 'Fast Inference from Transformers via Speculative Decoding',
    authors: 'Yaniv Leviathan et al.',
    year: 2023,
    venue: 'arXiv:2211.17192',
    url: 'https://arxiv.org/abs/2211.17192',
    topic: 'decoding',
    keyFinding:
      'Accelerates autoregressive generation using a smaller draft model verified in parallel by the target model with identical output distribution.',
    integratedIn: 'Self-hosted vLLM throughput context in Research Lab',
    caveat:
      'Improves latency/throughput on self-hosted stacks; does not change managed API token prices.',
  },
  {
    id: 'tale',
    shortName: 'TALE',
    title: 'Token-Budget-Aware LLM Reasoning',
    authors: 'Han et al.',
    year: 2024,
    venue: 'arXiv:2412.18547',
    url: 'https://arxiv.org/abs/2412.18547',
    topic: 'reasoning',
    keyFinding:
      'Estimates per-problem reasoning budgets dynamically to cut verbose Chain-of-Thought output tokens.',
    integratedIn: 'Research Lab → Reasoning multiplier & budget-cap scenario',
    caveat:
      'Over-constraining reasoning budgets degrades accuracy on hard multi-step math and coding.',
  },
  {
    id: 's1-budget-forcing',
    shortName: 's1 Budget Forcing',
    title: 's1: Simple test-time scaling',
    authors: 'Muennighoff et al.',
    year: 2025,
    venue: 'arXiv:2501.19393',
    url: 'https://arxiv.org/abs/2501.19393',
    topic: 'reasoning',
    keyFinding:
      'Demonstrates explicit test-time budget forcing to truncate or extend thinking traces directly.',
    integratedIn: 'Research Lab → Reasoning / thinking-token cost multiplier',
    caveat: 'Available primarily on configurable reasoning endpoints or self-hosted models.',
  },
  {
    id: 'finops-for-ai',
    shortName: 'FinOps for AI',
    title: 'FinOps Framework — FinOps for AI',
    authors: 'FinOps Foundation (Linux Foundation)',
    year: 2025,
    venue: 'Industry Framework',
    url: 'https://www.finops.org/',
    topic: 'finops',
    keyFinding:
      'Standardizes AI cost visibility, allocation/attribution, unit economics (cost per task/user), optimization, and hard budget governance.',
    integratedIn: 'Unit economics attribution, CSV/JSON exports, and daily spend caps',
    caveat:
      'Organizational governance framework; requires instrumentation inside production services.',
  },
]
