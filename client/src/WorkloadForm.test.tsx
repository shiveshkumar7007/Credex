import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import WorkloadForm from './components/WorkloadForm'
import { STORAGE_KEY, loadPersistedWorkloadState } from './lib/storage'

describe('WorkloadForm and persistence', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('populates provider and model dropdowns with deprecated badges', () => {
    const onCalculate = vi.fn()
    render(<WorkloadForm onCalculate={onCalculate} />)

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

  it('shows inline per-field Zod validation errors linked to labels', () => {
    const onCalculate = vi.fn()
    render(<WorkloadForm onCalculate={onCalculate} />)

    const reqInput = screen.getByLabelText(/Requests per month/i)
    fireEvent.change(reqInput, { target: { value: '-5' } })

    const batchInput = screen.getByLabelText(/Batchable share/i)
    fireEvent.change(batchInput, { target: { value: '150' } })

    fireEvent.click(screen.getByRole('button', { name: /Calculate savings/i }))

    expect(onCalculate).not.toHaveBeenCalled()
    expect(reqInput).toHaveAttribute('aria-invalid', 'true')
    expect(reqInput).toHaveAccessibleDescription(/must be at least 0/i)
    expect(batchInput).toHaveAttribute('aria-invalid', 'true')
    expect(batchInput).toHaveAccessibleDescription(/between 0% and 100%/i)
  })

  it('adds, duplicates, and removes workload lines cleanly up to 20 lines and down to 1', () => {
    const onCalculate = vi.fn()
    render(<WorkloadForm onCalculate={onCalculate} />)

    const initialRemove = screen.getByRole('button', { name: /Remove line 1/i })
    expect(initialRemove).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: /Add workload line/i }))
    expect(screen.getAllByRole('group', { name: /Workload line/i })).toHaveLength(2)

    fireEvent.click(screen.getByRole('button', { name: /Duplicate line 1/i }))
    expect(screen.getAllByRole('group', { name: /Workload line/i })).toHaveLength(3)

    fireEvent.click(screen.getByRole('button', { name: /Remove line 3/i }))
    expect(screen.getAllByRole('group', { name: /Workload line/i })).toHaveLength(2)

    for (let i = 0; i < 18; i += 1) {
      fireEvent.click(screen.getByRole('button', { name: /Add workload line/i }))
    }
    expect(screen.getAllByRole('group', { name: /Workload line/i })).toHaveLength(20)
    expect(screen.getByRole('button', { name: /Add workload line/i })).toBeDisabled()
  })

  it('persists form lines and provider-restriction toggle in localStorage and resets cleanly', () => {
    const onCalculate = vi.fn()
    const onReset = vi.fn()
    const { unmount } = render(<WorkloadForm onCalculate={onCalculate} onReset={onReset} />)

    fireEvent.click(screen.getByRole('button', { name: /Load example/i }))
    expect(onCalculate).toHaveBeenLastCalledWith(
      expect.objectContaining({
        onlyCurrentProvider: false,
        lines: expect.arrayContaining([
          expect.objectContaining({ modelId: 'gpt-6.2-sol', requestsPerMonth: 40_000 }),
          expect.objectContaining({ modelId: 'gpt-6.2-sol', requestsPerMonth: 200_000 }),
        ]),
      }),
    )

    const toggle = screen.getByLabelText(/Only consider my current provider/i)
    fireEvent.click(toggle)
    fireEvent.click(screen.getByRole('button', { name: /Calculate savings/i }))
    expect(onCalculate).toHaveBeenLastCalledWith(
      expect.objectContaining({ onlyCurrentProvider: true }),
    )

    unmount()
    render(<WorkloadForm onCalculate={vi.fn()} onReset={onReset} />)
    expect(screen.getAllByRole('group', { name: /Workload line/i })).toHaveLength(2)
    expect(screen.getByLabelText(/Only consider my current provider/i)).toBeChecked()

    fireEvent.click(screen.getByRole('button', { name: /Reset/i }))
    expect(onReset).toHaveBeenCalledTimes(1)
    expect(screen.getAllByRole('group', { name: /Workload line/i })).toHaveLength(1)
    expect(screen.getByLabelText(/Only consider my current provider/i)).not.toBeChecked()
  })

  it('discards corrupt JSON and schema-invalid payloads in localStorage safely', () => {
    window.localStorage.setItem(STORAGE_KEY, '{not valid json')
    expect(loadPersistedWorkloadState()).toBeNull()
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull()

    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        lines: [{ provider: 'unknown', modelId: 'bad' }],
        onlyCurrentProvider: false,
      }),
    )
    expect(loadPersistedWorkloadState()).toBeNull()

    render(<WorkloadForm onCalculate={vi.fn()} />)
    expect(screen.getAllByRole('group', { name: /Workload line/i })).toHaveLength(1)
  })
})
