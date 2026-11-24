-- =============================================================
-- CodexCampus — Initial Schema Migration
-- Migration: 0001_initial_schema.sql
-- Apply with: supabase db reset
-- =============================================================

-- ---- Enable required extensions ----
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ---- Updated-at trigger function (reused by all tables) ----
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$;

-- =============================================================
-- TABLE: profiles
-- One row per auth.users row. Auto-created via trigger on signup.
-- =============================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id              UUID        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  handle          TEXT        NOT NULL UNIQUE,
  full_name       TEXT,
  bio             TEXT        CHECK (char_length(bio) <= 500),
  avatar_url      TEXT,
  university      TEXT,
  grad_year       SMALLINT    CHECK (grad_year BETWEEN 1950 AND 2040),
  country         CHAR(2),    -- ISO 3166-1 alpha-2
  is_public       BOOLEAN     NOT NULL DEFAULT true,
  is_recruiter_visible BOOLEAN NOT NULL DEFAULT false,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  deleted_at      TIMESTAMPTZ             -- soft-delete timestamp
);

-- Handle constraints
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_handle_format
  CHECK (handle ~ '^[a-z0-9][a-z0-9\-]{0,38}[a-z0-9]$' OR handle ~ '^[a-z0-9]{1,40}$');

CREATE UNIQUE INDEX IF NOT EXISTS profiles_handle_idx ON public.profiles (handle);
CREATE INDEX IF NOT EXISTS profiles_deleted_at_idx ON public.profiles (deleted_at) WHERE deleted_at IS NOT NULL;

-- Updated-at trigger
CREATE TRIGGER profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ---- Auto-create profile on first sign-up ----
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_handle TEXT;
  v_avatar TEXT;
  v_full_name TEXT;
BEGIN
  -- Derive handle from GitHub username or email prefix
  v_handle := COALESCE(
    NEW.raw_user_meta_data->>'user_name',       -- GitHub OAuth username
    split_part(NEW.email, '@', 1)
  );

  -- Sanitise handle: lowercase, replace non-alphanum with dash, truncate to 40
  v_handle := lower(regexp_replace(v_handle, '[^a-z0-9\-]', '-', 'g'));
  v_handle := regexp_replace(v_handle, '-{2,}', '-', 'g');  -- collapse consecutive dashes
  v_handle := trim(both '-' from v_handle);                 -- strip leading/trailing dashes
  v_handle := left(v_handle, 40);

  -- Append random suffix if handle is taken
  IF EXISTS (SELECT 1 FROM public.profiles WHERE handle = v_handle) THEN
    v_handle := v_handle || '-' || substr(gen_random_uuid()::text, 1, 6);
  END IF;

  v_avatar := COALESCE(
    NEW.raw_user_meta_data->>'avatar_url',
    NEW.raw_user_meta_data->>'picture'
  );

  v_full_name := COALESCE(
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'name'
  );

  INSERT INTO public.profiles (id, handle, full_name, avatar_url)
  VALUES (NEW.id, v_handle, v_full_name, v_avatar);

  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =============================================================
