import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { BadgeIcon } from '@/components/ui/BadgeIcon'
import type { Json } from '@/types/database'

interface LogPageProps {
  params: Promise<{ profileHandle: string; id: string }>
}

interface PromptPair {
  prompt: string
  response: string
}

export async function generateMetadata({ params }: LogPageProps): Promise<Metadata> {
  const { profileHandle: handle, id } = await params
  const supabase = await createClient()
  const { data: logData } = await supabase
    .from('comprehension_logs')
    .select('title')
    .eq('id', id)
    .eq('is_published', true)
    .single()

  const log = logData as { title: string } | null
  if (!log) return { title: 'Log not found' }

  const title = log.title
  return {
    title,
    openGraph: {
      images: [{ url: `/api/og?handle=${handle}&log=${id}`, width: 1200, height: 630 }],
    },
  }
}

export default async function ComprehensionLogPage({ params }: LogPageProps) {
  const { profileHandle: handle, id } = await params
  const supabase = await createClient()

  const { data: profileData } = await supabase
    .from('profiles')
    .select('id, full_name, handle')
    .eq('handle', handle)
    .eq('is_public', true)
    .is('deleted_at', null)
    .single()

  if (!profileData) notFound()
  const profile = profileData as { id: string; full_name: string | null; handle: string }

  const { data: logData } = await supabase
    .from('comprehension_logs')
    .select(
      'id, title, bug_description, initial_hypothesis, prompt_trail, root_cause, commit_hash, diff_url, rubric_score, created_at',
    )
    .eq('id', id)
    .eq('user_id', profile.id)
    .eq('is_published', true)
    .single()

  if (!logData) notFound()
  const log = logData as {
    id: string
    title: string
    bug_description: string
    initial_hypothesis: string
    prompt_trail: Json
    root_cause: string
    commit_hash: string | null
    diff_url: string | null
    rubric_score: number | null
    created_at: string
  }

  const promptTrail = (log.prompt_trail as Json[]) ?? []
  const pairs: PromptPair[] = Array.isArray(promptTrail)
    ? promptTrail.map((p) => ({
        prompt: (p as Record<string, string>)['prompt'] ?? '',
        response: (p as Record<string, string>)['response'] ?? '',
      }))
    : []

  const passesRubric = (log.rubric_score ?? 0) >= 80

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <header className="mb-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Link href={`/@${handle}`} className="text-brand-600 text-sm hover:underline">
            @{handle}
          </Link>
          <span className="text-text-muted" aria-hidden="true">
            ›
          </span>
          <span className="text-text-muted text-sm">Comprehension Log</span>
          {passesRubric && <BadgeIcon tier={5} size="sm" showLabel />}
        </div>
        <h1 className="text-text-primary mb-3 text-3xl font-bold">{log.title}</h1>
        <div className="text-text-muted flex items-center gap-4 text-sm">
          <span>
            by{' '}
            <Link
              href={`/@${handle}`}
              className="text-text-secondary hover:text-text-primary font-medium"
            >
              {profile.full_name ?? handle}
            </Link>
          </span>
          <span aria-hidden="true">·</span>
          <time dateTime={log.created_at}>
            {new Intl.DateTimeFormat('en-US', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            }).format(new Date(log.created_at))}
          </time>
          {log.rubric_score !== null && (
            <>
              <span aria-hidden="true">·</span>
              <span>Rubric: {log.rubric_score}/100</span>
            </>
          )}
        </div>
      </header>

      <div className="space-y-10">
        <LogSection title="Bug Description">
          <p className="text-text-secondary whitespace-pre-wrap text-sm leading-relaxed">
            {log.bug_description}
          </p>
        </LogSection>
        <LogSection title="Initial Hypothesis">
          <p className="text-text-secondary whitespace-pre-wrap text-sm leading-relaxed">
            {log.initial_hypothesis}
          </p>
        </LogSection>
        <LogSection title="AI Prompt Trail">
          <div className="space-y-4">
            {pairs.map((pair, i) => (
              <div key={i} className="border-border-default overflow-hidden rounded-xl border">
                <div className="bg-surface-subtle text-text-muted px-4 py-3 text-xs font-semibold uppercase tracking-wide">
                  Prompt {i + 1}
                </div>
                <div className="bg-brand-950 px-4 py-3">
                  <p className="text-brand-200 whitespace-pre-wrap font-mono text-xs leading-relaxed">
                    {pair.prompt}
                  </p>
                </div>
                <div className="bg-surface-subtle text-text-muted px-4 py-3 text-xs font-semibold uppercase tracking-wide">
                  Response
                </div>
                <div className="px-4 py-3">
                  <p className="text-text-secondary whitespace-pre-wrap text-sm leading-relaxed">
                    {pair.response}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </LogSection>
        <LogSection title="Root Cause Explanation">
          <p className="text-text-secondary whitespace-pre-wrap text-sm leading-relaxed">
            {log.root_cause}
          </p>
        </LogSection>
        {log.commit_hash && (
          <LogSection title="Proof of Fix">
            <div className="flex items-center gap-3">
              <code className="bg-surface-muted text-text-primary rounded-md px-3 py-1.5 font-mono text-sm">
                {log.commit_hash}
              </code>
              {log.diff_url && (
                <a
                  href={log.diff_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-brand-600 text-sm hover:underline"
                >
                  View diff on GitHub →
                </a>
              )}
            </div>
          </LogSection>
        )}
      </div>
    </main>
  )
}

function LogSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`section-${title.toLowerCase().replace(/\s/g, '-')}`}>
      <h2
        id={`section-${title.toLowerCase().replace(/\s/g, '-')}`}
        className="text-text-muted mb-3 text-sm font-semibold uppercase tracking-wide"
      >
        {title}
      </h2>
      {children}
    </section>
  )
}
