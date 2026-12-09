// ================================================================
// CodexCampus — Project Detail Page  /project/[id]
// Server Component: fetches project on the server, generates metadata,
// hands off interactive parts to ProjectDetailClient.
// ================================================================
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { ProjectDetailClient } from '@/components/features/ProjectDetailClient';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5000';
const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://codexcampus.vercel.app';

interface Props {
  params: Promise<{ id: string }>;
}

/** Returns the project, `null` for a true 404, or `'unauthorized'` for 401/403. */
async function fetchProject(id: string, cookieHeader: string): Promise<ProjectDetail | null | 'unauthorized'> {
  try {
    const res = await fetch(`${API_URL}/api/projects/${id}`, {
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookieHeader,
      },
      cache: 'no-store',
    });
    if (res.status === 401 || res.status === 403) return 'unauthorized';
    if (res.status === 404) return null;
    if (!res.ok) return null;
    const data = await res.json() as { project: ProjectDetail };
    return data.project ?? null;
  } catch {
    return null;
  }
}

// ── Type (matches backend GET /:id response) ──────────────────────────────────
export interface GroupMember {
  email: string;
  user_id: number | null;
  full_name: string | null;
  is_verified?: boolean;
  verification_type?: 'blue' | 'gold' | null;
}

export interface ProjectDetail {
  id: number;
  title: string;
  description?: string;
  core_problem?: string;
  what_works?: string;
  known_bugs?: string;
  status?: string;
  live_link?: string;
  doc_url?: string;
  is_group_project?: boolean;
  lead_author_id?: number;
  created_at?: string;
  author_name?: string;
  college_name?: string;
  author_branch?: string;
  author_grad_year?: number;
  tech_stacks?: string[];
  evaluation_group_id?: number | null;
  group_faculty_id?: number | null;
  group_members?: GroupMember[];
  marks?: number | null;
  max_marks?: number | null;
  faculty_remarks?: string | null;
  marks_faculty_name?: string | null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const cookieStore = await cookies();
  const cookieHeader = cookieStore.toString();
  const project = await fetchProject(id, cookieHeader);

  if (!project || project === 'unauthorized') return { title: 'Project Not Found — CodexCampus' };

  const title = `${project.title} — CodexCampus`;
  const description =
    project.description?.slice(0, 160) ??
    `Explore the project "${project.title}" on CodexCampus.`;

  return {
    title,
    description,
    alternates: { canonical: `${APP_URL}/project/${id}` },
    openGraph: {
      title,
      description,
      url: `${APP_URL}/project/${id}`,
      type: 'website',
      images: [{ url: '/og-default.png', width: 1200, height: 630, alt: project.title }],
    },
    twitter: { card: 'summary_large_image', title, description },
  };
}

export default async function ProjectDetailPage({ params }: Props) {
  const { id } = await params;
  const cookieStore = await cookies();
  const cookieHeader = cookieStore.toString();
  const project = await fetchProject(id, cookieHeader);

  if (project === 'unauthorized') redirect(`/?auth=1&next=/project/${id}`);
  if (!project) notFound();

  return <ProjectDetailClient project={project} />;
}
