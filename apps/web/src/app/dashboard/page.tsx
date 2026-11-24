import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { FolderGit2, BookOpen, GitMerge, ChevronRight, Award } from 'lucide-react'
import { BadgeIcon } from '@/components/ui/BadgeIcon'
import { EmptyState } from '@/components/ui/EmptyState'
import type { Metadata } from 'next'

export const metadata: Metadata = { title: 'Dashboard' }

export default async function DashboardPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect('/auth/login')

  // Fetch stats in parallel
  const [profileResult, projectsResult, logsResult, badgesResult] = await Promise.all([
    supabase.from('profiles').select('handle, full_name').eq('id', user.id).single(),
    supabase.from('projects').select('id, verification_level').eq('user_id', user.id),
    supabase
      .from('comprehension_logs')
      .select('id')
      .eq('user_id', user.id)
      .eq('is_published', true),
    supabase
      .from('user_badges')
      .select('verification_tier')
      .eq('user_id', user.id)
      .order('verification_tier', { ascending: false }),
  ])

  const profile = profileResult.data
  const projects = projectsResult.data ?? []
  const logs = logsResult.data ?? []
  const badges = badgesResult.data ?? []

  const highestTier = badges[0]?.verification_tier ?? 0
  const earnedTiers = badges.map((b) => b.verification_tier)

  const stats = [
    {
      label: 'Projects',
      value: projects.length,
      href: '/dashboard/projects',
      icon: FolderGit2,
      color: 'text-brand-600',
      bg: 'bg-brand-50',
    },
    {
      label: 'Published Logs',
      value: logs.length,
      href: '/dashboard/logs',
      icon: BookOpen,
      color: 'text-green-600',
      bg: 'bg-green-50',
    },
    {
      label: 'Highest Badge',
      value: `Level ${highestTier}`,
      href: '/verify',
      icon: Award,
      color: 'text-yellow-600',
      bg: 'bg-yellow-50',
    },
  ]

  return (
    <div className="px-6 py-8 md:px-8 md:py-10">
      {/* Page header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-text-primary">
          Welcome back{profile?.full_name ? `, ${profile.full_name.split(' ')[0]}` : ''}
        </h1>
        <p className="mt-1 text-sm text-text-secondary">
          Here&apos;s a summary of your verified developer portfolio.
        </p>
      </div>

      {/* Stats grid */}
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        {stats.map((stat) => {
          const Icon = stat.icon
          return (
            <Link
              key={stat.label}
              href={stat.href}
              className="group flex items-center gap-4 rounded-xl border border-border-default bg-surface-base p-5 transition-shadow hover:shadow-card"
            >
              <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${stat.bg}`}>
                <Icon className={`h-5 w-5 ${stat.color}`} aria-hidden="true" />
              </div>
              <div className="flex-1">
                <p className="text-xs font-medium text-text-muted">{stat.label}</p>
                <p className="text-xl font-bold text-text-primary">{stat.value}</p>
              </div>
              <ChevronRight
                className="h-4 w-4 text-text-muted transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          )
        })}
      </div>

      {/* Verification progress */}
      <div className="mb-8 rounded-xl border border-border-default bg-surface-base p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-text-primary">Verification Progress</h2>
          <Link href="/verify" className="text-xs text-brand-600 hover:underline">
            What does each level mean? →
          </Link>
        </div>

        {/* Level pills */}
        <div className="flex flex-wrap items-center gap-3">
          {[0, 1, 2, 3, 4, 5].map((level) => {
            const earned = earnedTiers.includes(level)
            return (
              <div key={level} className="flex flex-col items-center gap-1">
                <BadgeIcon tier={level} size="lg" />
                <span className={`text-xs ${earned ? 'font-semibold text-text-primary' : 'text-text-muted'}`}>
                  {earned ? '✓' : '·'}
                </span>
              </div>
            )
          })}
        </div>

        {/* Progress bar */}
        <div className="mt-4">
          <div className="mb-1 flex justify-between text-xs text-text-muted">
            <span>Level {highestTier} of 5</span>
            <span>{Math.round((highestTier / 5) * 100)}% complete</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
            <div
              className="h-full rounded-full bg-brand-500 transition-all"
              style={{ width: `${(highestTier / 5) * 100}%` }}
              role="progressbar"
              aria-valuenow={highestTier}
              aria-valuemin={0}
              aria-valuemax={5}
              aria-label={`Verification level ${highestTier} of 5`}
            />
          </div>
        </div>
      </div>

      {/* Quick actions */}
      <div>
        <h2 className="mb-3 text-sm font-semibold text-text-primary">Quick Actions</h2>
        {projects.length === 0 ? (
          <EmptyState
            icon={GitMerge}
            title="Import your first project"
            description="Connect your GitHub account and import a repository to get started."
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
          <div className="grid gap-3 sm:grid-cols-2">
            <Link
              href="/dashboard/import"
              className="flex items-center gap-3 rounded-xl border border-border-default p-4 text-sm transition-colors hover:bg-surface-subtle"
            >
              <GitMerge className="h-5 w-5 text-brand-600" aria-hidden="true" />
              <div>
                <p className="font-medium text-text-primary">Import from GitHub</p>
                <p className="text-xs text-text-muted">Add more projects to your portfolio</p>
              </div>
            </Link>
            <Link
              href="/dashboard/logs/new"
              className="flex items-center gap-3 rounded-xl border border-border-default p-4 text-sm transition-colors hover:bg-surface-subtle"
            >
              <BookOpen className="h-5 w-5 text-green-600" aria-hidden="true" />
              <div>
                <p className="font-medium text-text-primary">New Comprehension Log</p>
                <p className="text-xs text-text-muted">Document an AI-assisted debugging session</p>
              </div>
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}
