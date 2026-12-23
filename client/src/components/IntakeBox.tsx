import { useState, type FormEvent } from 'react'
import {
  modelPricing,
  type IntakeMappedLine,
  type Provider,
  type WorkloadLine,
} from '@credex/shared'
import {
  PROVIDER_OPTIONS,
  getDefaultModelForProvider,
  getModelsForProvider,
} from '../data/workloadOptions'
import { requestWorkloadIntake } from '../lib/api'

interface IntakeBoxProps {
  onExtracted: (lines: WorkloadLine[], assumptions: string[]) => void
}

export default function IntakeBox({ onExtracted }: IntakeBoxProps) {
  const [description, setDescription] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [pendingReview, setPendingReview] = useState<{
    lines: IntakeMappedLine[]
    assumptions: string[]
    confidence: 'low' | 'medium' | 'high'
    modelUsed: string
  } | null>(null)
  const [feedback, setFeedback] = useState<{
    tone: 'error' | 'info'
    message: string
  } | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    const trimmed = description.trim()
    if (trimmed.length < 10) {
      setFeedback({
        tone: 'error',
        message: 'Enter at least 10 characters describing your workload.',
      })
      return
    }

    setIsLoading(true)
    setFeedback(null)
    setPendingReview(null)

    const result = await requestWorkloadIntake(trimmed)
    setIsLoading(false)

    if (!result.ok) {
      setFeedback({
        tone: result.reason === 'ai-disabled' ? 'info' : 'error',
        message: result.error,
      })
      return
    }

    setPendingReview({
      lines: result.data.lines,
      assumptions: result.data.assumptions,
      confidence: result.data.confidence,
      modelUsed: result.data.modelUsed,
    })
    setFeedback({
      tone: 'info',
      message:
        'Review extracted values below. Nothing is calculated until you confirm and load them into the form.',
    })
  }

  function updateReviewLine(index: number, patch: Partial<IntakeMappedLine>): void {
    setPendingReview((prev) => {
      if (!prev) return null
      return {
        ...prev,
        lines: prev.lines.map((line, i) => (i === index ? { ...line, ...patch } : line)),
      }
    })
  }

  function handleConfirmReview(): void {
    if (!pendingReview) return
    const unresolved = pendingReview.lines.findIndex(
      (line) => line.provider === null || line.modelId === null,
    )
    if (unresolved !== -1) {
      setFeedback({
        tone: 'error',
        message: `Select a provider and catalog model for extracted row ${unresolved + 1} before confirming.`,
      })
      return
    }

    const confirmed: WorkloadLine[] = pendingReview.lines.map((line) => ({
      provider: line.provider as Provider,
      modelId: line.modelId as string,
      requestsPerMonth: line.requestsPerMonth,
      averageInputTokens: line.averageInputTokens,
      averageOutputTokens: line.averageOutputTokens,
      taskType: line.taskType,
      qualityRequirement: line.qualityRequirement,
      repeatedPrefixShare: line.repeatedPrefixShare,
      batchableShare: line.batchableShare,
      inferred: { ...line.inferred },
    }))

    const assumptions = pendingReview.assumptions
    setPendingReview(null)
    onExtracted(confirmed, assumptions)
    setFeedback({
      tone: 'info',
      message:
        'Confirmed lines loaded into the form below. Inferred badges stay visible until you edit or verify each field.',
    })
  }

  return (
    <section
      aria-labelledby="intake-heading"
      className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5"
    >
      <div className="space-y-1">
        <h2 id="intake-heading" className="text-base font-semibold text-slate-100">
          Describe your workload in plain English
        </h2>
        <p className="text-xs text-slate-400">
          Optional server-side AI extraction (never performs cost math). Every guessed field is
          flagged for your review before entering the calculator.
        </p>
      </div>

      <form onSubmit={(event) => void handleSubmit(event)} className="mt-3 space-y-3" noValidate>
        <label htmlFor="plain-english-intake" className="sr-only">
          Plain-English workload description
        </label>
        <textarea
          id="plain-english-intake"
          rows={3}
          maxLength={1000}
          value={description}
          onChange={(event) => {
            setDescription(event.target.value)
            if (feedback) setFeedback(null)
          }}
          placeholder="e.g. Support chatbot on GPT-4-class handling 40k chats/month with a long system prompt, plus a nightly batch job tagging 200k tickets."
          className="block w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-slate-400">
            {description.trim().length}/1000 characters
          </span>
          <button
            type="submit"
            disabled={isLoading}
            className="rounded-lg border border-cyan-400/50 bg-cyan-950/60 px-4 py-2 text-sm font-medium text-cyan-200 transition hover:bg-cyan-900/70 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
          >
            {isLoading ? 'Extracting...' : 'Fill form from description'}
          </button>
        </div>
      </form>

      {feedback ? (
        <div
          role={feedback.tone === 'error' ? 'alert' : 'status'}
          className={`mt-3 rounded-xl border px-3.5 py-2.5 text-xs ${
            feedback.tone === 'error'
              ? 'border-rose-500/60 bg-rose-950/50 text-rose-100'
              : 'border-cyan-500/40 bg-cyan-950/40 text-cyan-100'
          }`}
        >
          {feedback.message}
        </div>
      ) : null}

      {pendingReview ? (
        <div className="mt-4 space-y-3 rounded-xl border border-amber-400/40 bg-slate-950/80 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-amber-100">
              Review extracted lines (confidence: {pendingReview.confidence})
            </h3>
            <span className="text-xs text-slate-400">Model: {pendingReview.modelUsed}</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-3 font-medium">Provider / Model</th>
                  <th className="py-2 pr-3 font-medium">Req/mo</th>
                  <th className="py-2 pr-3 font-medium">In tokens</th>
                  <th className="py-2 pr-3 font-medium">Out tokens</th>
                  <th className="py-2 font-medium">Task</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-slate-200">
                {pendingReview.lines.map((line, index) => {
                  const providerValue = line.provider ?? ''
                  const models = line.provider ? getModelsForProvider(line.provider) : modelPricing
                  return (
                    <tr key={`review-${index}`}>
                      <td className="py-2 pr-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <select
                            aria-label={`Extracted line ${index + 1} provider`}
                            value={providerValue}
                            onChange={(event) => {
                              const nextProvider = event.target.value as Provider
                              updateReviewLine(index, {
                                provider: nextProvider,
                                modelId: getDefaultModelForProvider(nextProvider),
                                inferred: { ...line.inferred, provider: false, modelId: false },
                              })
                            }}
                            className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                          >
                            <option value="">Choose provider</option>
                            {PROVIDER_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          <select
                            aria-label={`Extracted line ${index + 1} model`}
                            value={line.modelId ?? ''}
                            onChange={(event) =>
                              updateReviewLine(index, {
                                modelId: event.target.value || null,
                                inferred: { ...line.inferred, modelId: false },
                              })
                            }
                            className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                          >
                            <option value="">Choose model</option>
                            {models.map((m) => (
                              <option key={m.modelId} value={m.modelId}>
                                {m.displayName}
                              </option>
                            ))}
                          </select>
                          {line.inferred.modelId ? (
                            <span className="rounded bg-amber-950 px-1.5 py-0.5 text-[10px] font-medium text-amber-200">
                              inferred
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="py-2 pr-3">
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            aria-label={`Extracted line ${index + 1} requests per month`}
                            value={line.requestsPerMonth}
                            onChange={(event) =>
                              updateReviewLine(index, {
                                requestsPerMonth: Number(event.target.value) || 0,
                                inferred: { ...line.inferred, requestsPerMonth: false },
                              })
                            }
                            className="w-24 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                          />
                          {line.inferred.requestsPerMonth ? (
                            <span className="rounded bg-amber-950 px-1.5 py-0.5 text-[10px] text-amber-200">
                              inferred
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="py-2 pr-3">
                        <div className="flex items-center gap-1">
                          <span>{line.averageInputTokens}</span>
                          {line.inferred.averageInputTokens ? (
                            <span className="rounded bg-amber-950 px-1.5 py-0.5 text-[10px] text-amber-200">
                              inferred
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="py-2 pr-3">
                        <div className="flex items-center gap-1">
                          <span>{line.averageOutputTokens}</span>
                          {line.inferred.averageOutputTokens ? (
                            <span className="rounded bg-amber-950 px-1.5 py-0.5 text-[10px] text-amber-200">
                              inferred
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="py-2">
                        {line.taskType}{' '}
                        {line.inferred.taskType ? (
                          <span className="rounded bg-amber-950 px-1.5 py-0.5 text-[10px] text-amber-200">
                            inferred
                          </span>
                        ) : null}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {pendingReview.assumptions.length > 0 ? (
            <ul className="list-disc space-y-0.5 pl-4 text-xs text-amber-200/90">
              {pendingReview.assumptions.map((note, index) => (
                <li key={`${index}-${note}`}>{note}</li>
              ))}
            </ul>
          ) : null}

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleConfirmReview}
              className="rounded-lg bg-cyan-300 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-200"
            >
              Confirm &amp; load into form
            </button>
            <button
              type="button"
              onClick={() => setPendingReview(null)}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Discard
            </button>
          </div>
        </div>
      ) : null}
    </section>
  )
}
