import { fileURLToPath } from 'node:url'

// Plain-arithmetic verification script. Intentionally does NOT import the engine.
export function computePlainArithmeticHandChecks() {
  // 1. Support bot: gpt-6.2-sol ($2/$10) -> active mid mistral-small-4-0-26-03 ($0.15/$0.60, batch 50%),
  //    then 20% routed to active small ministral-3b-2512 ($0.10/$0.10, batch 50%), then 20% committed.
  const botRequests = 40_000
  const botIn = 1_200
  const botOut = 350
  const botCurrent = botRequests * botIn * (2 / 1_000_000) + botRequests * botOut * (10 / 1_000_000)
  const midList =
    botRequests * botIn * (0.15 / 1_000_000) + botRequests * botOut * (0.6 / 1_000_000)
  const botDowngrade = botCurrent - midList
  // 25% batchable at 50% off across both input and output:
  const botBatch = midList * 0.25 * 0.5
  const midAfterBatch = midList - botBatch
  const smallForBot =
    botRequests * botIn * (0.1 / 1_000_000) + botRequests * botOut * (0.1 / 1_000_000)
  const smallForBotAfterBatch = smallForBot - smallForBot * 0.25 * 0.5
  // 20% easy share routed to small:
  const botRouting = 0.2 * (midAfterBatch - smallForBotAfterBatch)
  const botAfterRouting = midAfterBatch - botRouting
  const botCommitted = botAfterRouting * 0.2
  const botFinal = botAfterRouting - botCommitted

  // 2. Nightly 200k-ticket tagging job: gpt-6.2-sol ($2/$10) -> active small ministral-3b-2512 ($0.10/$0.10),
  //    100% batchable (50% off input + output), no routing (already cheapest small), 20% committed.
  const jobRequests = 200_000
  const jobIn = 500
  const jobOut = 100
  const jobCurrent = jobRequests * jobIn * (2 / 1_000_000) + jobRequests * jobOut * (10 / 1_000_000)
  const jobSmallList =
    jobRequests * jobIn * (0.1 / 1_000_000) + jobRequests * jobOut * (0.1 / 1_000_000)
  const jobDowngrade = jobCurrent - jobSmallList
  const jobBatch = jobSmallList * 1 * 0.5
  const jobAfterBatch = jobSmallList - jobBatch
  const jobCommitted = jobAfterBatch * 0.2
  const jobFinal = jobAfterBatch - jobCommitted

  // 3. Frontier caching case (code-generation, active catalog): gpt-6.3-astra ($8/$40) -> gemini-4-carbon ($4/$20, cache read $0.20, no write surcharge, no batch, no routing).
  //    40k req, 1,200 in, 350 out, 60% repeatedPrefixShare, 80% cacheHitRate.
  const frontierCurrent =
    botRequests * botIn * (8 / 1_000_000) + botRequests * botOut * (40 / 1_000_000)
  const carbonIn = 4
  const carbonOut = 20
  const carbonRead = 0.2
  const carbonList =
    botRequests * botIn * (carbonIn / 1_000_000) + botRequests * botOut * (carbonOut / 1_000_000)
  const frontierDowngrade = frontierCurrent - carbonList
  const repeatedTokens = botRequests * botIn * 0.6
  const hitTokens = repeatedTokens * 0.8
  const missTokens = repeatedTokens * 0.2
  const normalRepeated = repeatedTokens * (carbonIn / 1_000_000)
  const afterCacheRepeated =
    hitTokens * (carbonRead / 1_000_000) + missTokens * (carbonIn / 1_000_000)
  const frontierCaching = normalRepeated - afterCacheRepeated
  const frontierAfterCaching = carbonList - frontierCaching
  const frontierCommitted = frontierAfterCaching * 0.2
  const frontierFinal = frontierAfterCaching - frontierCommitted

  // 4. Write-instead-of-input caching + non-stacking batch check on gpt-6.2-sol (must stay on Sol via mid+only? No, direct caching+batch check on Sol):
  //    1,000 req, 1,000 in, 500 out, 60% repeatedPrefixShare, 100% batchable.
  const solBase = 1_000 * 1_000 * (2 / 1_000_000) + 1_000 * 500 * (10 / 1_000_000)
  const solRepeated = 1_000 * 1_000 * 0.6
  const solCacheSave =
    solRepeated * (2 / 1_000_000) -
    (solRepeated * 0.8 * (0.1 / 1_000_000) + solRepeated * 0.2 * (2.5 / 1_000_000))
  const solAfterCache = solBase - solCacheSave
  // Non-stacking batch: saves 50% on 0.4M non-repeated input + 0.5M output; repeated input ($0.58/M effective) beats batch ($1/M).
  const solBatchSave =
    1_000 * 1_000 * 0.4 * ((2 - 1) / 1_000_000) + 1_000 * 500 * ((10 - 5) / 1_000_000)
  const solAfterBatch = solAfterCache - solBatchSave

  return {
    supportBot: {
      current: botCurrent,
      downgrade: botDowngrade,
      batch: botBatch,
      routing: botRouting,
      committed: botCommitted,
      final: botFinal,
    },
    nightlyTagging: {
      current: jobCurrent,
      downgrade: jobDowngrade,
      batch: jobBatch,
      committed: jobCommitted,
      final: jobFinal,
    },
    frontierCaching: {
      current: frontierCurrent,
      downgrade: frontierDowngrade,
      caching: frontierCaching,
      committed: frontierCommitted,
      final: frontierFinal,
    },
    solCacheAndBatch: {
      base: solBase,
      caching: solCacheSave,
      batch: solBatchSave,
      afterBatch: solAfterBatch,
    },
  }
}

const isMainModule =
  process.argv[1] !== undefined && fileURLToPath(import.meta.url) === process.argv[1]

if (isMainModule) {
  console.log(JSON.stringify(computePlainArithmeticHandChecks(), null, 2))
}
