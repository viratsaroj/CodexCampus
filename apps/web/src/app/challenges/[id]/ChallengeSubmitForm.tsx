'use client'

import { useState } from 'react'
import { Loader2, Send } from 'lucide-react'

interface ChallengeSubmitFormProps {
  challengeId: string
  challengeTitle: string
}

export function ChallengeSubmitForm({ challengeId, challengeTitle }: ChallengeSubmitFormProps) {
  const [writeup, setWriteup] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit() {
    if (!writeup.trim() || writeup.length < 50) {
      setError('Your defense writeup must be at least 50 characters.')
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const res = await fetch(`/api/challenges/${challengeId}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ writeup }),
      })
      const data = (await res.json()) as { error?: string }
      if (!res.ok) {
        setError(data.error ?? 'Submission failed.')
        return
      }
      setSubmitted(true)
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  if (submitted) {
    return (
      <div role="status" className="rounded-xl border border-green-200 bg-green-50 p-6 text-center">
        <p className="text-sm font-semibold text-green-700">Defense submitted! 🎉</p>
        <p className="mt-1 text-xs text-green-600">
          Your writeup for &ldquo;{challengeTitle}&rdquo; has been recorded. Sandbox execution
          activates in Phase 2.
        </p>
      </div>
    )
  }

  return (
    <div className="border-border-default bg-surface-base rounded-xl border p-6">
      <h2 className="text-text-primary mb-1 text-sm font-semibold">Submit your defense</h2>
      <p className="text-text-muted mb-4 text-xs">
        Explain your diagnosis and fix. The automated sandbox will verify your solution in Phase 2.
      </p>

      {error && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          {error}
        </div>
      )}

      <textarea
        value={writeup}
        onChange={(e) => setWriteup(e.target.value)}
        rows={8}
        maxLength={5000}
        placeholder="Describe what you think the bug is, how you would fix it, and why your approach works…"
        className="border-border-default bg-surface-muted text-text-primary placeholder:text-text-muted focus:border-brand-500 focus:ring-brand-200 mb-4 w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2"
      />

      <div className="flex items-center justify-between gap-4">
        <p className="text-text-muted text-xs">{writeup.length}/5000 chars — min 50 required</p>
        <button
          type="button"
          onClick={() => void handleSubmit()}
          disabled={submitting || writeup.trim().length < 50}
          className="bg-brand-600 hover:bg-brand-700 flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="h-4 w-4" aria-hidden="true" />
          )}
          Submit defense
        </button>
      </div>
    </div>
  )
}
