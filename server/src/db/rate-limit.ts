export interface SqlQueryResult<Row = Record<string, unknown>> {
  rows: Row[]
}

export interface SqlQueryExecutor {
  query: (text: string, values?: unknown[]) => Promise<SqlQueryResult>
}

export interface RateLimitResult {
  allowed: boolean
  count: number
  limit: number
  retryAfterSeconds: number
}

export const CONSUME_RATE_LIMIT_SQL = `
  INSERT INTO rate_limits (key, window_start, count)
  VALUES ($1, $2::timestamptz, 1)
  ON CONFLICT (key) DO UPDATE
  SET
    window_start = CASE
      WHEN rate_limits.window_start + ($3::int * interval '1 second') <= $2::timestamptz
        THEN $2::timestamptz
      ELSE rate_limits.window_start
    END,
    count = CASE
      WHEN rate_limits.window_start + ($3::int * interval '1 second') <= $2::timestamptz
        THEN 1
      ELSE rate_limits.count + 1
    END
  WHERE
    rate_limits.window_start + ($3::int * interval '1 second') <= $2::timestamptz
    OR rate_limits.count < $4::int
  RETURNING count, window_start::text AS window_start
`.trim()

export const READ_RATE_LIMIT_SQL = `
  SELECT count, window_start::text AS window_start
  FROM rate_limits
  WHERE key = $1
`.trim()

export async function consumeRateLimit(
  executor: SqlQueryExecutor,
  options: {
    key: string
    limit: number
    windowSeconds: number
    now?: Date
  },
): Promise<RateLimitResult> {
  const now = options.now ?? new Date()
  const key = options.key.trim().slice(0, 256)
  if (!key) {
    throw new Error('Rate limit key must not be empty')
  }
  if (!Number.isInteger(options.limit) || options.limit < 1) {
    throw new Error('Rate limit must be a positive integer')
  }
  if (!Number.isInteger(options.windowSeconds) || options.windowSeconds < 1) {
    throw new Error('Rate limit window must be a positive integer')
  }

  const upsert = await executor.query(CONSUME_RATE_LIMIT_SQL, [
    key,
    now.toISOString(),
    options.windowSeconds,
    options.limit,
  ])

  const row = upsert.rows[0] as { count?: number | string; window_start?: string } | undefined
  if (row) {
    return {
      allowed: true,
      count: Number(row.count ?? 1),
      limit: options.limit,
      retryAfterSeconds: 0,
    }
  }

  const existing = await executor.query(READ_RATE_LIMIT_SQL, [key])
  const existingRow = existing.rows[0] as
    { count?: number | string; window_start?: string } | undefined
  const windowStartMs = existingRow?.window_start
    ? Date.parse(existingRow.window_start)
    : now.getTime()
  const resetAtMs = windowStartMs + options.windowSeconds * 1000
  const retryAfterSeconds = Math.max(1, Math.ceil((resetAtMs - now.getTime()) / 1000))

  return {
    allowed: false,
    count: Number(existingRow?.count ?? options.limit),
    limit: options.limit,
    retryAfterSeconds,
  }
}
