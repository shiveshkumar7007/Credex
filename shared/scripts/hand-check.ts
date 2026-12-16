import { fileURLToPath } from 'node:url'

// Plain-arithmetic verification script. Intentionally does NOT import the engine.
export function computePlainArithmeticHandChecks() {
  // 1. Support bot: gpt-6.2-sol ($2/$10) -> llama-4-scout ($0.11/$0.34, batch 50%),
  //    then 20% routed to llama-3.1-8b-instant ($0.05/$0.08, batch 50%), then 20% committed.
  const botRequests = 40_000
  const botIn = 1_200
  const botOut = 350
  const botCurrent = botRequests * botIn * (2 / 1_000_000) + botRequests * botOut * (10 / 1_000_000)
  const scoutList =
    botRequests * botIn * (0.11 / 1_000_000) + botRequests * botOut * (0.34 / 1_000_000)
  const botDowngrade = botCurrent - scoutList
  // 25% batchable at 50% off across both input and output:
  const botBatch = scoutList * 0.25 * 0.5
  const scoutAfterBatch = scoutList - botBatch
  const smallForBot =
    botRequests * botIn * (0.05 / 1_000_000) + botRequests * botOut * (0.08 / 1_000_000)
  const smallForBotAfterBatch = smallForBot - smallForBot * 0.25 * 0.5
  // 20% easy share routed to small:
  const botRouting = 0.2 * (scoutAfterBatch - smallForBotAfterBatch)
  const botAfterRouting = scoutAfterBatch - botRouting
  const botCommitted = botAfterRouting * 0.2
  const botFinal = botAfterRouting - botCommitted

  // 2. Nightly 200k-ticket tagging job: gpt-6.2-sol ($2/$10) -> llama-3.1-8b-instant ($0.05/$0.08),
  //    100% batchable (50% off input + output), no routing (already small), 20% committed.
  const jobRequests = 200_000
  const jobIn = 500
  const jobOut = 100
  const jobCurrent = jobRequests * jobIn * (2 / 1_000_000) + jobRequests * jobOut * (10 / 1_000_000)
  const jobSmallList =
    jobRequests * jobIn * (0.05 / 1_000_000) + jobRequests * jobOut * (0.08 / 1_000_000)
  const jobDowngrade = jobCurrent - jobSmallList
  const jobBatch = jobSmallList * 1 * 0.5
  const jobAfterBatch = jobSmallList - jobBatch
  const jobCommitted = jobAfterBatch * 0.2
  const jobFinal = jobAfterBatch - jobCommitted

  // 3. Frontier caching case (code-generation): gpt-6.3-astra ($8/$40) -> deepseek-v4-pro blended (peakShare = 35/168,
  //    off-peak $0.66/$1.98/$0.022 -> blended $0.7975/$2.3925/$0.0265833333..., no write surcharge, no batch, no routing).
  //    40k req, 1,200 in, 350 out, 60% repeatedPrefixShare, 80% cacheHitRate.
  const deepSeekMultiplier = 1 + 35 / 168
  const frontierCurrent =
    botRequests * botIn * (8 / 1_000_000) + botRequests * botOut * (40 / 1_000_000)
  const deepSeekIn = 0.66 * deepSeekMultiplier
  const deepSeekOut = 1.98 * deepSeekMultiplier
  const deepSeekRead = 0.022 * deepSeekMultiplier
  const deepSeekList =
    botRequests * botIn * (deepSeekIn / 1_000_000) +
    botRequests * botOut * (deepSeekOut / 1_000_000)
  const frontierDowngrade = frontierCurrent - deepSeekList
  const repeatedTokens = botRequests * botIn * 0.6
  const hitTokens = repeatedTokens * 0.8
  const missTokens = repeatedTokens * 0.2
  const normalRepeated = repeatedTokens * (deepSeekIn / 1_000_000)
  const afterCacheRepeated =
    hitTokens * (deepSeekRead / 1_000_000) + missTokens * (deepSeekIn / 1_000_000)
  const frontierCaching = normalRepeated - afterCacheRepeated
  const frontierAfterCaching = deepSeekList - frontierCaching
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
