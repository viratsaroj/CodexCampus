import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { createClient } from '@/lib/supabase/server'
import { ProfileHeader } from '@/components/profile/ProfileHeader'
import { ProjectCard } from '@/components/profile/ProjectCard'
import { EmptyState } from '@/components/ui/EmptyState'
import { FolderGit2 } from 'lucide-react'

interface PublicProfilePageProps {
  params: Promise<{ profileHandle: string }>
}

export async function generateMetadata({ params }: PublicProfilePageProps): Promise<Metadata> {
  const { profileHandle: handle } = await params
  const supabase = await createClient()

  const { data: profileData } = await supabase
    .from('profiles')
    .select('full_name, bio, avatar_url')
    .eq('handle', handle)
    .eq('is_public', true)
    .is('deleted_at', null)
    .single()

  const profile = profileData as {
    full_name: string | null
    bio: string | null
    avatar_url: string | null
  } | null
  if (!profile) return { title: 'Profile not found' }

  return {
    title: `${profile.full_name ?? handle} (@${handle})`,
    description: profile.bio ?? `View ${handle}'s verified developer portfolio on CodexCampus.`,
    openGraph: {
      title: `${profile.full_name ?? handle} — CodexCampus`,
      description: profile.bio ?? `Verified developer portfolio`,
      images: [{ url: `/api/og?handle=${handle}`, width: 1200, height: 630 }],
    },
    twitter: {
      card: 'summary_large_image',
      images: [`/api/og?handle=${handle}`],
    },
  }
}

export default async function PublicProfilePage({ params }: PublicProfilePageProps) {
  const { profileHandle: handle } = await params

  if (!/^[a-z0-9][a-z0-9\-]{0,38}[a-z0-9]$/.test(handle) && !/^[a-z0-9]{1,2}$/.test(handle)) {
    notFound()
  }

  const supabase = await createClient()

  const { data: profileData } = await supabase
    .from('profiles')
    .select('id, handle, full_name, bio, avatar_url, university, grad_year, country')
    .eq('handle', handle)
    .eq('is_public', true)
    .is('deleted_at', null)
    .single()

  if (!profileData) notFound()
  const profile = profileData as {
    id: string
    handle: string
    full_name: string | null
    bio: string | null
    avatar_url: string | null
    university: string | null
    grad_year: number | null
    country: string | null
  }

  const [projectsResult, badgesResult] = await Promise.all([
    supabase
      .from('projects')
      .select('id, title, description, tech_stacks, repo_url, live_url, verification_level')
      .eq('user_id', profile.id)
      .order('verification_level', { ascending: false }),
    supabase.from('user_badges').select('verification_tier').eq('user_id', profile.id),
  ])

  type ProjectRow = {
    id: string
    title: string
    description: string | null
    tech_stacks: string[]
    repo_url: string | null
    live_url: string | null
    verification_level: number
  }
  type BadgeRow = { verification_tier: number }
  const projects = (projectsResult.data ?? []) as ProjectRow[]
  const earnedTiers = [
    ...new Set(((badgesResult.data ?? []) as BadgeRow[]).map((b) => b.verification_tier)),
  ]

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <a
        href="#projects"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:shadow-lg"
      >
        Skip to projects
      </a>

      <ProfileHeader
        handle={profile.handle}
        fullName={profile.full_name}
        bio={profile.bio}
        avatarUrl={profile.avatar_url}
        university={profile.university}
        gradYear={profile.grad_year}
        country={profile.country}
        earnedBadgeTiers={earnedTiers}
      />

      <section aria-labelledby="projects-heading" className="mt-10" id="projects">
        <h2
          id="projects-heading"
          className="text-text-muted mb-4 text-sm font-semibold uppercase tracking-wide"
        >
          Projects · {projects.length}
        </h2>

        {projects.length === 0 ? (
          <EmptyState
            icon={FolderGit2}
            title="No public projects yet"
            description={`${profile.full_name ?? handle} hasn't published any projects yet.`}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <ProjectCard
                key={project.id}
                title={project.title}
                description={project.description}
                techStacks={project.tech_stacks}
                repoUrl={project.repo_url}
                liveUrl={project.live_url}
                verificationLevel={project.verification_level}
              />
            ))}
          </div>
        )}
      </section>
    </main>
  )
}
