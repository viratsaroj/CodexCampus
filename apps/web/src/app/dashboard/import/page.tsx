'use client'

import { useState, useEffect } from 'react'
import { GitMerge, Github, Star, ExternalLink, Loader2, AlertCircle } from 'lucide-react'

// Client Component — interactive repo browser and import handler.

interface GithubRepo {
  id: number
  name: string
  full_name: string
  description: string | null
  html_url: string
  homepage: string | null
  stargazers_count: number
  topics: string[]
}

export default function ImportPage() {
  const [repos, setRepos] = useState<GithubRepo[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [importing, setImporting] = useState<number | null>(null)
  const [imported, setImported] = useState<Set<number>>(new Set())
  const [importErrors, setImportErrors] = useState<Record<number, string>>({})

  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoading(true)
      setError(null)
      try {
        const res = await fetch('/api/github/repos')
        if (cancelled) return
        if (!res.ok) {
          const data = (await res.json()) as { error?: string }
          if (!cancelled) setError(data.error ?? 'Failed to load repositories.')
          return
        }
        const data = (await res.json()) as { repos: GithubRepo[] }
        if (!cancelled) setRepos(data.repos)
      } catch {
        if (!cancelled) setError('Could not connect to GitHub. Please try again.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [])

  async function handleImport(repo: GithubRepo) {
    setImporting(repo.id)
    setImportErrors((prev) => {
      const next = { ...prev }
      delete next[repo.id]
      return next
    })
    try {
      const res = await fetch('/api/github/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          repoId: repo.id,
          repoName: repo.name,
          fullName: repo.full_name,
          description: repo.description,
          repoUrl: repo.html_url,
          liveUrl: repo.homepage ?? null,
          topics: repo.topics,
        }),
      })
      if (!res.ok) {
        const data = (await res.json()) as { error?: string }
        setImportErrors((prev) => ({ ...prev, [repo.id]: data.error ?? 'Import failed.' }))
        return
      }
      setImported((prev) => new Set(prev).add(repo.id))
    } catch {
      setImportErrors((prev) => ({ ...prev, [repo.id]: 'Network error. Please retry.' }))
    } finally {
      setImporting(null)
    }
  }

  return (
    <div className="px-6 py-8 md:px-8 md:py-10">
      <div className="mb-6">
        <h1 className="text-text-primary text-2xl font-bold">Import from GitHub</h1>
        <p className="text-text-secondary mt-1 text-sm">
          Select repositories to add to your portfolio. Stack detection runs automatically.
        </p>
      </div>

      {loading && (
        <div className="text-text-muted flex items-center gap-3 py-12 text-sm">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          Loading your GitHub repositories…
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-medium">Could not load repositories</p>
            <p className="mt-0.5">{error}</p>
            <p className="mt-1 text-xs text-red-600">
              Make sure you signed in with GitHub OAuth to access your repositories.
            </p>
          </div>
        </div>
      )}

      {!loading && !error && repos.length === 0 && (
        <div className="border-border-default bg-surface-base text-text-muted rounded-xl border py-12 text-center text-sm">
          No public repositories found on your GitHub account.
        </div>
      )}

      {repos.length > 0 && (
        <ul role="list" className="space-y-3">
          {repos.map((repo) => {
            const isImporting = importing === repo.id
            const isImported = imported.has(repo.id)
            const importError = importErrors[repo.id]

            return (
              <li
                key={repo.id}
                className="border-border-default bg-surface-base flex items-start justify-between gap-4 rounded-xl border p-5"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Github className="text-text-muted h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="text-text-primary truncate text-sm font-semibold">
                      {repo.name}
                    </span>
                    {repo.stargazers_count > 0 && (
                      <span className="text-text-muted flex items-center gap-0.5 text-xs">
                        <Star className="h-3 w-3" aria-hidden="true" />
                        {repo.stargazers_count}
                      </span>
                    )}
                  </div>
                  {repo.description && (
                    <p className="text-text-secondary mt-1 line-clamp-2 text-xs">
                      {repo.description}
                    </p>
                  )}
                  {repo.topics.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {repo.topics.slice(0, 5).map((t) => (
                        <span
                          key={t}
                          className="border-border-default text-text-muted rounded-full border px-2 py-0.5 text-xs"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                  {importError && <p className="mt-2 text-xs text-red-600">{importError}</p>}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {repo.homepage && (
                    <a
                      href={repo.homepage}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${repo.name} live demo`}
                      className="text-text-muted hover:bg-surface-muted rounded-md p-1.5"
                    >
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    </a>
                  )}

                  {isImported ? (
                    <span className="rounded-lg bg-green-50 px-3 py-1.5 text-xs font-medium text-green-700">
                      Imported ✓
                    </span>
                  ) : (
                    <button
                      onClick={() => void handleImport(repo)}
                      disabled={isImporting}
                      className="bg-brand-600 hover:bg-brand-700 flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isImporting ? (
                        <>
                          <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                          Importing…
                        </>
                      ) : (
                        <>
                          <GitMerge className="h-3 w-3" aria-hidden="true" />
                          Import
                        </>
                      )}
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
