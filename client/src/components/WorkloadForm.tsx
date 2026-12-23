import { useState, type FormEvent } from 'react'
import { WORKLOAD_CATEGORY_TO_TASK_TYPE, modelPricing } from '@credex/shared'
import type {
  DataResidencyRequirement,
  Provider,
  QualityRequirement,
  TaskType,
  WorkloadCategory,
  WorkloadLine,
} from '@credex/shared'
import {
  DATA_RESIDENCY_OPTIONS,
  EXAMPLE_WORKLOAD,
  PROVIDER_OPTIONS,
  QUALITY_REQUIREMENT_OPTIONS,
  TASK_TYPE_OPTIONS,
  WORKLOAD_CATEGORY_OPTIONS,
  WORKLOAD_TEMPLATES,
  createDefaultDraftLine,
  getDefaultModelForProvider,
  getLifecycleBadgeLabel,
  getModelOptionLabel,
  getModelsForProvider,
  nextLineId,
  workloadLineToDraft,
  type DraftWorkloadLine,
} from '../data/workloadOptions'
import {
  clearPersistedWorkloadState,
  loadPersistedWorkloadState,
  savePersistedWorkloadState,
} from '../lib/storage'
import { validateDraftLines, type DraftFieldName, type DraftLineErrors } from '../lib/validation'
import { AlertIcon, ArrowRightIcon, CopyIcon, PlusIcon, ResetIcon, TrashIcon } from './Icons'

export interface WorkloadFormSubmitPayload {
  lines: WorkloadLine[]
  onlyCurrentProvider: boolean
}

interface WorkloadFormProps {
  onCalculate: (payload: WorkloadFormSubmitPayload) => void
  onReset?: (() => void) | undefined
  initialLines?: WorkloadLine[] | null | undefined
}

function getInitialDraftState(initialLines?: WorkloadLine[] | null): {
  drafts: DraftWorkloadLine[]
  onlyCurrentProvider: boolean
} {
  if (initialLines && initialLines.length > 0) {
    return {
      drafts: initialLines.map(workloadLineToDraft),
      onlyCurrentProvider: false,
    }
  }
  const saved = loadPersistedWorkloadState()
  if (saved) {
    return {
      drafts: saved.lines.map(workloadLineToDraft),
      onlyCurrentProvider: saved.onlyCurrentProvider,
    }
  }
  return {
    drafts: [createDefaultDraftLine()],
    onlyCurrentProvider: false,
  }
}

function getInferredFieldLabels(inferred?: WorkloadLine['inferred']): string[] {
  if (!inferred) return []
  const labels: Array<[keyof WorkloadLine['inferred'], string]> = [
    ['provider', 'Provider'],
    ['modelId', 'Model'],
    ['requestsPerMonth', 'Monthly requests'],
    ['averageInputTokens', 'Input tokens'],
    ['averageOutputTokens', 'Output tokens'],
    ['taskType', 'Task type'],
    ['qualityRequirement', 'Quality requirement'],
    ['repeatedPrefixShare', 'Repeated prefix %'],
    ['batchableShare', 'Batchable %'],
  ]
  return labels.filter(([key]) => inferred[key]).map(([, label]) => label)
}

function clearInferredForDraftFields(
  inferred: WorkloadLine['inferred'] | undefined,
  fields: DraftFieldName[],
): WorkloadLine['inferred'] | undefined {
  if (!inferred || fields.length === 0) return inferred
  const next = { ...inferred }
  for (const field of fields) {
    if (field === 'repeatedPrefixPercent') next.repeatedPrefixShare = false
    else if (field === 'batchablePercent') next.batchableShare = false
    else next[field] = false
  }
  return next
}

