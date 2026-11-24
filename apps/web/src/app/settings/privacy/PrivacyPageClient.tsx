'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, AlertCircle, Download, Trash2 } from 'lucide-react'

interface PrivacySettings {
  isPublic: boolean
  isRecruiterVisible: boolean
}

interface PrivacyPageClientProps {
  initial: PrivacySettings
}

function Toggle({
  id,
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  id: string
  checked: boolean
  onChange: (v: boolean) => void
  label: string
  description: string
  disabled?: boolean
}) {
  return (
    <div className="flex items-start gap-4">
      <button
        id={id}
        role="switch"
        aria-checked={checked}
        onClick={() => !disabled && onChange(!checked)}
        disabled={disabled}
        className={`focus:ring-brand-500 relative mt-0.5 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${
          checked ? 'bg-brand-600' : 'bg-surface-muted'
        }`}
        aria-label={label}
      >
        <span
          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
      <div>
        <label htmlFor={id} className="text-text-primary text-sm font-semibold">
          {label}
        </label>
        <p className="text-text-muted mt-0.5 text-xs">{description}</p>
      </div>
    </div>
  )
}

export function PrivacyPageClient({ initial }: PrivacyPageClientProps) {
  const router = useRouter()
  const [settings, setSettings] = useState(initial)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const [showRecruiterConfirm, setShowRecruiterConfirm] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [deleteInput, setDeleteInput] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)

  async function saveSettings(next: PrivacySettings) {
    setSaving(true)
    setSaveError(null)
    setSaved(false)
    try {
      const res = await fetch('/api/profile/privacy', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          isPublic: next.isPublic,
          isRecruiterVisible: next.isRecruiterVisible,
        }),
      })
      if (!res.ok) {
        const data = (await res.json()) as { error?: string }
        setSaveError(data.error ?? 'Failed to save.')
        return
      }
      setSettings(next)
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    } catch {
      setSaveError('Network error. Please retry.')
    } finally {
      setSaving(false)
    }
  }

  function handlePublicToggle(v: boolean) {
    void saveSettings({ ...settings, isPublic: v })
  }

  function handleRecruiterRequest(v: boolean) {
    if (v && !settings.isRecruiterVisible) {
      setShowRecruiterConfirm(true)
    } else {
      void saveSettings({ ...settings, isRecruiterVisible: v })
    }
  }

  function confirmRecruiter() {
    setShowRecruiterConfirm(false)
    void saveSettings({ ...settings, isRecruiterVisible: true })
  }

  async function handleExport() {
    setExporting(true)
    try {
      const res = await fetch('/api/export')
      if (!res.ok) return
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'codexcampus-data.json'
      a.click()
      URL.revokeObjectURL(url)
    } finally {
      setExporting(false)
    }
  }

  async function handleDelete() {
    if (deleteInput !== 'DELETE') return
    setDeleting(true)
    setDeleteError(null)
    try {
      const res = await fetch('/api/account', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmation: 'DELETE' }),
      })
      if (!res.ok) {
        const data = (await res.json()) as { error?: string }
        setDeleteError(data.error ?? 'Failed to delete account.')
        return
      }
      router.push('/')
    } catch {
      setDeleteError('Network error. Please retry.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-6 py-8 md:px-8 md:py-10">
      <div className="mb-8">
        <h1 className="text-text-primary text-2xl font-bold">Privacy</h1>
        <p className="text-text-secondary mt-1 text-sm">
          Control who can see your portfolio and manage your data.
        </p>
      </div>

      {saveError && (
        <div
          role="alert"
          className="mb-6 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          {saveError}
        </div>
      )}
      {saved && (
        <div
          role="status"
          className="mb-6 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
        >
          Privacy settings saved.
        </div>
      )}

      {/* Tier 1: Public Portfolio */}
      <section className="border-border-default bg-surface-base mb-6 rounded-xl border p-6">
        <h2 className="text-text-primary mb-4 text-sm font-semibold">Tier 1 — Public Portfolio</h2>
        <Toggle
          id="is-public"
          checked={settings.isPublic}
          onChange={handlePublicToggle}
          label="Public portfolio"
          description="When on, anyone can view your profile at codexcampus.com/@handle. When off, your profile returns a 404 to visitors."
          disabled={saving}
        />
        {saving && (
          <p className="text-text-muted mt-3 flex items-center gap-1.5 text-xs">
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> Saving…
          </p>
        )}
      </section>

      {/* Tier 2: Recruiter Discoverability */}
      <section className="border-border-default bg-surface-base mb-6 rounded-xl border p-6">
        <h2 className="text-text-primary mb-4 text-sm font-semibold">
          Tier 2 — Recruiter Discoverability
        </h2>
        <Toggle
          id="is-recruiter-visible"
          checked={settings.isRecruiterVisible}
          onChange={handleRecruiterRequest}
          label="Recruiter discoverability"
          description="When on, your profile may appear in recruiter search results. Off by default — requires explicit opt-in."
          disabled={saving}
        />
      </section>

      {/* Data Export */}
      <section className="border-border-default bg-surface-base mb-6 rounded-xl border p-6">
        <h2 className="text-text-primary mb-1 text-sm font-semibold">Export your data</h2>
        <p className="text-text-muted mb-4 text-xs">
          Download a JSON archive of your profile, projects, and comprehension logs (GDPR/CCPA right
          to portability).
        </p>
        <button
          type="button"
          onClick={() => void handleExport()}
          disabled={exporting}
          className="border-border-default text-text-secondary hover:bg-surface-muted flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium disabled:opacity-60"
        >
          {exporting ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Download className="h-4 w-4" aria-hidden="true" />
          )}
          Download my data
        </button>
      </section>

      {/* Account Deletion */}
      <section className="rounded-xl border border-red-200 bg-red-50 p-6">
        <h2 className="mb-1 text-sm font-semibold text-red-800">Delete account</h2>
        <p className="mb-4 text-xs text-red-700">
          Permanently deletes your account and all data after a 48-hour recovery window. This action
          cannot be undone.
        </p>
        <button
          type="button"
          onClick={() => setShowDeleteConfirm(true)}
          className="flex items-center gap-2 rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          Delete my account
        </button>
      </section>

      {/* Recruiter confirm modal */}
      {showRecruiterConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="recruiter-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3
              id="recruiter-dialog-title"
              className="text-text-primary mb-2 text-base font-semibold"
            >
              Enable recruiter discoverability?
            </h3>
            <p className="text-text-secondary mb-6 text-sm">
              Your profile may appear in recruiter search results. You can turn this off at any
              time.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowRecruiterConfirm(false)}
                className="border-border-default text-text-secondary hover:bg-surface-muted rounded-lg border px-4 py-2 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                onClick={confirmRecruiter}
                className="bg-brand-600 hover:bg-brand-700 rounded-lg px-4 py-2 text-sm font-semibold text-white"
              >
                Enable
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirm modal */}
      {showDeleteConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 id="delete-dialog-title" className="mb-2 text-base font-semibold text-red-700">
              Delete your account?
            </h3>
            <p className="text-text-secondary mb-4 text-sm">
              Type <strong>DELETE</strong> to confirm. Your data will be permanently deleted after
              48 hours.
            </p>
            <input
              type="text"
              value={deleteInput}
              onChange={(e) => setDeleteInput(e.target.value)}
              placeholder="Type DELETE"
              aria-label="Type DELETE to confirm account deletion"
              className="border-border-default text-text-primary mb-4 w-full rounded-lg border px-3 py-2 font-mono text-sm focus:border-red-400 focus:outline-none"
            />
            {deleteError && <p className="mb-3 text-xs text-red-600">{deleteError}</p>}
            <div className="flex justify-end gap-3">
              <button
                onClick={() => {
                  setShowDeleteConfirm(false)
                  setDeleteInput('')
                }}
                className="border-border-default text-text-secondary hover:bg-surface-muted rounded-lg border px-4 py-2 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                onClick={() => void handleDelete()}
                disabled={deleteInput !== 'DELETE' || deleting}
                className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {deleting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                Delete account
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