-- TABLE: projects
-- Developer portfolio projects, linked to a profile.
-- =============================================================
CREATE TABLE IF NOT EXISTS public.projects (
  id                 UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title              TEXT        NOT NULL CHECK (char_length(title) <= 100),
  description        TEXT        CHECK (char_length(description) <= 1000),
  repo_url           TEXT        CHECK (repo_url ~ '^https://'),
  live_url           TEXT        CHECK (live_url ~ '^https?://'),
  tech_stacks        TEXT[]      NOT NULL DEFAULT '{}',
  verification_level SMALLINT    NOT NULL DEFAULT 0 CHECK (verification_level BETWEEN 0 AND 5),
  github_repo_id     BIGINT,     -- GitHub repository ID for de-duplication
  commit_authorship  NUMERIC(5,2), -- percentage 0.00–100.00
  live_check_at      TIMESTAMPTZ,  -- last time live URL was checked
  live_check_status  TEXT,         -- 'ok' | 'failed' | 'pending'
  created_at         TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS projects_user_id_idx ON public.projects (user_id);
CREATE UNIQUE INDEX IF NOT EXISTS projects_github_repo_user_idx ON public.projects (user_id, github_repo_id) WHERE github_repo_id IS NOT NULL;

CREATE TRIGGER projects_updated_at
  BEFORE UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- =============================================================
-- TABLE: comprehension_logs
-- AI-assisted debugging logs — the product's hero feature.
-- =============================================================
CREATE TABLE IF NOT EXISTS public.comprehension_logs (
  id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  project_id          UUID        REFERENCES public.projects(id) ON DELETE SET NULL,
  title               TEXT        NOT NULL CHECK (char_length(title) <= 150),
  bug_description     TEXT        NOT NULL CHECK (char_length(bug_description) >= 20),
  initial_hypothesis  TEXT        NOT NULL CHECK (char_length(initial_hypothesis) >= 20),
  prompt_trail        JSONB       NOT NULL DEFAULT '[]',
  root_cause          TEXT        NOT NULL CHECK (char_length(root_cause) >= 50),
  commit_hash         TEXT        CHECK (commit_hash ~ '^[0-9a-f]{7,40}$'),
  diff_url            TEXT        CHECK (diff_url ~ '^https://'),
  rubric_score        SMALLINT    CHECK (rubric_score BETWEEN 0 AND 100),
  is_published        BOOLEAN     NOT NULL DEFAULT false,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS comprehension_logs_user_id_idx ON public.comprehension_logs (user_id);
CREATE INDEX IF NOT EXISTS comprehension_logs_project_id_idx ON public.comprehension_logs (project_id) WHERE project_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS comprehension_logs_published_idx ON public.comprehension_logs (is_published) WHERE is_published = true;

CREATE TRIGGER comprehension_logs_updated_at
  BEFORE UPDATE ON public.comprehension_logs
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- =============================================================
-- TABLE: user_badges
-- Verification badges earned by a user. Idempotent — one row
-- per (user_id, verification_tier, project_id/log_id) combo.
-- =============================================================
CREATE TABLE IF NOT EXISTS public.user_badges (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  verification_tier SMALLINT    NOT NULL CHECK (verification_tier BETWEEN 0 AND 5),
  badge_type        TEXT        NOT NULL, -- 'account' | 'commit' | 'live_url' | 'challenge' | 'ai_comprehender'
  project_id        UUID        REFERENCES public.projects(id) ON DELETE CASCADE,
  log_id            UUID        REFERENCES public.comprehension_logs(id) ON DELETE CASCADE,
  metadata          JSONB,
  awarded_at        TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),

  -- Prevent duplicate badges for the same (user, tier, project/log)
  UNIQUE (user_id, verification_tier, project_id),
  UNIQUE (user_id, verification_tier, log_id)
);

CREATE INDEX IF NOT EXISTS user_badges_user_id_idx ON public.user_badges (user_id);
CREATE INDEX IF NOT EXISTS user_badges_user_tier_idx ON public.user_badges (user_id, verification_tier);

-- =============================================================
-- TABLE: challenges (Phase 1 stub — Phase 2 activates sandbox)
-- =============================================================
CREATE TABLE IF NOT EXISTS public.challenges (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  title           TEXT        NOT NULL,
  description     TEXT        NOT NULL,
  difficulty      TEXT        NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
  tech_stack      TEXT[]      NOT NULL DEFAULT '{}',
  repo_url        TEXT        CHECK (repo_url ~ '^https://'),
  test_suite_url  TEXT        CHECK (test_suite_url ~ '^https://'),
  is_active       BOOLEAN     NOT NULL DEFAULT true,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- =============================================================
-- ROW LEVEL SECURITY
-- =============================================================

-- ---- profiles ----
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Public can read profiles that are public and not soft-deleted
CREATE POLICY "profiles_public_select"
  ON public.profiles FOR SELECT
  USING (is_public = true AND deleted_at IS NULL);

-- Authenticated owner can read their own profile (even private)
CREATE POLICY "profiles_owner_select"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

-- Owner can insert their own profile
CREATE POLICY "profiles_owner_insert"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

-- Owner can update their own profile
CREATE POLICY "profiles_owner_update"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Owner can delete (soft-delete via updated_at) — no hard DELETE via RLS
-- Hard DELETE is only performed by the cleanup cron via service role key

-- ---- projects ----
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

-- Public can read projects belonging to public, non-deleted profiles
CREATE POLICY "projects_public_select"
  ON public.projects FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = projects.user_id
        AND p.is_public = true
        AND p.deleted_at IS NULL
    )
  );

