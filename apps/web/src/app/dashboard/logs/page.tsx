import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { BookOpen, Plus } from 'lucide-react'
import { EmptyState } from '@/components/ui/EmptyState'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Comprehension Logs' }

export default async function LogsPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect('/auth/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('handle')
    .eq('id', user.id)
    .single()

  const { data: logs } = await supabase
    .from('comprehension_logs')
    .select('id, title, is_published, rubric_score, created_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  return (
    <div className="px-6 py-8 md:px-8 md:py-10">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">Comprehension Logs</h1>
          <p className="mt-1 text-sm text-text-secondary">
            Document your AI-assisted debugging sessions to earn verification badges.
          </p>
        </div>
        <Link
          href="/dashboard/logs/new"
          className="flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          New log
        </Link>
      </div>

      {!logs || logs.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No comprehension logs yet"
          description="Document an AI-assisted debugging session to earn your Level 5 badge."
          action={
            <Link
              href="/dashboard/logs/new"
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              Write your first log
            </Link>
          }
        />
      ) : (
        <ul role="list" className="space-y-3">
          {logs.map((log) => (
            <li key={log.id}>
              <Link
                href={`/@${profile?.handle ?? ''}/logs/${log.id}`}
                className="flex items-center justify-between gap-4 rounded-xl border border-border-default bg-surface-base p-5 transition-shadow hover:shadow-card"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-text-primary">{log.title}</p>
                  <p className="mt-0.5 text-xs text-text-muted">
                    {new Date(log.created_at).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {log.rubric_score !== null && (
                    <span className="rounded-full bg-surface-muted px-2 py-0.5 text-xs text-text-muted">
                      Score: {log.rubric_score}/100
                    </span>
                  )}
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      log.is_published
                        ? 'bg-green-50 text-green-700'
                        : 'bg-surface-muted text-text-muted'
                    }`}
                  >
                    {log.is_published ? 'Published' : 'Draft'}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
