import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Github, FlaskConical } from 'lucide-react'
import { ChallengeSubmitForm } from './ChallengeSubmitForm'
import type { Metadata } from 'next'

interface ChallengePageProps {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: ChallengePageProps): Promise<Metadata> {
  const { id } = await params
  const supabase = await createClient()
  const { data } = await supabase
    .from('challenges')
    .select('title')
    .eq('id', id)
    .eq('is_active', true)
    .single()
  return { title: data?.title ?? 'Challenge' }
}

export default async function ChallengePage({ params }: ChallengePageProps) {
  const { id } = await params
  const supabase = await createClient()

  const { data: challenge } = await supabase
    .from('challenges')
    .select('id, title, description, difficulty, tech_stack, repo_url, test_suite_url')
    .eq('id', id)
    .eq('is_active', true)
    .single()

  if (!challenge) notFound()

  const difficultyStyles: Record<string, string> = {
    easy: 'bg-green-50 text-green-700',
    medium: 'bg-yellow-50 text-yellow-700',
    hard: 'bg-red-50 text-red-700',
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      {/* Back link */}
      <Link
        href="/challenges"
        className="text-text-muted hover:text-text-primary mb-6 inline-flex items-center gap-1.5 text-sm"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        All challenges
      </Link>

      {/* Header */}
      <div className="mb-8">
        <div className="mb-3 flex items-center gap-3">
          <h1 className="text-text-primary text-2xl font-bold">{challenge.title}</h1>
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${difficultyStyles[challenge.difficulty] ?? ''}`}
          >
            {challenge.difficulty}
          </span>
        </div>

        {challenge.tech_stack.length > 0 && (
          <div className="mb-4 flex flex-wrap gap-1.5">
            {challenge.tech_stack.map((tech: string) => (
              <span
                key={tech}
                className="border-border-default text-text-muted rounded-full border px-2 py-0.5 text-xs"
              >
                {tech}
              </span>
            ))}
          </div>
        )}

        <div className="flex gap-3">
          {challenge.repo_url && (
            <a
              href={challenge.repo_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand-600 hover:text-brand-700 flex items-center gap-1.5 text-sm"
            >
              <Github className="h-4 w-4" aria-hidden="true" />
              View broken repo
            </a>
          )}
        </div>
      </div>

      {/* Description */}
      <section className="border-border-default bg-surface-base mb-8 rounded-xl border p-6">
        <h2 className="text-text-primary mb-3 text-sm font-semibold">Challenge description</h2>
        <div className="prose prose-sm text-text-secondary max-w-none">
          <p className="whitespace-pre-wrap text-sm leading-relaxed">{challenge.description}</p>
        </div>
      </section>

      {/* Phase 2 notice */}
      <div className="border-brand-100 bg-brand-50 mb-8 flex items-start gap-3 rounded-xl border p-4">
        <FlaskConical className="text-brand-600 mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p className="text-brand-700 text-sm">
          <span className="font-semibold">Sandbox execution activates in Phase 2.</span> In Phase 1,
          submit your defense writeup to record your attempt. Level 4 badge is awarded when your
          solution passes automated tests in Phase 2.
        </p>
      </div>

      {/* Submission form */}
      <ChallengeSubmitForm challengeId={challenge.id} challengeTitle={challenge.title} />
    </main>
  )
}
