-- =============================================================
-- CodexCampus — Seed Data for Local Development
-- Apply with: supabase db reset (runs automatically after migration)
-- These UUIDs are fixed for local dev — never use in production.
-- =============================================================

-- ---- Seed users in auth.users ----
-- NOTE: In local dev, Supabase Studio lets you create users via the UI.
-- This seed inserts profile rows for 3 fictional dev users.
-- The auth.users rows must exist first (created via supabase auth signup
-- or the Studio UI with the matching UUIDs below).

-- ---- Seed profiles ----
INSERT INTO public.profiles (id, handle, full_name, bio, university, grad_year, country, is_public, is_recruiter_visible)
VALUES
  (
    '00000000-0000-0000-0000-000000000001',
    'virat-dev',
    'Virat Saroj',
    'Full-stack developer building CodexCampus. Interested in distributed systems and AI-augmented development.',
    'IIT Delhi',
    2024,
    'IN',
    true,
    true
  ),
  (
    '00000000-0000-0000-0000-000000000002',
    'alice-chen',
    'Alice Chen',
    'TypeScript + React engineer. Previously at Shopify. Building in public.',
    'University of Waterloo',
    2023,
    'CA',
    true,
    false
  ),
  (
    '00000000-0000-0000-0000-000000000003',
    'rob-k',
    'Rob Kovalski',
    'Backend engineer. Python + PostgreSQL. Interested in database performance and query optimization.',
    'Warsaw University of Technology',
    2025,
    'PL',
    true,
    false
  )
ON CONFLICT (id) DO NOTHING;

-- ---- Seed projects ----
INSERT INTO public.projects (id, user_id, title, description, repo_url, live_url, tech_stacks, verification_level, github_repo_id)
VALUES
  (
    '10000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000001',
    'CodexCampus',
    'Verified developer portfolio platform with AI comprehension logs. The proof-of-work alternative to the traditional resume.',
    'https://github.com/virat-dev/codexcampus',
    'https://codexcampus.com',
    ARRAY['TypeScript', 'Next.js', 'Supabase', 'Tailwind CSS', 'PostgreSQL'],
    3,
    123456789
  ),
  (
    '10000000-0000-0000-0000-000000000002',
    '00000000-0000-0000-0000-000000000002',
    'React Query DevTools Fork',
    'A fork of React Query DevTools with additional timeline visualisation for query waterfall debugging.',
    'https://github.com/alice-chen/rq-devtools-fork',
    null,
    ARRAY['TypeScript', 'React', 'Vite'],
    2,
    987654321
  ),
  (
    '10000000-0000-0000-0000-000000000003',
    '00000000-0000-0000-0000-000000000003',
    'pganalyze-local',
    'Local PostgreSQL query plan analyser built on EXPLAIN ANALYZE output. Identifies N+1 patterns and missing indexes.',
    'https://github.com/rob-k/pganalyze-local',
    'https://pganalyze-local.vercel.app',
    ARRAY['Python', 'PostgreSQL', 'FastAPI', 'React'],
    3,
    555444333
  )
ON CONFLICT (id) DO NOTHING;

-- ---- Seed comprehension logs ----
INSERT INTO public.comprehension_logs (
  id, user_id, project_id, title, bug_description, initial_hypothesis,
  prompt_trail, root_cause, commit_hash, diff_url, rubric_score, is_published
)
VALUES (
  '20000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000001',
  '10000000-0000-0000-0000-000000000001',
  'Next.js middleware session not refreshing on SSR pages',
  'The Supabase session cookie was not being refreshed in Server Components, causing auth.getUser() to return null on hard refreshes even when the user was logged in.',
  'I initially thought it was a cookie SameSite setting issue because the session worked on client-side navigation but not on hard refresh.',
  '[{"prompt": "My Next.js middleware calls supabase.auth.getUser() and it returns null on page load even though the cookie exists. Here is the middleware code: [code]. Why is getUser() returning null?", "response": "The issue is that your middleware is not calling supabaseResponse = NextResponse.next({ request }) BEFORE setAll() runs. Without this, the modified cookies from setAll() are not forwarded to the response, so the refreshed session token never reaches the browser."}, {"prompt": "So the order matters — supabaseResponse must be created before setAll() calls it?", "response": "Exactly. The setAll() callback must write to the same response object that will be returned. If you create supabaseResponse after setAll() runs, it creates a fresh response without the cookie mutations."}]',
  'The root cause was cookie mutation ordering in the Supabase SSR middleware adapter. The supabaseResponse object must be created before the setAll() cookie callback runs, because setAll() writes the refreshed session cookies onto that response object. Creating it after setAll() would produce a fresh response without the mutated cookies, causing the browser to never receive the refreshed token.',
  'a4f2c1d',
  'https://github.com/virat-dev/codexcampus/commit/a4f2c1d',
  92,
  true
)
ON CONFLICT (id) DO NOTHING;

-- ---- Seed badges ----
INSERT INTO public.user_badges (id, user_id, verification_tier, badge_type, project_id)
VALUES
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 1, 'account', null),
  ('30000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 2, 'commit', '10000000-0000-0000-0000-000000000001'),
  ('30000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001', 3, 'live_url', '10000000-0000-0000-0000-000000000001'),
  ('30000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000002', 1, 'account', null),
  ('30000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000002', 2, 'commit', '10000000-0000-0000-0000-000000000002'),
  ('30000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000003', 1, 'account', null),
  ('30000000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-000000000003', 2, 'commit', '10000000-0000-0000-0000-000000000003'),
  ('30000000-0000-0000-0000-000000000008', '00000000-0000-0000-0000-000000000003', 3, 'live_url', '10000000-0000-0000-0000-000000000003')
ON CONFLICT DO NOTHING;

-- ---- Seed challenges ----
INSERT INTO public.challenges (id, title, description, difficulty, tech_stack, repo_url)
VALUES
  (
    '40000000-0000-0000-0000-000000000001',
    'Fix the Memory Leak in this Node.js Express App',
    'This Express application accumulates memory usage over time and eventually crashes under load. The heap grows unboundedly after each request. Identify the root cause, explain what is leaking and why, and submit a fix with a root cause explanation.',
    'medium',
    ARRAY['Node.js', 'Express', 'JavaScript'],
    'https://github.com/codexcampus/challenge-memory-leak'
  ),
  (
    '40000000-0000-0000-0000-000000000002',
    'Diagnose the N+1 Query in this Django REST API',
    'This Django REST Framework API endpoint is making O(n) database queries instead of O(1). Under 100 concurrent users the endpoint times out. Find the N+1 query, explain why Django ORM generates it, and fix it with the correct Eager Loading primitive.',
    'easy',
    ARRAY['Python', 'Django', 'PostgreSQL'],
    'https://github.com/codexcampus/challenge-n-plus-one'
  ),
  (
    '40000000-0000-0000-0000-000000000003',
    'Debug the React Hydration Mismatch',
    'This Next.js application throws a React hydration error on the client. The error message is "Hydration failed because the initial UI does not match what was rendered on the server." Identify the specific component causing the mismatch, explain why SSR and CSR produce different output, and fix it.',
    'hard',
    ARRAY['TypeScript', 'React', 'Next.js'],
    'https://github.com/codexcampus/challenge-hydration'
  )
ON CONFLICT (id) DO NOTHING;
