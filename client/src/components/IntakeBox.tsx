import { useState, type FormEvent } from 'react'
import type { WorkloadLine } from '@credex/shared'
import { requestWorkloadIntake } from '../lib/api'

interface IntakeBoxProps {
  onExtracted: (lines: WorkloadLine[], notes: string[]) => void
}

export default function IntakeBox({ onExtracted }: IntakeBoxProps) {
  const [description, setDescription] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [feedback, setFeedback] = useState<{
    tone: 'error' | 'info'
    message: string
    notes?: string[]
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

    const result = await requestWorkloadIntake(trimmed)
    setIsLoading(false)

    if (!result.ok) {
      setFeedback({
        tone: result.reason === 'ai-disabled' ? 'info' : 'error',
        message: result.error,
      })
      return
    }

    onExtracted(result.data.lines, result.data.notes)
    setFeedback({
      tone: 'info',
      message:
        'Extracted fields loaded into the form below. Review every inferred value before calculating.',
      notes: result.data.notes,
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
          Optional server-side AI extraction (never performs cost math). Extracted fields are always
          flagged for your review before calculation.
        </p>
      </div>

      <form onSubmit={(event) => void handleSubmit(event)} className="mt-3 space-y-3" noValidate>
        <label htmlFor="plain-english-intake" className="sr-only">
          Plain-English workload description
        </label>
        <textarea
          id="plain-english-intake"
          rows={3}
          maxLength={2000}
          value={description}
          onChange={(event) => {
            setDescription(event.target.value)
            if (feedback) setFeedback(null)
          }}
          placeholder="e.g. Support chatbot on GPT-6.2 Sol handling 40k chats/month with a long system prompt, plus a nightly batch job tagging 200k tickets."
          className="block w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-slate-400">
            {description.trim().length}/2000 characters
          </span>
          <button
            type="submit"
            disabled={isLoading}
            className="rounded-lg border border-cyan-400/50 bg-cyan-950/60 px-4 py-2 text-sm font-medium text-cyan-200 transition hover:bg-cyan-900/70 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
          >
            {isLoading ? 'Extracting...' : 'Extract into form'}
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
          <p>{feedback.message}</p>
          {feedback.notes && feedback.notes.length > 0 ? (
            <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-cyan-200/90">
              {feedback.notes.map((note, index) => (
                <li key={`${index}-${note}`}>{note}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </section>
  )
}
