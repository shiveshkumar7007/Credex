import { workloadLinesSchema } from '@credex/shared'
import type { WorkloadLine } from '@credex/shared'

export const STORAGE_KEY = 'llm-cost-optimizer.workload.v1'

export interface PersistedWorkloadState {
  lines: WorkloadLine[]
  onlyCurrentProvider: boolean
}

export function loadPersistedWorkloadState(): PersistedWorkloadState | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null
    }
    const rawText = window.localStorage.getItem(STORAGE_KEY)
    if (!rawText) {
      return null
    }
    const parsedJson: unknown = JSON.parse(rawText)
    if (typeof parsedJson !== 'object' || parsedJson === null) {
      window.localStorage.removeItem(STORAGE_KEY)
      return null
    }
    const candidate = parsedJson as { lines?: unknown; onlyCurrentProvider?: unknown }
    if (typeof candidate.onlyCurrentProvider !== 'boolean') {
      window.localStorage.removeItem(STORAGE_KEY)
      return null
    }
    const validatedLines = workloadLinesSchema.safeParse(candidate.lines)
    if (!validatedLines.success) {
      window.localStorage.removeItem(STORAGE_KEY)
      return null
    }
    return {
      lines: validatedLines.data,
      onlyCurrentProvider: candidate.onlyCurrentProvider,
    }
  } catch {
    try {
      window.localStorage.removeItem(STORAGE_KEY)
    } catch {
      // Ignore storage access errors in private browsing or locked sandboxes.
    }
    return null
  }
}

export function savePersistedWorkloadState(state: PersistedWorkloadState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return
    }
    const validatedLines = workloadLinesSchema.safeParse(state.lines)
    if (!validatedLines.success) {
      return
    }
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        lines: validatedLines.data,
        onlyCurrentProvider: Boolean(state.onlyCurrentProvider),
      }),
    )
  } catch {
    // Ignore quota or storage security exceptions.
  }
}

export function clearPersistedWorkloadState(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return
    }
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignore storage access errors.
  }
}
