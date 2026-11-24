import { createClient } from '@/lib/supabase/server'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Challenges' }

export default async function ChallengesPage() {
  const supabase = await createClient()

  const { data: challenges } = await supabase
    .from('challenges')
    .select('id, title, description, difficulty, tech_stack')
    .eq('is_active', true)
    .order('difficulty')

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="mb-8">
        <h1 className="text-text-primary text-2xl font-bold">Comprehension Challenges</h1>
        <p className="text-text-secondary mt-2 text-sm">
          Debug real broken code, explain the root cause, and earn a Level 4 badge.{' '}
          <span className="text-brand-600 font-medium">
            Sandbox execution activates in Phase 2.
          </span>
        </p>
      </div>

      {!challenges || challenges.length === 0 ? (
        <p className="text-text-muted text-sm">No challenges available yet.</p>
      ) : (
        <ul role="list" className="space-y-4">
          {challenges.map((c) => (
            <li key={c.id}>
              <a
                href={`/challenges/${c.id}`}
                className="border-border-default hover:shadow-card block rounded-xl border p-5 transition-shadow"
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-text-primary text-sm font-semibold">{c.title}</h2>
                  <DifficultyBadge difficulty={c.difficulty} />
                </div>
                <p className="text-text-secondary mt-2 line-clamp-2 text-xs">{c.description}</p>
                {c.tech_stack.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {c.tech_stack.map((tech: string) => (
                      <span
                        key={tech}
                        className="border-border-default text-text-muted rounded-full border px-2 py-0.5 text-xs"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                )}
              </a>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}

function DifficultyBadge({ difficulty }: { difficulty: string }) {
  const styles: Record<string, string> = {
    easy: 'bg-green-50 text-green-700',
    medium: 'bg-yellow-50 text-yellow-700',
    hard: 'bg-red-50 text-red-700',
  }
  return (
    <span
      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${styles[difficulty] ?? ''}`}
    >
      {difficulty}
    </span>
  )
}