-- Owner can read all their own projects
CREATE POLICY "projects_owner_select"
  ON public.projects FOR SELECT
  USING (auth.uid() = user_id);

-- Owner can insert their own projects
CREATE POLICY "projects_owner_insert"
  ON public.projects FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Owner can update their own projects
CREATE POLICY "projects_owner_update"
  ON public.projects FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Owner can delete their own projects
CREATE POLICY "projects_owner_delete"
  ON public.projects FOR DELETE
  USING (auth.uid() = user_id);

-- ---- comprehension_logs ----
ALTER TABLE public.comprehension_logs ENABLE ROW LEVEL SECURITY;

-- Public can read published logs belonging to public profiles
CREATE POLICY "logs_public_select"
  ON public.comprehension_logs FOR SELECT
  USING (
    is_published = true
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = comprehension_logs.user_id
        AND p.is_public = true
        AND p.deleted_at IS NULL
    )
  );

-- Owner can read all their own logs
CREATE POLICY "logs_owner_select"
  ON public.comprehension_logs FOR SELECT
  USING (auth.uid() = user_id);

-- Owner can insert their own logs
CREATE POLICY "logs_owner_insert"
  ON public.comprehension_logs FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Owner can update their own logs
CREATE POLICY "logs_owner_update"
  ON public.comprehension_logs FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Owner can delete their own logs
CREATE POLICY "logs_owner_delete"
  ON public.comprehension_logs FOR DELETE
  USING (auth.uid() = user_id);

-- ---- user_badges ----
ALTER TABLE public.user_badges ENABLE ROW LEVEL SECURITY;

-- Public can read badges belonging to public profiles
CREATE POLICY "badges_public_select"
  ON public.user_badges FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = user_badges.user_id
        AND p.is_public = true
        AND p.deleted_at IS NULL
    )
  );

-- Owner can read their own badges
CREATE POLICY "badges_owner_select"
  ON public.user_badges FOR SELECT
  USING (auth.uid() = user_id);

-- Only service role can insert badges (awardBadge runs server-side with service role)
-- No INSERT policy for authenticated users — badge award is a server-only action
-- Service role bypasses RLS entirely

-- ---- challenges ----
ALTER TABLE public.challenges ENABLE ROW LEVEL SECURITY;

-- Anyone can read active challenges
CREATE POLICY "challenges_public_select"
  ON public.challenges FOR SELECT
  USING (is_active = true);

-- Only service role can manage challenges

-- =============================================================
-- RECRUITER-SAFE ISOLATION
-- B2B recruiter read access is controlled by is_recruiter_visible.
-- Recruiters query via a dedicated API route that adds this filter.
-- RLS alone enforces the boundary — application layer is secondary.
-- =============================================================

-- Additional recruiter-visible policy for profiles
CREATE POLICY "profiles_recruiter_select"
  ON public.profiles FOR SELECT
  USING (is_recruiter_visible = true AND deleted_at IS NULL);
