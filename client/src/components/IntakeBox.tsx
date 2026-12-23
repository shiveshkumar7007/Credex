import { useState, type FormEvent } from 'react'
import {
  modelPricing,
  type IntakeMappedLine,
  type Provider,
  type QualityRequirement,
  type TaskType,
  type WorkloadLine,
} from '@credex/shared'
import {
  PROVIDER_OPTIONS,
  QUALITY_REQUIREMENT_OPTIONS,
  TASK_TYPE_OPTIONS,
  getDefaultModelForProvider,
  getModelsForProvider,
} from '../data/workloadOptions'
import { requestWorkloadIntake } from '../lib/api'
import { AlertIcon, CheckIcon, TextInputIcon } from './Icons'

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
    <section aria-labelledby="intake-heading" className="tl-panel p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex items-baseline gap-2.5">
            <span className="text-xs font-semibold tabular-nums text-[var(--color-lime-ink)]">
              01
            </span>
            <h2
              id="intake-heading"
              className="flex items-center gap-2 text-base font-semibold tracking-tight text-[var(--color-text-primary)]"
            >
              <TextInputIcon className="size-4 text-[var(--color-text-secondary)]" />
              Describe your workload in plain English
            </h2>
          </div>
          <p className="pl-6 text-xs leading-relaxed text-[var(--color-text-secondary)]">
            Optional parser that converts a short description into editable draft rows. Pricing math
            never uses an LLM.
          </p>
        </div>
        <span className="tl-badge">Optional</span>
      </div>

      <form onSubmit={(event) => void handleSubmit(event)} className="mt-4 space-y-3" noValidate>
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
          placeholder="Example: Support chatbot on GPT-4-class handling 40k chats/month with a long system prompt, plus a nightly batch job tagging 200k tickets."
          className="tl-input resize-y py-2.5 leading-relaxed"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs tabular-nums text-[var(--color-text-secondary)]">
            {description.trim().length} / 1,000 characters
          </span>
          <button type="submit" disabled={isLoading} className="tl-btn-secondary">
            {isLoading ? 'Extracting fields...' : 'Fill form from description'}
          </button>
        </div>
      </form>

      {feedback ? (
        <div
          role={feedback.tone === 'error' ? 'alert' : 'status'}
          className={`mt-4 flex items-start gap-2 rounded-lg border px-3.5 py-2.5 text-xs leading-relaxed ${
            feedback.tone === 'error'
              ? 'border-[var(--color-error-border)] bg-[var(--color-error-bg)] text-[var(--color-error-text)]'
              : 'border-[var(--color-border-strong)] bg-white text-[var(--color-text-primary)]'
          }`}
        >
          {feedback.tone === 'error' ? (
            <AlertIcon className="mt-0.5 size-3.5 shrink-0" />
          ) : (
            <CheckIcon className="mt-0.5 size-3.5 shrink-0 text-[var(--color-lime-ink)]" />
          )}
          <span>{feedback.message}</span>
        </div>
      ) : null}

      {pendingReview ? (
        <div className="mt-4 space-y-4 rounded-lg border border-[var(--color-border-strong)] border-l-4 border-l-[var(--color-lime-strong)] bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">
              Review extracted lines
            </h3>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="tl-badge tl-badge-lime">Confidence: {pendingReview.confidence}</span>
              <span className="tl-badge">Parser: {pendingReview.modelUsed}</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--color-border)] bg-[var(--color-bg-secondary)] text-[var(--color-text-secondary)]">
                  <th scope="col" className="px-2.5 py-2 font-semibold">
                    Provider &amp; model
                  </th>
                  <th scope="col" className="px-2.5 py-2 font-semibold">
                    Req/mo
                  </th>
                  <th scope="col" className="px-2.5 py-2 font-semibold">
                    In tokens
                  </th>
                  <th scope="col" className="px-2.5 py-2 font-semibold">
                    Out tokens
                  </th>
                  <th scope="col" className="px-2.5 py-2 font-semibold">
                    Task &amp; quality
                  </th>
                  <th scope="col" className="px-2.5 py-2 font-semibold">
                    Prefix / batch (%)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-border)] text-[var(--color-text-primary)]">
                {pendingReview.lines.map((line, index) => {
                  const providerValue = line.provider ?? ''
                  const models = line.provider ? getModelsForProvider(line.provider) : modelPricing
                  return (
                    <tr key={`review-${index}`}>
                      <td className="px-2.5 py-3 align-top">
                        <div className="flex flex-col gap-1.5">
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
                            className="tl-input min-h-[32px] py-1 text-xs"
                          >
                            <option value="">Choose provider</option>
                            {PROVIDER_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          <div className="flex items-center gap-1.5">
                            <select
                              aria-label={`Extracted line ${index + 1} model`}
                              value={line.modelId ?? ''}
                              onChange={(event) =>
                                updateReviewLine(index, {
                                  modelId: event.target.value || null,
                                  inferred: { ...line.inferred, modelId: false },
                                })
                              }
                              className="tl-input min-h-[32px] py-1 text-xs"
                            >
                              <option value="">Choose model</option>
                              {models.map((m) => (
                                <option key={m.modelId} value={m.modelId}>
                                  {m.displayName}
                                </option>
                              ))}
                            </select>
                            {line.inferred.modelId ? (
                              <span className="tl-badge tl-badge-warning shrink-0">inferred</span>
                            ) : null}
                          </div>
                        </div>
                      </td>
                      <td className="px-2.5 py-3 align-top">
                        <div className="flex flex-col gap-1">
                          <input
                            type="number"
                            min={0}
                            aria-label={`Extracted line ${index + 1} requests per month`}
                            value={line.requestsPerMonth}
                            onChange={(event) =>
                              updateReviewLine(index, {
                                requestsPerMonth: Math.max(
                                  0,
                                  Math.round(Number(event.target.value) || 0),
                                ),
                                inferred: { ...line.inferred, requestsPerMonth: false },
                              })
                            }
                            className="tl-input min-h-[32px] w-24 py-1 text-xs tabular-nums"
                          />
                          {line.inferred.requestsPerMonth ? (
                            <span className="tl-badge tl-badge-warning w-fit">inferred</span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-2.5 py-3 align-top">
                        <div className="flex flex-col gap-1">
                          <input
                            type="number"
                            min={0}
                            aria-label={`Extracted line ${index + 1} average input tokens`}
                            value={line.averageInputTokens}
                            onChange={(event) =>
                              updateReviewLine(index, {
                                averageInputTokens: Math.max(
                                  0,
                                  Math.round(Number(event.target.value) || 0),
                                ),
                                inferred: { ...line.inferred, averageInputTokens: false },
                              })
                            }
                            className="tl-input min-h-[32px] w-20 py-1 text-xs tabular-nums"
                          />
                          {line.inferred.averageInputTokens ? (
                            <span className="tl-badge tl-badge-warning w-fit">inferred</span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-2.5 py-3 align-top">
                        <div className="flex flex-col gap-1">
                          <input
                            type="number"
                            min={0}
                            aria-label={`Extracted line ${index + 1} average output tokens`}
                            value={line.averageOutputTokens}
                            onChange={(event) =>
                              updateReviewLine(index, {
                                averageOutputTokens: Math.max(
                                  0,
                                  Math.round(Number(event.target.value) || 0),
                                ),
                                inferred: { ...line.inferred, averageOutputTokens: false },
                              })
                            }
                            className="tl-input min-h-[32px] w-20 py-1 text-xs tabular-nums"
                          />
                          {line.inferred.averageOutputTokens ? (
                            <span className="tl-badge tl-badge-warning w-fit">inferred</span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-2.5 py-3 align-top">
                        <div className="flex flex-col gap-1.5">
                          <div className="flex items-center gap-1">
                            <select
                              aria-label={`Extracted line ${index + 1} task type`}
                              value={line.taskType}
                              onChange={(event) =>
                                updateReviewLine(index, {
                                  taskType: event.target.value as TaskType,
                                  inferred: { ...line.inferred, taskType: false },
                                })
                              }
                              className="tl-input min-h-[32px] py-1 text-xs"
                            >
                              {TASK_TYPE_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            {line.inferred.taskType ? (
                              <span className="tl-badge tl-badge-warning shrink-0">inferred</span>
                            ) : null}
                          </div>
                          <div className="flex items-center gap-1">
                            <select
                              aria-label={`Extracted line ${index + 1} quality requirement`}
                              value={line.qualityRequirement}
                              onChange={(event) =>
                                updateReviewLine(index, {
                                  qualityRequirement: event.target.value as QualityRequirement,
                                  inferred: { ...line.inferred, qualityRequirement: false },
                                })
                              }
                              className="tl-input min-h-[32px] py-1 text-xs"
                            >
                              {QUALITY_REQUIREMENT_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            {line.inferred.qualityRequirement ? (
                              <span className="tl-badge tl-badge-warning shrink-0">inferred</span>
                            ) : null}
                          </div>
                        </div>
                      </td>
                      <td className="px-2.5 py-3 align-top">
                        <div className="flex flex-col gap-1.5">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              aria-label={`Extracted line ${index + 1} repeated prefix percent`}
                              value={Math.round(line.repeatedPrefixShare * 100)}
                              onChange={(event) =>
                                updateReviewLine(index, {
                                  repeatedPrefixShare: Math.min(
                                    1,
                                    Math.max(0, (Number(event.target.value) || 0) / 100),
                                  ),
                                  inferred: { ...line.inferred, repeatedPrefixShare: false },
                                })
                              }
                              className="tl-input min-h-[32px] w-16 py-1 text-xs tabular-nums"
                            />
                            <span className="text-[var(--color-text-secondary)]">% prefix</span>
                            {line.inferred.repeatedPrefixShare ? (
                              <span className="tl-badge tl-badge-warning shrink-0">inferred</span>
                            ) : null}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              aria-label={`Extracted line ${index + 1} batchable percent`}
                              value={Math.round(line.batchableShare * 100)}
                              onChange={(event) =>
                                updateReviewLine(index, {
                                  batchableShare: Math.min(
                                    1,
                                    Math.max(0, (Number(event.target.value) || 0) / 100),
                                  ),
                                  inferred: { ...line.inferred, batchableShare: false },
                                })
                              }
                              className="tl-input min-h-[32px] w-16 py-1 text-xs tabular-nums"
                            />
                            <span className="text-[var(--color-text-secondary)]">% batch</span>
                            {line.inferred.batchableShare ? (
                              <span className="tl-badge tl-badge-warning shrink-0">inferred</span>
                            ) : null}
                          </div>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {pendingReview.assumptions.length > 0 ? (
            <div className="rounded-md border border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] px-3.5 py-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-warning-text)]">
                Extraction notes
              </p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-[var(--color-warning-text)]">
                {pendingReview.assumptions.map((note, index) => (
                  <li key={`${index}-${note}`}>{note}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button type="button" onClick={handleConfirmReview} className="tl-btn-primary">
              <CheckIcon className="size-4" />
              Confirm &amp; load into form
            </button>
            <button
              type="button"
              onClick={() => setPendingReview(null)}
              className="tl-btn-secondary"
            >
              Discard
            </button>
          </div>
        </div>
      ) : null}
    </section>
  )
}
