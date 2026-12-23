import {
  createLeadResponseSchema,
  createReportResponseSchema,
  intakeErrorResponseSchema,
  intakeSuccessResponseSchema,
  publicReportResponseSchema,
  type CreateLeadResponse,
  type CreateReportResponse,
  type IntakeSuccessResponse,
  type LeadInput,
  type Provider,
  type PublicReportResponse,
  type WorkloadLine,
} from '@credex/shared'

export type ApiResult<T> =
  { ok: true; data: T } | { ok: false; status: number; error: string; reason?: string }

async function parseErrorBody(response: Response): Promise<{ error: string; reason?: string }> {
  try {
    const raw = (await response.json()) as {
      error?: unknown
      message?: unknown
      reason?: unknown
    }
    const text =
      typeof raw.message === 'string' && raw.message.trim().length > 0
        ? raw.message
        : typeof raw.error === 'string' && raw.error.trim().length > 0
          ? raw.error
          : `Request failed with status ${response.status}.`
    return {
      error: text,
      ...(typeof raw.reason === 'string' ? { reason: raw.reason } : {}),
    }
  } catch {
    return { error: `Request failed with status ${response.status}.` }
  }
}

export async function fetchPublicConfig(): Promise<{
  aiEnabled: boolean
  bookingUrl: string | null
}> {
  try {
    const response = await fetch('/api/config')
    if (!response.ok) return { aiEnabled: false, bookingUrl: null }
    const data = (await response.json()) as { aiEnabled?: unknown; bookingUrl?: unknown }
    return {
      aiEnabled: data.aiEnabled === true,
      bookingUrl:
        typeof data.bookingUrl === 'string' && data.bookingUrl.trim() ? data.bookingUrl : null,
    }
  } catch {
    return { aiEnabled: false, bookingUrl: null }
  }
}

export async function requestWorkloadIntake(
  text: string,
): Promise<ApiResult<IntakeSuccessResponse>> {
  try {
    const response = await fetch('/api/intake', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    })
    const body = (await response.json().catch(() => null)) as unknown
    if (!response.ok) {
      const parsedErr = intakeErrorResponseSchema.safeParse(body)
      if (parsedErr.success) {
        return {
          ok: false,
          status: response.status,
          error: parsedErr.data.message,
          reason: parsedErr.data.reason,
        }
      }
      return {
        ok: false,
        status: response.status,
        error: 'Plain-English AI intake failed. Please use the manual form below.',
      }
    }
    const parsed = intakeSuccessResponseSchema.safeParse(body)
    if (!parsed.success) {
      return { ok: false, status: 502, error: 'Received an unexpected intake response.' }
    }
    return { ok: true, data: parsed.data }
  } catch {
    return {
      ok: false,
      status: 0,
      error: 'Could not reach the server. Please enter your workloads manually below.',
    }
  }
}

export async function saveShareableReport(input: {
  workload: WorkloadLine[]
  restrictToProviders: Provider[]
}): Promise<ApiResult<CreateReportResponse>> {
  try {
    const response = await fetch('/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    })
    if (!response.ok) {
      const err = await parseErrorBody(response)
      return { ok: false, status: response.status, ...err }
    }
    const parsed = createReportResponseSchema.safeParse(await response.json())
    if (!parsed.success) {
      return { ok: false, status: 502, error: 'Received an unexpected report response.' }
    }
    return { ok: true, data: parsed.data }
  } catch {
    return {
      ok: false,
      status: 0,
      error: 'Unable to save report right now. Check your server connection.',
    }
  }
}

export async function fetchPublicReport(
  reportId: string,
): Promise<ApiResult<PublicReportResponse>> {
  try {
    const response = await fetch(`/api/reports/${encodeURIComponent(reportId)}`)
    if (!response.ok) {
      const err = await parseErrorBody(response)
      return { ok: false, status: response.status, ...err }
    }
    const parsed = publicReportResponseSchema.safeParse(await response.json())
    if (!parsed.success) {
      return { ok: false, status: 502, error: 'Received an unexpected shared report response.' }
    }
    return { ok: true, data: parsed.data }
  } catch {
    return {
      ok: false,
      status: 0,
      error: 'Unable to load shared report right now.',
    }
  }
}

export async function submitReportLead(input: LeadInput): Promise<ApiResult<CreateLeadResponse>> {
  try {
    const response = await fetch('/api/leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    })
    if (!response.ok) {
      const err = await parseErrorBody(response)
      return { ok: false, status: response.status, ...err }
    }
    const parsed = createLeadResponseSchema.safeParse(await response.json())
    if (!parsed.success) {
      return { ok: false, status: 502, error: 'Received an unexpected confirmation response.' }
    }
    return { ok: true, data: parsed.data }
  } catch {
    return {
      ok: false,
      status: 0,
      error: 'Unable to submit request right now.',
    }
  }
}
