import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { GitMerge, ExternalLink, Github, Shield } from 'lucide-react'
import { BadgeIcon } from '@/components/ui/BadgeIcon'
import { EmptyState } from '@/components/ui/EmptyState'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'My Projects' }

export default async function ProjectsPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect('/auth/login')

  const { data: projects } = await supabase
    .from('projects')
    .select(
      'id, title, description, repo_url, live_url, tech_stacks, verification_level, live_check_status, created_at',
    )
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  return (
    <div className="px-6 py-8 md:px-8 md:py-10">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text-primary">My Projects</h1>
          <p className="mt-1 text-sm text-text-secondary">
            {projects?.length ?? 0} project{(projects?.length ?? 0) !== 1 ? 's' : ''} in your portfolio
          </p>
        </div>
        <Link
          href="/dashboard/import"
          className="flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
        >
          <GitMerge className="h-4 w-4" aria-hidden="true" />
          Import repo
        </Link>
      </div>

      {!projects || projects.length === 0 ? (
        <EmptyState
          icon={GitMerge}
          title="No projects yet"
          description="Import a GitHub repository to add it to your portfolio."
          action={
            <Link
              href="/dashboard/import"
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              Import from GitHub
            </Link>
          }
        />
      ) : (
        <ul role="list" className="space-y-4">
          {projects.map((project) => (
            <li
              key={project.id}
              className="rounded-xl border border-border-default bg-surface-base p-5"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h2 className="truncate text-sm font-semibold text-text-primary">
                      {project.title}
                    </h2>
                    <BadgeIcon tier={project.verification_level} size="sm" />
                  </div>
                  {project.description && (
                    <p className="mt-1 line-clamp-2 text-xs text-text-secondary">
                      {project.description}
                    </p>
                  )}
                  {project.tech_stacks.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {project.tech_stacks.map((tech) => (
                        <span
                          key={tech}
                          className="rounded-full border border-border-default px-2 py-0.5 text-xs text-text-muted"
                        >
                          {tech}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {project.repo_url && (
                    <a
                      href={project.repo_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`View ${project.title} on GitHub`}
                      className="rounded-md p-1.5 text-text-muted hover:bg-surface-muted hover:text-text-primary"
                    >
                      <Github className="h-4 w-4" aria-hidden="true" />
                    </a>
                  )}
                  {project.live_url && (
                    <a
                      href={project.live_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`View ${project.title} live demo`}
                      className="rounded-md p-1.5 text-text-muted hover:bg-surface-muted hover:text-text-primary"
                    >
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    </a>
                  )}
                  <VerifyButton
                    projectId={project.id}
                    liveUrl={project.live_url}
                    status={project.live_check_status}
                  />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function VerifyButton({
  projectId: _projectId,
  liveUrl,
  status,
}: {
  projectId: string
  liveUrl: string | null
  status: string | null
}) {
  if (!liveUrl) return null

  const statusStyles: Record<string, string> = {
    ok: 'bg-green-50 text-green-700 border-green-200',
    failed: 'bg-red-50 text-red-700 border-red-200',
    pending: 'bg-yellow-50 text-yellow-700 border-yellow-200',
  }

  const label = status === 'ok' ? 'Verified' : status === 'failed' ? 'Failed' : 'Verify URL'

  return (
    <span
      className={`flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium ${statusStyles[status ?? 'pending'] ?? statusStyles['pending']}`}
    >
      <Shield className="h-3 w-3" aria-hidden="true" />
      {label}
    </span>
  )
}
