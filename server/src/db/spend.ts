import { llmSpendInputSchema } from '@credex/shared'

export const DEFAULT_DAILY_LLM_SPEND_CAP_USD = 5

export const RECORD_DAILY_SPEND_SQL = `
  INSERT INTO llm_spend (day, spend_usd)
  VALUES ($2::date, $1::numeric)
  ON CONFLICT (day) DO UPDATE
  SET spend_usd = llm_spend.spend_usd + $1::numeric
  WHERE llm_spend.spend_usd + $1::numeric <= $3::numeric
  RETURNING day::text AS day, spend_usd::text AS spend_usd
`.trim()

export const READ_DAILY_SPEND_SQL = `
  SELECT spend_usd::text AS spend_usd
  FROM llm_spend
  WHERE day = $1::date
`.trim()

export interface SpendQueryResultRow {
  day?: string
  spend_usd: string
}

export interface SpendQueryExecutor {
  query: (
    text: string,
    values?: unknown[],
  ) => Promise<{ rows: SpendQueryResultRow[] }>
}

export interface SpendCapAttemptResult {
  allowed: boolean
  day: string
  spendUsd: number
  capUsd: number
}

export async function recordDailyLlmSpend(
  executor: SpendQueryExecutor,
  input: {
    day: string
    amountUsd: number
    dailyCapUsd?: number
  },
): Promise<SpendCapAttemptResult> {
  const parsed = llmSpendInputSchema.parse({
    day: input.day,
    amountUsd: input.amountUsd,
    dailyCapUsd: input.dailyCapUsd ?? DEFAULT_DAILY_LLM_SPEND_CAP_USD,
  })

  if (parsed.amountUsd > parsed.dailyCapUsd) {
    const existing = await executor.query(READ_DAILY_SPEND_SQL, [parsed.day])
    const currentSpend = existing.rows[0] ? Number(existing.rows[0].spend_usd) : 0
    return {
      allowed: false,
      day: parsed.day,
      spendUsd: currentSpend,
      capUsd: parsed.dailyCapUsd,
    }
  }

  const upsertResult = await executor.query(RECORD_DAILY_SPEND_SQL, [
    parsed.amountUsd,
    parsed.day,
    parsed.dailyCapUsd,
  ])

  const updatedRow = upsertResult.rows[0]
  if (updatedRow) {
    return {
      allowed: true,
      day: updatedRow.day ?? parsed.day,
      spendUsd: Number(updatedRow.spend_usd),
      capUsd: parsed.dailyCapUsd,
    }
  }

  const existing = await executor.query(READ_DAILY_SPEND_SQL, [parsed.day])
  const currentSpend = existing.rows[0] ? Number(existing.rows[0].spend_usd) : 0

  return {
    allowed: false,
    day: parsed.day,
    spendUsd: currentSpend,
    capUsd: parsed.dailyCapUsd,
  }
}
