import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_ENGINE_CONFIG, calculateEngine } from '@credex/shared'
import WorkloadForm from './components/WorkloadForm'
import { STORAGE_KEY, loadPersistedWorkloadState } from './lib/storage'

describe('WorkloadForm and persistence', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('imports @credex/shared directly from source alias and populates provider/model dropdowns with deprecated badges', () => {
    const onSubmit = vi.fn()
    render(<WorkloadForm onCalculate={onSubmit} />)

    const providerSelect = screen.getByLabelText(/^Provider$/i)
    fireEvent.change(providerSelect, { target: { value: 'groq' } })

    const modelSelect = screen.getByLabelText(/^Model$/i)
    const options = within(modelSelect).getAllByRole('option')
    expect(options.some((opt) => /Llama 3\.1 8B.*Deprecated/i.test(opt.textContent ?? ''))).toBe(
      true,
    )

    fireEvent.change(modelSelect, { target: { value: 'llama-3.1-8b-instant' } })
    expect(screen.getByText(/Deprecated model/i)).toBeInTheDocument()
  })

  it('validates inline per-field Zod errors linked to labels and ignores corrupt localStorage', () => {
    window.localStorage.setItem(STORAGE_KEY, '{corrupt json')
    expect(loadPersistedWorkloadState()).toBeNull()

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ lines: [{ provider: 'invalid' }] }))
    expect(loadPersistedWorkloadState()).toBeNull()

    const onCalculate = vi.fn()
    render(<WorkloadForm onCalculate={onCalculate} />)

    const reqInput = screen.getByLabelText(/Requests per month/i)
    fireEvent.change(reqInput, { target: { value: '-5' } })

    const batchInput = screen.getByLabelText(/Batchable share/i)
    fireEvent.change(batchInput, { target: { value: '150' } })

    fireEvent.click(screen.getByRole('button', { name: /Calculate savings/i }))

    expect(onCalculate).not.toHaveBeenCalled()
    expect(reqInput).toHaveAttribute('aria-invalid', 'true')
    expect(reqInput).toHaveAccessibleDescription(/at least 0|>= 0|greater than or equal to 0/i)
    expect(batchInput).toHaveAttribute('aria-invalid', 'true')
    expect(batchInput).toHaveAccessibleDescription(/between 0% and 100%|<= 1/i)
  })

  it('supports Load example, add, duplicate, remove, provider-restriction toggle, and persistence save/load/reset', () => {
    const onCalculate = vi.fn()
    const { unmount } = render(<WorkloadForm onCalculate={onCalculate} />)

    fireEvent.click(screen.getByRole('button', { name: /Load example/i }))
    expect(screen.getAllByRole('group', { name: /Workload line/i })).toHaveLength(2)

    fireEvent.click(screen.getByRole('button', { name: /Add workload line/i }))
    expect(screen.getAllByRole('group', { name: /Workload line/i })).toHaveLength(3)

    const duplicateButtons = screen.getAllByRole('button', { name: /Duplicate line/i })
    fireEvent.click(duplicateButtons[0]!)
    expect(screen.getAllByRole('group', { name: /Workload line/i })).toHaveLength(4)

    const removeButtons = screen.getAllByRole('button', { name: /Remove line/i })
    fireEvent.click(removeButtons[3]!)
    expect(screen.getAllByRole('group', { name: /Workload line/i })).toHaveLength(3)

    const toggle = screen.getByLabelText(/Only consider my current provider/i)
    fireEvent.click(toggle)

    // Verify persistence restores lines and toggle on remount
    unmount()
    const onCalculateRemount = vi.fn()
    render(<WorkloadForm onCalculate={onCalculateRemount} />)
    expect(screen.getAllByRole('group', { name: /Workload line/i })).toHaveLength(3)
    expect(screen.getByLabelText(/Only consider my current provider/i)).toBeChecked()

    fireEvent.click(screen.getByRole('button', { name: /Reset/i }))
    expect(screen.getAllByRole('group', { name: /Workload line/i })).toHaveLength(1)
    expect(screen.getByLabelText(/Only consider my current provider/i)).not.toBeChecked()

    // Confirm engine computes cleanly with @credex/shared source alias
    const sample = calculateEngine(
      [
        {
          provider: 'openai',
          modelId: 'gpt-6.2-sol',
          requestsPerMonth: 40_000,
          averageInputTokens: 1_200,
          averageOutputTokens: 350,
          taskType: 'chat',
          qualityRequirement: 'good-enough',
          repeatedPrefixShare: 0.6,
          batchableShare: 0.25,
          inferred: {
            provider: false,
            modelId: false,
            requestsPerMonth: false,
            averageInputTokens: false,
            averageOutputTokens: false,
            taskType: false,
            qualityRequirement: false,
            repeatedPrefixShare: false,
            batchableShare: false,
          },
        },
      ],
      DEFAULT_ENGINE_CONFIG,
    )
    expect(sample.totals.currentMonthly).toBe(236)
  })
})
