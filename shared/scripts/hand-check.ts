const support = {
  requests: 40_000,
  inputTokens: 1_200,
  outputTokens: 350,
  solInputPerMillion: 2,
  solOutputPerMillion: 10,
  smallInputPerMillion: 0.15,
  smallOutputPerMillion: 0.6,
  committedFraction: 0.2,
}

const solInputCost =
  support.requests * support.inputTokens * (support.solInputPerMillion / 1_000_000)
const solOutputCost =
  support.requests * support.outputTokens * (support.solOutputPerMillion / 1_000_000)
const solCurrent = solInputCost + solOutputCost

const smallInputCost =
  support.requests * support.inputTokens * (support.smallInputPerMillion / 1_000_000)
const smallOutputCost =
  support.requests * support.outputTokens * (support.smallOutputPerMillion / 1_000_000)
const afterDowngrade = smallInputCost + smallOutputCost
const downgradeSaving = solCurrent - afterDowngrade
const committedSaving = afterDowngrade * support.committedFraction
const finalCost = afterDowngrade - committedSaving

console.log(
  JSON.stringify(
    {
      supportBot: {
        solInputCost,
        solOutputCost,
        solCurrent,
        smallInputCost,
        smallOutputCost,
        afterDowngrade,
        downgradeSaving,
        committedSaving,
        finalCost,
      },
    },
    null,
    2,
  ),
)
