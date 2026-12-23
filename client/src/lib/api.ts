import {
  createLeadResponseSchema,
  createReportResponseSchema,
  intakeResponseSchema,
  publicReportResponseSchema,
  type CreateLeadResponse,
  type CreateReportResponse,
  type IntakeResponse,
  type LeadInput,
  type Provider,
  type PublicReportResponse,
  type WorkloadLine,
} from '@credex/shared'

export type ApiResult<T> =
  { ok: true; data: T } | { ok: false; status: number; error: string; reason?: string }

async function parseErrorBody(response: Response): Promise<{ error: string; reason?: string }> {
  try {
    const body = (await response.json()) as { error?: unknown; reason?: unknown }
    return {
      error:
        typeof body.error === 'string' && body.error.trim().length > 0
          ? body.error
          : `Request failed with status ${response.status}.`,
      ...(typeof body.reason === 'string' ? { reason: body.reason } : {}),
    }
  } catch {
    return { error: `Request failed with status ${response.status}.` }
  }
}

export async function requestWorkloadIntake(
  description: string,
): Promise<ApiResult<IntakeResponse>> {
  try {
    const response = await fetch('/api/intake', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ description }),
    })
    if (!response.ok) {
      const err = await parseErrorBody(response)
      return { ok: false, status: response.status, ...err }
    }
    const parsed = intakeResponseSchema.safeParse(await response.json())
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
