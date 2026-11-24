'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Trash2, Loader2 } from 'lucide-react'

interface PromptPair {
  prompt: string
  response: string
}

interface FormState {
  title: string
  bugDescription: string
  initialHypothesis: string
  promptTrail: PromptPair[]
  rootCause: string
  commitHash: string
  diffUrl: string
  isPublished: boolean
}

const INITIAL_FORM: FormState = {
  title: '',
  bugDescription: '',
  initialHypothesis: '',
  promptTrail: [{ prompt: '', response: '' }],
  rootCause: '',
  commitHash: '',
  diffUrl: '',
  isPublished: false,
}

export default function NewLogPage() {
  const router = useRouter()
  const [form, setForm] = useState<FormState>(INITIAL_FORM)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function updateField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  function updatePromptPair(index: number, field: keyof PromptPair, value: string) {
    setForm((prev) => {
      const updated = [...prev.promptTrail]
      updated[index] = { ...updated[index]!, [field]: value }
      return { ...prev, promptTrail: updated }
    })
  }

  function addPromptPair() {
    setForm((prev) => ({
      ...prev,
      promptTrail: [...prev.promptTrail, { prompt: '', response: '' }],
    }))
  }

  function removePromptPair(index: number) {
    setForm((prev) => ({
      ...prev,
      promptTrail: prev.promptTrail.filter((_, i) => i !== index),
    }))
  }

  async function handleSubmit(publish: boolean) {
    setSubmitting(true)
    setError(null)

    try {
      const res = await fetch('/api/logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: form.title,
          bugDescription: form.bugDescription,
          initialHypothesis: form.initialHypothesis,
          promptTrail: form.promptTrail.filter((p) => p.prompt.trim() && p.response.trim()),
          rootCause: form.rootCause,
          commitHash: form.commitHash.trim() || null,
          diffUrl: form.diffUrl.trim() || null,
          isPublished: publish,
        }),
      })

      const data = (await res.json()) as { logId?: string; error?: string }

      if (!res.ok) {
        setError(data.error ?? 'Failed to save log.')
        return
      }

      router.push('/dashboard/logs')
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-8 md:px-8 md:py-10">
      <div className="mb-8">
        <h1 className="text-text-primary text-2xl font-bold">New Comprehension Log</h1>
        <p className="text-text-secondary mt-1 text-sm">
          Document an AI-assisted debugging session. All 6 fields are required to pass the rubric.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <div className="space-y-8">
        {/* Section 1: Title */}
        <section>
          <label
            htmlFor="log-title"
            className="text-text-primary mb-1.5 block text-sm font-semibold"
          >
            Title{' '}
            <span className="text-red-500" aria-hidden>
              *
            </span>
          </label>
          <p className="text-text-muted mb-2 text-xs">
            The bug or problem name (e.g. &ldquo;N+1 query in product listing page&rdquo;)
          </p>
          <input
            id="log-title"
            type="text"
            value={form.title}
            onChange={(e) => updateField('title', e.target.value)}
            maxLength={150}
            placeholder="Describe the bug or problem you solved"
            className="border-border-default bg-surface-base text-text-primary placeholder:text-text-muted focus:border-brand-500 focus:ring-brand-200 w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2"
            required
          />
        </section>

        {/* Section 2: Bug Description */}
        <section>
          <label
            htmlFor="bug-description"
            className="text-text-primary mb-1.5 block text-sm font-semibold"
          >
            Bug Description{' '}
            <span className="text-red-500" aria-hidden>
              *
            </span>
          </label>
          <p className="text-text-muted mb-2 text-xs">
            What was broken? What symptoms did you observe?
          </p>
          <textarea
            id="bug-description"
            value={form.bugDescription}
            onChange={(e) => updateField('bugDescription', e.target.value)}
            rows={4}
            maxLength={5000}
            placeholder="Describe what was broken and what symptoms you observed (min 20 chars)"
            className="border-border-default bg-surface-base text-text-primary placeholder:text-text-muted focus:border-brand-500 focus:ring-brand-200 w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2"
            required
          />
        </section>

        {/* Section 3: Initial Hypothesis */}
        <section>
          <label
            htmlFor="initial-hypothesis"
            className="text-text-primary mb-1.5 block text-sm font-semibold"
          >
            Initial Hypothesis{' '}
            <span className="text-red-500" aria-hidden>
              *
            </span>
          </label>
          <p className="text-text-muted mb-2 text-xs">
            What did you think was wrong before using AI?
          </p>
          <textarea
            id="initial-hypothesis"
            value={form.initialHypothesis}
            onChange={(e) => updateField('initialHypothesis', e.target.value)}
            rows={3}
            maxLength={5000}
            placeholder="Your initial guess before the AI session (min 20 chars)"
            className="border-border-default bg-surface-base text-text-primary placeholder:text-text-muted focus:border-brand-500 focus:ring-brand-200 w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2"
            required
          />
        </section>

        {/* Section 4: AI Prompt Trail */}
        <section>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-text-primary text-sm font-semibold">
              AI Prompts Used{' '}
              <span className="text-red-500" aria-hidden>
                *
              </span>
            </span>
            <button
              type="button"
              onClick={addPromptPair}
              className="text-brand-600 hover:text-brand-700 flex items-center gap-1 text-xs font-medium"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add prompt
            </button>
          </div>
          <p className="text-text-muted mb-3 text-xs">
            The prompts you sent to the AI and its responses.
          </p>

          <div className="space-y-4">
            {form.promptTrail.map((pair, index) => (
              <div
                key={index}
                className="border-border-default bg-surface-muted rounded-xl border p-4"
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-text-secondary text-xs font-semibold">
                    Prompt {index + 1}
                  </span>
                  {form.promptTrail.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removePromptPair(index)}
                      aria-label={`Remove prompt ${index + 1}`}
                      className="text-text-muted rounded p-0.5 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
                <textarea
                  aria-label={`AI prompt ${index + 1}`}
                  value={pair.prompt}
                  onChange={(e) => updatePromptPair(index, 'prompt', e.target.value)}
                  rows={2}
                  maxLength={5000}
                  placeholder="What you asked the AI…"
                  className="border-border-default bg-surface-base text-text-primary placeholder:text-text-muted focus:border-brand-500 focus:ring-brand-200 mb-3 w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2"
                />
                <textarea
                  aria-label={`AI response ${index + 1}`}
                  value={pair.response}
                  onChange={(e) => updatePromptPair(index, 'response', e.target.value)}
                  rows={3}
                  maxLength={10000}
                  placeholder="What the AI responded…"
                  className="border-border-default bg-surface-base text-text-primary placeholder:text-text-muted focus:border-brand-500 focus:ring-brand-200 w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2"
                />
              </div>
            ))}
          </div>
        </section>

        {/* Section 5: Root Cause */}
        <section>
          <label
            htmlFor="root-cause"
            className="text-text-primary mb-1.5 block text-sm font-semibold"
          >
            Root Cause Explanation{' '}
            <span className="text-red-500" aria-hidden>
              *
            </span>
          </label>
          <p className="text-text-muted mb-2 text-xs">
            In your own words, explain what the actual root cause was (min 50 chars). This is the
            most important field.
          </p>
          <textarea
            id="root-cause"
            value={form.rootCause}
            onChange={(e) => updateField('rootCause', e.target.value)}
            rows={5}
            maxLength={10000}
            placeholder="Explain the root cause in your own words, written after the AI session…"
            className="border-border-default bg-surface-base text-text-primary placeholder:text-text-muted focus:border-brand-500 focus:ring-brand-200 w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2"
            required
          />
        </section>

        {/* Section 6: Git Commit */}
        <section>
          <label
            htmlFor="commit-hash"
            className="text-text-primary mb-1.5 block text-sm font-semibold"
          >
            Git Commit Hash
          </label>
          <p className="text-text-muted mb-2 text-xs">
            Optional but recommended — 7–40 hex chars (e.g. <code>a3f9b2c</code>)
          </p>
          <input
            id="commit-hash"
            type="text"
            value={form.commitHash}
            onChange={(e) => updateField('commitHash', e.target.value)}
            maxLength={40}
            placeholder="e.g. a3f9b2c"
            pattern="[0-9a-fA-F]{7,40}"
            className="border-border-default bg-surface-base text-text-primary placeholder:text-text-muted focus:border-brand-500 focus:ring-brand-200 w-full rounded-lg border px-3 py-2 font-mono text-sm focus:outline-none focus:ring-2"
          />
          <div className="mt-3">
            <label
              htmlFor="diff-url"
              className="text-text-secondary mb-1.5 block text-xs font-medium"
            >
              GitHub Diff URL (optional)
            </label>
            <input
              id="diff-url"
              type="url"
              value={form.diffUrl}
              onChange={(e) => updateField('diffUrl', e.target.value)}
              placeholder="https://github.com/user/repo/commit/abc123"
              className="border-border-default bg-surface-base text-text-primary placeholder:text-text-muted focus:border-brand-500 focus:ring-brand-200 w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2"
            />
          </div>
        </section>
      </div>

      {/* Action buttons */}
      <div className="border-border-default mt-10 flex items-center gap-3 border-t pt-6">
        <button
          type="button"
          onClick={() => void handleSubmit(false)}
          disabled={submitting}
          className="border-border-default text-text-secondary hover:bg-surface-muted flex items-center gap-2 rounded-lg border px-5 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          Save draft
        </button>
        <button
          type="button"
          onClick={() => void handleSubmit(true)}
          disabled={submitting}
          className="bg-brand-600 hover:bg-brand-700 flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          Publish log →
        </button>
        <p className="text-text-muted ml-auto text-xs">
          Publishing runs the rubric scorer. Score ≥ 80 earns Level 5 badge.
        </p>
      </div>
    </div>
  )
}
