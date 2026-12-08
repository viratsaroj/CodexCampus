// ================================================================
// CodexCampus — Shared TypeScript Types
// ================================================================

export type UserRole = 'student' | 'faculty' | 'superadmin';

export interface User {
  id: number;
  full_name?: string;
  email: string;
  role: UserRole;
  college_name?: string;
  course?: string;
  branch?: string;
  grad_year?: number;
  mobile?: string;
  profile_photo?: string;
  is_verified?: boolean;
  verification_type?: 'blue' | 'gold' | null;
  qualifications?: string;
  specialisations?: string;
  faculty_bio?: string;
  office_hours?: string;
  linkedin_url?: string;
  departments?: string[];
}

export type PostType =
  | 'project'
  | 'hq_post'
  | 'announcement'
  | 'notice'
  | 'problem_statement'
  | 'hackathon';

export interface Project {
  id: number;
  title: string;
  description?: string;
  core_problem?: string;
  what_works?: string;
  known_bugs?: string;
  status?: 'Handover Ready' | 'Need Maintainers' | 'Active FYP' | string;
  live_link?: string;
  doc_url?: string;
  is_group_project?: boolean;
  lead_author_id?: number;
  created_at?: string;
  // joined author info
  author_name?: string;
  college_name?: string;
  author_branch?: string;
  author_grad_year?: number;
  tech_stacks?: string[];
  // admin/HQ post fields
  is_hq_post?: boolean;
  is_problem_stmt?: boolean;
  post_type?: PostType;
  skills_required?: string;
  roles_needed?: string;
  stipend_amount?: string;
  duration?: string;
  acknowledged?: boolean;
  expires_at?: string | null;
}

export interface BlogPost {
  slug: string;
  title: string;
  description: string;
  publishedAt: string;
  updatedAt?: string;
  author: string;
  category: string;
  tags: string[];
  keywords: string[];
  image?: string;
  imageAlt?: string;
  readingTime: number;
  featured?: boolean;
  content: string;
}