export default function WorkloadForm({ onCalculate, onReset, initialLines }: WorkloadFormProps) {
  const [initialState] = useState(() => getInitialDraftState(initialLines))
  const [drafts, setDrafts] = useState<DraftWorkloadLine[]>(initialState.drafts)
  const [onlyCurrentProvider, setOnlyCurrentProvider] = useState<boolean>(
    initialState.onlyCurrentProvider,
  )
  const [lineErrors, setLineErrors] = useState<Record<string, DraftLineErrors>>({})
  const [formError, setFormError] = useState<string | null>(null)

  function persistIfValid(nextDrafts: DraftWorkloadLine[], nextRestrict: boolean): void {
    const check = validateDraftLines(nextDrafts)
    if (check.validLines) {
      savePersistedWorkloadState({
        lines: check.validLines,
        onlyCurrentProvider: nextRestrict,
      })
    }
  }

  function updateDraft(
    lineId: string,
    patch: Partial<DraftWorkloadLine>,
    clearedFields: DraftFieldName[] = [],
  ): void {
    const nextDrafts = drafts.map((line) =>
      line.id === lineId
        ? {
            ...line,
            ...patch,
            inferred: clearInferredForDraftFields(line.inferred, clearedFields),
          }
        : line,
    )
    setDrafts(nextDrafts)
    if (clearedFields.length > 0 && lineErrors[lineId]) {
      const nextLineError = { ...lineErrors[lineId] }
      for (const field of clearedFields) {
        delete nextLineError[field]
      }
      setLineErrors((prev) => ({ ...prev, [lineId]: nextLineError }))
    }
    setFormError(null)
    persistIfValid(nextDrafts, onlyCurrentProvider)
  }

  function handleProviderChange(lineId: string, provider: Provider): void {
    const defaultModelId = getDefaultModelForProvider(provider)
    updateDraft(lineId, { provider, modelId: defaultModelId }, ['provider', 'modelId'])
  }

  function handleAddLine(): void {
    if (drafts.length >= 20) return
    const lastProvider = drafts[drafts.length - 1]?.provider ?? 'openai'
    const nextDrafts = [...drafts, createDefaultDraftLine(lastProvider)]
    setDrafts(nextDrafts)
    setFormError(null)
    persistIfValid(nextDrafts, onlyCurrentProvider)
  }

  function handleDuplicateLine(lineId: string): void {
    if (drafts.length >= 20) return
    const index = drafts.findIndex((line) => line.id === lineId)
    if (index === -1) return
    const source = drafts[index]
    if (!source) return
    const copy: DraftWorkloadLine = { ...source, id: nextLineId() }
    const nextDrafts = [...drafts.slice(0, index + 1), copy, ...drafts.slice(index + 1)]
    setDrafts(nextDrafts)
    setFormError(null)
    persistIfValid(nextDrafts, onlyCurrentProvider)
  }

  function handleRemoveLine(lineId: string): void {
    if (drafts.length <= 1) return
    const nextDrafts = drafts.filter((line) => line.id !== lineId)
    setDrafts(nextDrafts)
    setLineErrors((prev) => {
      const next = { ...prev }
      delete next[lineId]
      return next
    })
    setFormError(null)
    persistIfValid(nextDrafts, onlyCurrentProvider)
  }

  function handleLoadExample(): void {
    const nextDrafts = EXAMPLE_WORKLOAD.map(workloadLineToDraft)
    setDrafts(nextDrafts)
    setLineErrors({})
    setFormError(null)
    persistIfValid(nextDrafts, onlyCurrentProvider)
    onCalculate({
      lines: [...EXAMPLE_WORKLOAD],
      onlyCurrentProvider,
    })
  }

  function handleReset(): void {
    clearPersistedWorkloadState()
    const freshDrafts = [createDefaultDraftLine()]
    setDrafts(freshDrafts)
    setOnlyCurrentProvider(false)
    setLineErrors({})
    setFormError(null)
    onReset?.()
  }

  function handleToggleProviderRestriction(checked: boolean): void {
    setOnlyCurrentProvider(checked)
    persistIfValid(drafts, checked)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    const outcome = validateDraftLines(drafts)
    setLineErrors(outcome.lineErrors)
    setFormError(outcome.formError)
    if (!outcome.validLines) {
      return
    }
    savePersistedWorkloadState({
      lines: outcome.validLines,
      onlyCurrentProvider,
    })
    onCalculate({
      lines: outcome.validLines,
      onlyCurrentProvider,
    })
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-label="Workload cost estimator"
      className="space-y-4"
    >
      <div className="tl-panel flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={handleLoadExample} className="tl-btn-secondary">
            Load example
          </button>
          {WORKLOAD_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => {
                const nextDrafts = tpl.lines.map(workloadLineToDraft)
                setDrafts(nextDrafts)
                setLineErrors({})
                setFormError(null)
                persistIfValid(nextDrafts, onlyCurrentProvider)
                onCalculate({ lines: [...tpl.lines], onlyCurrentProvider })
              }}
              className="tl-btn-ghost border border-[var(--color-border)] bg-white"
            >
              {tpl.label}
            </button>
          ))}
          <button
            type="button"
            onClick={handleAddLine}
            disabled={drafts.length >= 20}
            className="tl-btn-secondary"
          >
            <PlusIcon className="size-3.5" />
            Add workload line ({drafts.length}/20)
          </button>
          <button type="button" onClick={handleReset} className="tl-btn-ghost">
            <ResetIcon />
            Reset
          </button>
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[var(--color-text-primary)]">
          <input
            type="checkbox"
            checked={onlyCurrentProvider}
            onChange={(event) => handleToggleProviderRestriction(event.target.checked)}
            className="size-4 cursor-pointer rounded border-[var(--color-border-strong)] accent-[#192019]"
          />
          <span>Only consider my current provider</span>
        </label>
      </div>

      {formError ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-[var(--color-error-border)] bg-[var(--color-error-bg)] px-4 py-3 text-sm font-medium text-[var(--color-error-text)]"
        >
          <AlertIcon className="size-4 shrink-0" />
          {formError}
        </div>
      ) : null}

      <div className="space-y-4">
        {drafts.map((line, index) => {
          const errors = lineErrors[line.id] ?? {}
          const providerModels = getModelsForProvider(line.provider)
          const selectedModel = modelPricing.find((model) => model.modelId === line.modelId)
          const lifecycleBadge = selectedModel
            ? getLifecycleBadgeLabel(selectedModel.lifecycleStatus)
            : null
          const inferredLabels = getInferredFieldLabels(line.inferred)

          const prefix = `line-${index}`
          const modelHintId = `${prefix}-model-hint`
          const reqHintId = `${prefix}-req-hint`
          const inHintId = `${prefix}-in-hint`
          const outHintId = `${prefix}-out-hint`
          const prefixHintId = `${prefix}-prefix-hint`
          const batchHintId = `${prefix}-batch-hint`

          return (
            <fieldset key={line.id} className="tl-card overflow-hidden">
              <legend className="sr-only">Workload line {index + 1}</legend>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] bg-[var(--color-bg-secondary)] px-4 py-2.5 sm:px-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded bg-[var(--color-text-primary)] px-1.5 text-[11px] font-semibold tabular-nums text-white">
                    {index + 1}
                  </span>
                  <span className="text-sm font-semibold text-[var(--color-text-primary)]">
                    Workload line {index + 1}
                  </span>
                  {selectedModel ? (
                    <span className="tl-badge hidden sm:inline-flex">
                      {selectedModel.displayName}
                    </span>
                  ) : null}
                  {lifecycleBadge ? (
                    <span className="tl-badge tl-badge-warning">{lifecycleBadge}</span>
                  ) : null}
                  {selectedModel?.pricingVerified === false ? (
                    <span className="tl-badge">Unverified rate</span>
                  ) : null}
                  {inferredLabels.length > 0 ? (
                    <span className="tl-badge tl-badge-warning">
                      Inferred by AI — review: {inferredLabels.join(', ')}
                    </span>
                  ) : null}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleDuplicateLine(line.id)}
                    disabled={drafts.length >= 20}
                    aria-label={`Duplicate line ${index + 1}`}
                    className="tl-btn-ghost"
                  >
                    <CopyIcon />
                    <span className="hidden sm:inline">Duplicate</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveLine(line.id)}
                    disabled={drafts.length <= 1}
                    aria-label={`Remove line ${index + 1}`}
                    className="tl-btn-ghost hover:text-[var(--color-error-text)]"
                  >
                    <TrashIcon />
                    <span className="hidden sm:inline">Remove</span>
                  </button>
                </div>
              </div>

              <div className="space-y-4 p-4 sm:p-5">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor={`${prefix}-provider`}
                      className="mb-1.5 block text-xs font-semibold text-[var(--color-text-primary)]"
                    >
                      Provider
                    </label>
                    <select
                      id={`${prefix}-provider`}
                      value={line.provider}
                      aria-invalid={Boolean(errors.provider)}
                      aria-describedby={errors.provider ? `${prefix}-provider-err` : undefined}
                      onChange={(event) =>
                        handleProviderChange(line.id, event.target.value as Provider)
                      }
                      className={`tl-input ${errors.provider ? 'tl-input-error' : ''}`}
                    >
                      {PROVIDER_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    {errors.provider ? (
                      <p
                        id={`${prefix}-provider-err`}
                        className="mt-1 text-xs font-medium text-[var(--color-error-text)]"
                      >
                        {errors.provider}
                      </p>
                    ) : null}
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor={`${prefix}-model`}
                      className="mb-1.5 block text-xs font-semibold text-[var(--color-text-primary)]"
                    >
                      Model
                    </label>
                    <select
                      id={`${prefix}-model`}
                      value={line.modelId}
                      aria-invalid={Boolean(errors.modelId)}
                      aria-describedby={
                        errors.modelId ? `${prefix}-model-err ${modelHintId}` : modelHintId
                      }
                      onChange={(event) =>
                        updateDraft(line.id, { modelId: event.target.value }, ['modelId'])
                      }
                      className={`tl-input ${errors.modelId ? 'tl-input-error' : ''}`}
                    >
                      {providerModels.map((model) => (
                        <option key={model.modelId} value={model.modelId}>
                          {getModelOptionLabel(model)}
                        </option>
                      ))}
                    </select>
                    <p
                      id={modelHintId}
                      className="mt-1 text-[11px] tabular-nums text-[var(--color-text-secondary)]"
                    >
                      {selectedModel
                        ? `$${selectedModel.standard.inputPerMillion}/1M in · $${selectedModel.standard.outputPerMillion}/1M out${
                            selectedModel.hasPeakOffPeak ? ' (off-peak; engine blends peak)' : ''
                          }${
                            selectedModel.catalog
                              ? ` · ${selectedModel.catalog.creator} → ${selectedModel.provider}${
                                  selectedModel.catalog.contextWindowTokens
                                    ? ` · ${Math.round(selectedModel.catalog.contextWindowTokens / 1000)}K ctx`
                                    : ''
                                }`
                              : ''
                          }`
                        : 'Select your current production model.'}
                    </p>
                    {errors.modelId ? (
                      <p
                        id={`${prefix}-model-err`}
                        className="mt-1 text-xs font-medium text-[var(--color-error-text)]"
                      >
                        {errors.modelId}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="grid gap-4 border-t border-[var(--color-border)] pt-4 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor={`${prefix}-req`}
                      className="mb-1.5 block text-xs font-semibold text-[var(--color-text-primary)]"
                    >
                      Requests per month
                    </label>
                    <input
                      id={`${prefix}-req`}
                      type="number"
                      min={0}
                      step={1}
                      value={line.requestsPerMonth}
                      aria-invalid={Boolean(errors.requestsPerMonth)}
                      aria-describedby={
                        errors.requestsPerMonth ? `${prefix}-req-err ${reqHintId}` : reqHintId
                      }
                      onChange={(event) =>
                        updateDraft(line.id, { requestsPerMonth: event.target.value }, [
                          'requestsPerMonth',
                        ])
                      }
                      className={`tl-input tabular-nums ${
                        errors.requestsPerMonth ? 'tl-input-error' : ''
                      }`}
                    />
                    <p
                      id={reqHintId}
                      className="mt-1 text-[11px] text-[var(--color-text-secondary)]"
                    >
                      Total API calls per 30-day month.
                    </p>
                    {errors.requestsPerMonth ? (
                      <p
                        id={`${prefix}-req-err`}
                        className="mt-1 text-xs font-medium text-[var(--color-error-text)]"
                      >
                        {errors.requestsPerMonth}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor={`${prefix}-in`}
                      className="mb-1.5 block text-xs font-semibold text-[var(--color-text-primary)]"
                    >
                      Average input tokens
                    </label>
                    <input
                      id={`${prefix}-in`}
                      type="number"
                      min={0}
                      step={1}
                      value={line.averageInputTokens}
                      aria-invalid={Boolean(errors.averageInputTokens)}
                      aria-describedby={
                        errors.averageInputTokens ? `${prefix}-in-err ${inHintId}` : inHintId
                      }
                      onChange={(event) =>
                        updateDraft(line.id, { averageInputTokens: event.target.value }, [
                          'averageInputTokens',
                        ])
                      }
                      className={`tl-input tabular-nums ${
                        errors.averageInputTokens ? 'tl-input-error' : ''
                      }`}
                    />
                    <p
                      id={inHintId}
                      className="mt-1 text-[11px] text-[var(--color-text-secondary)]"
                    >
                      Mean prompt tokens incl. system prompt.
                    </p>
                    {errors.averageInputTokens ? (
                      <p
                        id={`${prefix}-in-err`}
                        className="mt-1 text-xs font-medium text-[var(--color-error-text)]"
                      >
                        {errors.averageInputTokens}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor={`${prefix}-out`}
                      className="mb-1.5 block text-xs font-semibold text-[var(--color-text-primary)]"
                    >
                      Average output tokens
                    </label>
                    <input
                      id={`${prefix}-out`}
                      type="number"
                      min={0}
                      step={1}
                      value={line.averageOutputTokens}
                      aria-invalid={Boolean(errors.averageOutputTokens)}
                      aria-describedby={
                        errors.averageOutputTokens ? `${prefix}-out-err ${outHintId}` : outHintId
                      }
                      onChange={(event) =>
                        updateDraft(line.id, { averageOutputTokens: event.target.value }, [
                          'averageOutputTokens',
                        ])
                      }
                      className={`tl-input tabular-nums ${
                        errors.averageOutputTokens ? 'tl-input-error' : ''
                      }`}
                    />
                    <p
                      id={outHintId}
                      className="mt-1 text-[11px] text-[var(--color-text-secondary)]"
                    >
                      Mean completion tokens per call.
                    </p>
                    {errors.averageOutputTokens ? (
                      <p
                        id={`${prefix}-out-err`}
                        className="mt-1 text-xs font-medium text-[var(--color-error-text)]"
                      >
                        {errors.averageOutputTokens}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="grid gap-4 border-t border-[var(--color-border)] pt-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label
                      htmlFor={`${prefix}-task`}
                      className="mb-1.5 block text-xs font-semibold text-[var(--color-text-primary)]"
                    >
                      Task type
                    </label>
                    <select
                      id={`${prefix}-task`}
                      value={line.taskType}
                      onChange={(event) =>
                        updateDraft(line.id, { taskType: event.target.value as TaskType }, [
                          'taskType',
                        ])
                      }
                      className="tl-input"
                    >
                      {TASK_TYPE_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 text-[11px] text-[var(--color-text-secondary)]">
                      {TASK_TYPE_OPTIONS.find((item) => item.value === line.taskType)?.hint}
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor={`${prefix}-quality`}
                      className="mb-1.5 block text-xs font-semibold text-[var(--color-text-primary)]"
                    >
                      Quality requirement
                    </label>
                    <select
                      id={`${prefix}-quality`}
                      value={line.qualityRequirement}
                      onChange={(event) =>
                        updateDraft(
                          line.id,
                          { qualityRequirement: event.target.value as QualityRequirement },
                          ['qualityRequirement'],
                        )
                      }
                      className="tl-input"
                    >
                      {QUALITY_REQUIREMENT_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 text-[11px] text-[var(--color-text-secondary)]">
                      {
                        QUALITY_REQUIREMENT_OPTIONS.find(
                          (item) => item.value === line.qualityRequirement,
                        )?.hint
                      }
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor={`${prefix}-prefix`}
                      className="mb-1.5 block text-xs font-semibold text-[var(--color-text-primary)]"
                    >
                      Repeated-prefix share (%)
                    </label>
                    <input
                      id={`${prefix}-prefix`}
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      value={line.repeatedPrefixPercent}
                      aria-invalid={Boolean(errors.repeatedPrefixPercent)}
                      aria-describedby={
                        errors.repeatedPrefixPercent
                          ? `${prefix}-prefix-err ${prefixHintId}`
                          : prefixHintId
                      }
                      onChange={(event) =>
                        updateDraft(line.id, { repeatedPrefixPercent: event.target.value }, [
                          'repeatedPrefixPercent',
                        ])
                      }
                      className={`tl-input tabular-nums ${
                        errors.repeatedPrefixPercent ? 'tl-input-error' : ''
                      }`}
                    />
                    <p
                      id={prefixHintId}
                      className="mt-1 text-[11px] text-[var(--color-text-secondary)]"
                    >
                      Stable system/context prefix (0–100%).
                    </p>
                    {errors.repeatedPrefixPercent ? (
                      <p
                        id={`${prefix}-prefix-err`}
                        className="mt-1 text-xs font-medium text-[var(--color-error-text)]"
                      >
                        {errors.repeatedPrefixPercent}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor={`${prefix}-batch`}
                      className="mb-1.5 block text-xs font-semibold text-[var(--color-text-primary)]"
                    >
                      Batchable share (%)
                    </label>
                    <input
                      id={`${prefix}-batch`}
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      value={line.batchablePercent}
                      aria-invalid={Boolean(errors.batchablePercent)}
                      aria-describedby={
                        errors.batchablePercent ? `${prefix}-batch-err ${batchHintId}` : batchHintId
                      }
                      onChange={(event) =>
                        updateDraft(line.id, { batchablePercent: event.target.value }, [
                          'batchablePercent',
                        ])
                      }
                      className={`tl-input tabular-nums ${
                        errors.batchablePercent ? 'tl-input-error' : ''
                      }`}
                    />
                    <p
                      id={batchHintId}
                      className="mt-1 text-[11px] text-[var(--color-text-secondary)]"
                    >
                      Traffic able to wait up to 24h (0–100%).
                    </p>
                    {errors.batchablePercent ? (
                      <p
                        id={`${prefix}-batch-err`}
                        className="mt-1 text-xs font-medium text-[var(--color-error-text)]"
                      >
                        {errors.batchablePercent}
                      </p>
                    ) : null}
                  </div>
                </div>

                {/* Progressive-disclosure advanced workload intelligence */}
                <details className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-secondary)]">
                  <summary className="cursor-pointer list-none px-3.5 py-2.5 text-xs font-semibold text-[var(--color-text-primary)] hover:bg-[var(--color-bg-tertiary)]">
                    Advanced requirements (optional: category, latency, residency, capabilities,
                    growth)
                  </summary>
                  <div className="space-y-3 border-t border-[var(--color-border)] bg-white p-3.5">
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <label
                          htmlFor={`${prefix}-name`}
                          className="mb-1 block text-[11px] font-semibold text-[var(--color-text-primary)]"
                        >
                          Workload name
                        </label>
                        <input
                          id={`${prefix}-name`}
                          type="text"
                          value={line.name ?? ''}
                          onChange={(event) => updateDraft(line.id, { name: event.target.value })}
                          placeholder="e.g. Support chatbot"
                          className="tl-input min-h-[34px] py-1 text-xs"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`${prefix}-category`}
                          className="mb-1 block text-[11px] font-semibold text-[var(--color-text-primary)]"
                        >
                          Granular category
                        </label>
                        <select
                          id={`${prefix}-category`}
                          value={line.category ?? ''}
                          onChange={(event) => {
                            const nextCategory = event.target.value as WorkloadCategory | ''
                            updateDraft(line.id, {
                              category: nextCategory,
                              ...(nextCategory
                                ? { taskType: WORKLOAD_CATEGORY_TO_TASK_TYPE[nextCategory] }
                                : {}),
                            })
                          }}
                          className="tl-input min-h-[34px] py-1 text-xs"
                        >
                          <option value="">Use task type default</option>
                          {WORKLOAD_CATEGORY_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label
                          htmlFor={`${prefix}-residency`}
                          className="mb-1 block text-[11px] font-semibold text-[var(--color-text-primary)]"
                        >
                          Data residency
                        </label>
                        <select
                          id={`${prefix}-residency`}
                          value={line.dataResidency ?? 'any'}
                          onChange={(event) =>
                            updateDraft(line.id, {
                              dataResidency: event.target.value as DataResidencyRequirement,
                            })
                          }
                          className="tl-input min-h-[34px] py-1 text-xs"
                        >
                          {DATA_RESIDENCY_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-4">
                      <div>
                        <label
                          htmlFor={`${prefix}-hit-rate`}
                          className="mb-1 block text-[11px] font-semibold text-[var(--color-text-primary)]"
                        >
                          Cache hit rate (%)
                        </label>
                        <input
                          id={`${prefix}-hit-rate`}
                          type="number"
                          min={0}
                          max={100}
                          value={line.cacheHitRatePercent ?? ''}
                          onChange={(event) =>
                            updateDraft(line.id, { cacheHitRatePercent: event.target.value })
                          }
                          placeholder="Default 80"
                          className="tl-input min-h-[34px] py-1 text-xs tabular-nums"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`${prefix}-latency`}
                          className="mb-1 block text-[11px] font-semibold text-[var(--color-text-primary)]"
                        >
                          Max latency (ms)
                        </label>
                        <input
                          id={`${prefix}-latency`}
                          type="number"
                          min={50}
                          value={line.maxLatencyMs ?? ''}
                          onChange={(event) =>
                            updateDraft(line.id, { maxLatencyMs: event.target.value })
                          }
                          placeholder="e.g. 2000"
                          className="tl-input min-h-[34px] py-1 text-xs tabular-nums"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`${prefix}-context`}
                          className="mb-1 block text-[11px] font-semibold text-[var(--color-text-primary)]"
                        >
                          Min context (tokens)
                        </label>
                        <input
                          id={`${prefix}-context`}
                          type="number"
                          min={0}
                          value={line.requiredContextTokens ?? ''}
                          onChange={(event) =>
                            updateDraft(line.id, { requiredContextTokens: event.target.value })
                          }
                          placeholder="e.g. 128000"
                          className="tl-input min-h-[34px] py-1 text-xs tabular-nums"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`${prefix}-growth`}
                          className="mb-1 block text-[11px] font-semibold text-[var(--color-text-primary)]"
                        >
                          Monthly growth (%)
                        </label>
                        <input
                          id={`${prefix}-growth`}
                          type="number"
                          min={-90}
                          max={500}
                          value={line.monthlyGrowthPercent ?? ''}
                          onChange={(event) =>
                            updateDraft(line.id, { monthlyGrowthPercent: event.target.value })
                          }
                          placeholder="Default 8"
                          className="tl-input min-h-[34px] py-1 text-xs tabular-nums"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-4 pt-1 text-xs text-[var(--color-text-primary)]">
                      {(
                        [
                          ['requiresStructuredOutput', 'Structured JSON'],
                          ['requiresFunctionCalling', 'Function / tool calling'],
                          ['requiresReasoning', 'Reasoning'],
                          ['requiresStreaming', 'Streaming'],
                          ['requiresMultimodal', 'Multimodal'],
                        ] as const
                      ).map(([field, label]) => (
                        <label key={field} className="flex cursor-pointer items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={Boolean(line[field])}
                            onChange={(event) =>
                              updateDraft(line.id, { [field]: event.target.checked })
                            }
                            className="size-3.5 accent-[#192019]"
                          />
                          <span>{label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </details>
              </div>
            </fieldset>
          )
        })}
      </div>

      <div className="tl-panel flex flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-5">
        <p className="text-xs text-[var(--color-text-secondary)]">
          Calculations run locally in your browser via the deterministic shared engine. Form data is
          sent to the server only when you save, share, or email a report.
        </p>
        <button type="submit" className="tl-btn-primary px-5">
          Calculate savings
          <ArrowRightIcon className="size-4" />
        </button>
      </div>
    </form>
  )
}
