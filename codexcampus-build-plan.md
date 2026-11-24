# CodexCampus — Master Build Plan

## Overview

Build the CodexCampus platform from zero code to a production-ready Phase 1 MVP using the approved locked tech stack. This plan leverages Agentic AI to compress what would normally take weeks into a single AI-driven build session. Each sub-task is scoped to be independent, reviewable, and directly executable in Agent mode.

**Domain:** `codexcampus.com`
**Email (transactional):** `noreply@codexcampus.com` via Resend
**Email (support):** `support@codexcampus.com`
**Email (marketing / promotions):** `team@codexcampus.com`

**Locked Tech Stack:**

- Frontend / API: Next.js 15 (App Router) + TypeScript + Tailwind CSS v4 + shadcn/ui
- Blog: Astro 5 + MDX (served at `/blog` via Vercel rewrites)
- Database: Supabase PostgreSQL (free tier) with Row Level Security
- Auth: Supabase Auth (GitHub OAuth, Google OAuth, email magic-link)
- Storage: Supabase Storage (1 GB free)
- Hosting: Vercel (Hobby — $0/mo)
- DNS / CDN / DDoS: Cloudflare Free Tier (`codexcampus.com`)
- Transactional Email: Resend Free (3,000/mo) — `noreply@codexcampus.com`
- Payments: Stripe (Phase 2 gate — scaffolded but inactive in Phase 1)
- Sandbox: Docker (Phase 1 stub — activated for Challenges in Phase 2)

**Agentic Rules (enforced every sub-task):**

- TDD: unit → integration → E2E tests before marking done
- RLS policies ship in same PR as every new table
- RBAC + rate-limiting on every API route
- WCAG AA on every new UI component
- Jakob's Law: mirror familiar patterns (GitHub profile, LinkedIn Recruiter, ChatGPT prompt UI)
- No silent scope creep beyond the current phase

---

## Sub-Task 1 — Project Scaffolding & Monorepo Setup

**Status:** `[x] complete`

### Intent

Create the base repository structure: Next.js 15 app, Astro blog, shared TypeScript config, Tailwind v4, shadcn/ui, ESLint/Prettier, and Husky pre-commit hooks. This is the foundation every other sub-task builds on.

### Expected Outcomes

- `/` — Next.js 15 App Router project boots locally (`pnpm dev`)
- `/blog` — Astro 5 project boots locally (`pnpm --filter blog dev`)
- Tailwind CSS v4 configured with a custom design token file (`tokens.css`)
- shadcn/ui initialized with the `slate` base theme
- ESLint + Prettier pass with zero warnings
- Husky pre-commit hook runs lint + type-check before every commit
- `pnpm build` succeeds for both apps

### Todo List

1. Initialize pnpm workspace (`pnpm-workspace.yaml`) with `apps/web` and `apps/blog`
2. Scaffold `apps/web` — Next.js 15 App Router with TypeScript, `src/` layout
3. Scaffold `apps/blog` — Astro 5 with MDX integration
4. Install and configure Tailwind CSS v4 in `apps/web` with `tokens.css` design system
5. Initialize shadcn/ui in `apps/web` (`slate` theme, CSS variables)
6. Add shared `tsconfig.base.json` at repo root; extend in both apps
7. Configure ESLint (Next.js rules + Astro rules) and Prettier
8. Add Husky + lint-staged pre-commit hook
9. Create `.env.example` with all required env var keys (no values)
10. Verify `pnpm build` passes for both apps

### Relevant Context

- PRD §6.1: Tech stack diagram
- PRD §6.2 decision 1: Next.js Route Handlers replace Express
- PRD §6.2 decision 2: Astro blog served at `/blog` subpath via Vercel rewrites
- `agentic_instruction.md` §1: stack lock-in rule

---

## Sub-Task 2 — Supabase Schema, RLS Policies & Migrations

**Status:** `[x] complete`

### Intent

Create all Phase 1 database tables with full Row Level Security policies, seed data for local development, and Supabase CLI migration files. The schema is the single source of truth — every other sub-task reads from it.

### Expected Outcomes

- 4 tables created: `profiles`, `projects`, `comprehension_logs`, `user_badges`
- All 4 tables have RLS enabled + policies defined (public read, owner write, recruiter-safe isolation)
- Migration SQL file at `supabase/migrations/0001_initial_schema.sql`
- Local Supabase (`supabase start`) runs with schema applied
- Seed file at `supabase/seed.sql` with 3 dev user profiles + sample projects
- TypeScript types auto-generated via `supabase gen types typescript` into `src/types/database.ts`

### Todo List

1. Install Supabase CLI and initialize project (`supabase init`)
2. Write migration `0001_initial_schema.sql` — all 4 tables from PRD §6.3
3. Add `updated_at` trigger function + attach to `profiles` table
4. Write all RLS policies (public SELECT, owner ALL, recruiter-visible filter)
5. Add indexes: `profiles(handle)`, `projects(user_id)`, `comprehension_logs(user_id)`, `user_badges(user_id, verification_tier)`
6. Write `supabase/seed.sql` with realistic dev data
7. Run `supabase db reset` to verify migration + seed apply cleanly
8. Run `supabase gen types typescript` and commit output to `src/types/database.ts`
9. Write unit tests for RLS policies using `pgTAP` or Supabase test helpers

### Relevant Context

- PRD §6.3: Full SQL schema with RLS policies (copy verbatim as the base)
- `agentic_instruction.md` §1 rule 2: "all new tables must ship with RLS policies in the same PR"
- `agentic_instruction.md` §1 rule 3: B2C/B2B data isolation at RLS level

---

## Sub-Task 3 — Authentication (GitHub OAuth, Google OAuth, Email Magic-Link)

**Status:** `[x] complete`

### Intent

Wire Supabase Auth into the Next.js app with GitHub and Google OAuth plus email magic-link fallback. On first sign-in, auto-create a `profiles` row. Protect all authenticated routes via middleware.

### Expected Outcomes

- `/auth/login` page — GitHub button, Google button, email input (Jakob's Law: standard OAuth buttons)
- Successful GitHub OAuth → creates `profiles` row with handle derived from GitHub username → redirects to `/dashboard`
- Successful Google OAuth → same profile creation flow
- Email magic-link sends from `noreply@codexcampus.com` via Resend
- `/auth/callback` route handler processes Supabase Auth code exchange
- `middleware.ts` protects `/dashboard/**` and `/settings/**` routes
- Session cookie is HttpOnly, Secure, SameSite=Lax
- Unit tests: auth callback handler, middleware redirect logic
- Integration tests: full OAuth flow against Supabase local instance

### Todo List

1. Configure Supabase Auth providers: GitHub OAuth app + Google OAuth app
2. Configure Resend SMTP for Supabase Auth email templates (`noreply@codexcampus.com`)
3. Scaffold `apps/web/src/app/auth/login/page.tsx` — login UI (mirror GitHub sign-in conventions)
4. Scaffold `apps/web/src/app/auth/callback/route.ts` — Supabase code exchange handler
5. Write Supabase `auth.users` trigger to auto-create `profiles` row on first sign-up
6. Add `middleware.ts` with Supabase session refresh + protected route guard
7. Add rate-limit header (`X-RateLimit-*`) on auth API routes (10 req/min)
8. Write email template for magic-link (plain HTML, `noreply@codexcampus.com` sender)
9. Unit test: middleware redirects unauthenticated users to `/auth/login`
10. Integration test: GitHub OAuth flow end-to-end (mocked OAuth provider)
11. Break tests: expired token, forged session cookie, brute-force login attempts

### Relevant Context

- PRD §4.1 F1: One-click auth flow
- `agentic_instruction.md` §1 rule 2: HttpOnly RBAC, rate-limit on all API routes
- Jakob's Law: standard OAuth button layout, no custom multi-step signup wizard

---

## Sub-Task 4 — Developer Profile (Public Portfolio Page)

**Status:** `[x] complete`

### Intent

Build the public-facing developer portfolio at `codexcampus.com/@{handle}` and the private profile editor at `/settings/profile`. This is the product's storefront — every student gets a shareable URL.

### Expected Outcomes

- `codexcampus.com/@virat` resolves to public profile (avatar, bio, university, grad year, project grid)
- Project cards show: title, description, tech-stack pill tags, repo link, live-demo link, verification badge
- `/settings/profile` — editable form (full name, bio, university, grad year, country, handle)
- Handle uniqueness enforced at DB level + API layer (409 on conflict)
- `is_public` toggle — when false, page returns 404 to unauthenticated visitors
- Dynamic OG image generated via `@vercel/og` for social sharing
- WCAG AA: keyboard-navigable project grid, proper alt text on avatar
- Unit tests: handle validation, OG image route
- E2E test: visit `/@handle` as unauthenticated user → see public profile

### Todo List

1. Scaffold `apps/web/src/app/@[handle]/page.tsx` — public profile page (mirror GitHub profile layout)
2. Build `ProfileHeader` component (avatar, name, bio, university, grad year, country flag)
3. Build `ProjectCard` component (title, description, tech pills, repo + live links, badge)
4. Build `ProjectGrid` component (responsive 2–3 col grid)
5. Add verification tier badge component (Levels 0–5 with tooltip descriptions)
6. Scaffold `/settings/profile/page.tsx` — profile editor form
7. Add `PATCH /api/profile` route handler (rate-limited, RBAC: owner only)
8. Add `GET /api/@[handle]` public route (no auth required, respects `is_public`)
9. Add `/api/og` dynamic OG image route for `/@handle`
10. Unit test: handle slug validation, OG image rendering
11. E2E test: sign in → edit profile → visit public URL → see updated data
12. Break test: SQL injection in handle field, XSS in bio

### Relevant Context

- PRD §4.1 F1, F2: Profile + GitHub ingestion
- Jakob's Law: mirror GitHub profile layout (avatar top-left, project grid below)
- PRD §6.3: `profiles` and `projects` table schema

---

## Sub-Task 5 — GitHub Repository Ingestion & Stack Detection

**Status:** `[x] complete`

### Intent

Let a developer connect their GitHub account and import repositories with automated tech-stack detection. This is the core onboarding "aha moment" — in one click their projects appear on their portfolio.

### Expected Outcomes

- `/dashboard/import` page — lists the user's public GitHub repos via GitHub API
- One-click import: creates `projects` row with title, description, repo_url, tech_stacks[]
- Stack detection: reads repo `languages` from GitHub API, maps to tech-stack pills (TypeScript, Python, React, etc.)
- `live_url` optional field — user can add manually or trigger auto-verification
- Verification Level 1 set on import (account verified); Level 2 pending commit check
- Level 2 check: GitHub Commits API → confirms `>15%` authorship by the signed-in user
- Rate limit: GitHub API calls via `@octokit/rest` with token from Supabase Auth session
- Unit tests: stack detection mapping function, authorship percentage calculation
- Integration test: mock GitHub API → import repo → verify `projects` row created with correct data

### Todo List

1. Install `@octokit/rest` for GitHub API access
2. Build `GET /api/github/repos` route — fetches user's public repos using session token
3. Build `POST /api/github/import` route — creates `projects` row from selected repo
4. Write `detectTechStack(languagesMap)` utility — maps GitHub language percentages to stack pills
5. Write `checkCommitAuthorship(owner, repo, userId)` utility — returns authorship percentage
6. Add Level 2 verification check (async, fires after import, updates `verification_level`)
7. Build `/dashboard/import` UI — repo list with checkboxes, import button
8. Add "Sync" button on each project card to re-run stack detection + authorship check
9. Unit test: `detectTechStack`, `checkCommitAuthorship`, import route handler
10. Integration test: mock Octokit → full import flow → DB state verified
11. Break test: private repo URL injection, forged authorship claim, 10,000-repo account

### Relevant Context

- PRD §4.1 F2: GitHub repo ingestion + stack detection
- PRD §5: Verification tiers Level 1 (account) and Level 2 (commit authorship)
- `agentic_instruction.md` §3 step 4: boundary condition — 10,000+ projects

---

## Sub-Task 6 — Live URL Verification (Verification Level 3)

**Status:** `[x] complete`

### Intent

Automatically verify that a project's `live_url` returns HTTP 200 and optionally contains a CodexCampus meta-tag, upgrading the project to Verification Level 3.

### Expected Outcomes

- `POST /api/verify/live` — accepts `project_id`, fetches `live_url`, checks HTTP 200 response
- Optional meta-tag check: `<meta name="codexcampus-verified" content="{user_handle}">` in HTML `<head>`
- On pass: updates `projects.verification_level = 3`
- On fail: returns descriptive error message (timeout, 4xx, 5xx, meta-tag missing)
- Verification runs: on-demand via dashboard button + automatically 24hr after import
- Timeout: 10 seconds max per check; no infinite hanging
- Unit test: mock HTTP responses (200, 404, timeout) → correct level assignment
- Integration test: real URL check against a test endpoint

### Todo List

1. Build `POST /api/verify/live` route handler with 10s timeout
2. Write `fetchWithTimeout(url, ms)` utility
3. Write `parseMetaTag(html, handle)` utility to detect CodexCampus meta-tag
4. Update `projects.verification_level` to 3 on success via RLS-protected UPDATE
5. Add "Verify Live URL" button to project card in dashboard
6. Display verification status badge (pending / verified / failed) on project card
7. Unit test: all HTTP response scenarios, meta-tag detection
8. Break test: URL with redirect loop, URL that returns HTML with XSS payload, oversized response body

### Relevant Context

- PRD §5: Verification Level 3 — live URL HTTP 200 + meta-tag checks
- `agentic_instruction.md` §1 rule 2: security — never store secrets client-side

---

## Sub-Task 7 — AI Comprehension Log (Hero Feature)

**Status:** `[x] complete`

### Intent

Build the AI Comprehension Log — the product's core differentiator. Students document the exact AI prompts they used to understand and fix a bug, with a git commit hash as proof. This is the "proof of work" that separates CodexCampus from a plain portfolio.

### Expected Outcomes

- `/dashboard/logs/new` — Comprehension Log editor with 6 structured fields:
  1. Title (the bug/problem name)
  2. Bug Description (what broke)
  3. Initial Hypothesis (what the student thought was wrong before AI)
  4. AI Prompts Used (chat-thread UI — add prompt → response pairs)
  5. Root Cause Explanation (student's own words, written after the AI session)
  6. Git Commit Hash + Diff URL (verified against GitHub API)
- On publish: sets `is_published = true`, upgrades project to Level 5 if rubric passes
- Public view: `codexcampus.com/@{handle}/logs/{id}` — rendered, shareable page
- Rubric auto-score (simple heuristic v1): checks min word counts per field
- Dynamic OG image for log page (title + author + verification badge)
- Unit tests: rubric scorer, commit hash validator, log creation API
- E2E test: create log → publish → visit public URL → see rendered log

### Todo List

1. Scaffold `apps/web/src/app/dashboard/logs/new/page.tsx` — multi-section form
2. Build `PromptTrail` component — add/remove prompt+response pairs (mirror ChatGPT UI)
3. Build `CommitHashInput` component — input + "Verify" button that calls GitHub API
4. Add `POST /api/logs` route — creates `comprehension_logs` row (rate-limited, RBAC: owner)
5. Add `GET /api/logs/[id]` public route — returns log if `is_published = true`
6. Build `/[handle]/logs/[id]/page.tsx` — public log page (diff-viewer layout)
7. Write `scoreRubric(log)` utility — returns score 0–100 based on word counts + field completeness
8. Add Level 5 badge award logic: if `scoreRubric >= 80`, insert `user_badges` row with `verification_tier = 5`
9. Add `/api/og?log={id}` dynamic OG image for log share cards
10. Unit test: `scoreRubric`, commit hash validation, log creation + publication
11. E2E test: full log creation → publish → public view flow
12. Break test: XSS in prompt fields, empty root-cause explanation submitted, forged commit hash

### Relevant Context

- PRD §4.1 F4: AI Comprehension Log specification
- PRD §5: Level 5 — AI Comprehender badge (rubric-scored defense)
- Jakob's Law: use ChatGPT/Claude chat-thread UI for prompt trail, GitHub PR diff viewer for log display

---

## Sub-Task 8 — Verification Badge System (Levels 0–5)

**Status:** `[x] complete`

### Intent

Build the full 6-tier badge system — visual badges rendered on profiles and log pages, award logic wired to each verification event, and a public "What Verified Means" explainer page.

### Expected Outcomes

- `BadgeIcon` component: renders correct icon + colour per tier (0–5) with tooltip
- Badge award pipeline: each verification event (import, commit check, live check, challenge pass, rubric pass) writes to `user_badges`
- Profile page shows highest tier badge prominently + all earned badges below
- `/verify` public explainer page — explains what each Level means (Jakob's Law: mirror GitHub achievement badges)
- Unit tests: badge award functions, `BadgeIcon` renders correct tier
- Integration test: complete Level 1→5 progression for a test user

### Todo List

1. Define badge tier constants in `src/constants/badges.ts` (label, colour, icon, description per level)
2. Build `BadgeIcon` component — `size` prop, `tier` prop, hover tooltip
3. Build `BadgeSummary` component — shows all earned badges for a profile
4. Add `awardBadge(userId, tier, metadata)` server action — inserts `user_badges` row (idempotent)
5. Wire `awardBadge` calls into: GitHub import (L1), commit check (L2), live verify (L3), challenge pass (L4), rubric pass (L5)
6. Build `/verify` public explainer page (static, no auth required)
7. Unit test: `awardBadge` idempotency, `BadgeIcon` renders per tier
8. Integration test: award each tier → verify `user_badges` rows + profile displays correctly

### Relevant Context

- PRD §5: Full verification tier table (Levels 0–5)
- Jakob's Law: model on GitHub achievement badges / LinkedIn skill badges
- PRD §4.1 F3: AI-Assisted Build Badging

---

## Sub-Task 9 — Privacy Controls & Data Export

**Status:** `[x] complete`

### Intent

Implement the two-tier consent architecture from the PRD: Tier 1 (public portfolio) and Tier 2 (recruiter discoverability). Add 1-click data export and 1-click account deletion. This is required for GDPR/DPDP/CCPA compliance.

### Expected Outcomes

- `/settings/privacy` page — two toggle switches (public portfolio, recruiter discoverability)
- Tier 2 toggle: disabled by default, requires explicit opt-in with confirmation modal
- `GET /api/export` — returns a zip of all user data (profile JSON + projects JSON + logs JSON)
- `DELETE /api/account` — deletes `auth.users` row (cascades to all tables via FK ON DELETE CASCADE)
- Account deletion: 48-hour soft-delete window with recovery email sent to user
- Confirmation modal for account deletion (type "DELETE" to confirm)
- Unit tests: privacy toggle API, data export zip contents, account deletion cascade
- Break test: recruiter RLS bypass attempt after Tier 2 toggle is off

### Todo List

1. Add `PATCH /api/profile/privacy` route — updates `is_public` and `is_recruiter_visible`
2. Build `/settings/privacy` UI — two toggles with clear plain-English descriptions
3. Build Tier 2 opt-in confirmation modal
4. Build `GET /api/export` route — assembles and streams a JSON zip of all user data
5. Build `DELETE /api/account` route — sets `deleted_at` timestamp (soft delete), sends recovery email via Resend
6. Add cron job (Vercel cron) to hard-delete accounts after 48hr soft-delete window
7. Build account deletion confirmation modal ("Type DELETE to confirm")
8. Unit test: privacy API, export zip, deletion cascade
9. Break test: attempt to access `is_recruiter_visible=false` profile via recruiter-style API query

### Relevant Context

- PRD §4.1 F6: Privacy Controls & Instant Data Export
- PRD §10.2: Two-tier consent architecture
- PRD §10.1: GDPR, CCPA, DPDP Act compliance requirements
- `agentic_instruction.md` §1 rule 3: B2C/B2B isolation at RLS level

---

## Sub-Task 10 — SEO Blog (Astro 5 + MDX at `/blog`)

**Status:** `[x] complete`

### Intent

Build the Astro 5 blog configured to serve at `codexcampus.com/blog`, with 3 seed articles targeting high-intent developer SEO keywords. This drives zero-CAC organic traffic from Google.

### Expected Outcomes

- Astro 5 app in `apps/blog` builds to static HTML
- Articles served at `codexcampus.com/blog/{slug}` via Vercel rewrite
- Sitemap auto-generated at `codexcampus.com/blog/sitemap.xml`
- RSS feed at `codexcampus.com/blog/rss.xml`
- 3 seed MDX articles with correct frontmatter (title, description, pubDate, author, tags)
- Article titles (from PRD §8):
  1. "How to answer Google L4 AI-assisted debugging questions"
  2. "Explaining N+1 queries with prompt engineering"
  3. "Proof of work vs. resume in 2027: why AI comprehension logs win"
- OG image per article (static template)
- Lighthouse score ≥ 95 for Performance, SEO, Accessibility
- Zero JavaScript on blog pages (Astro island hydration disabled)

### Todo List

1. Configure Astro 5 in `apps/blog` with MDX integration + sitemap + RSS plugins
2. Configure `vercel.json` rewrites: `/blog/*` → Astro static output
3. Define MDX frontmatter schema (`title`, `description`, `pubDate`, `author`, `tags`, `ogImage`)
4. Build `BlogLayout.astro` — article layout with header, body, author bio, tags
5. Build `BlogIndex.astro` — article listing page at `/blog`
6. Write 3 seed MDX articles (minimum 800 words each, SEO-optimised)
7. Add `sitemap.xml` and `rss.xml` generation
8. Add static OG image template for articles
9. Run Lighthouse CI on blog index + article page; verify ≥ 95 scores

### Relevant Context

- PRD §6.2 decision 2: Astro subdirectory strategy for domain authority consolidation
- PRD §8: Go-To-Market — SEO blog as zero-CAC growth channel
- Cloudflare CDN will cache static blog HTML at edge

---

## Sub-Task 11 — Cloudflare DNS + Vercel Deployment Config

**Status:** `[x] complete`

### Intent

Configure Cloudflare as the DNS/CDN layer in front of Vercel, set up proper cache rules, security headers, and deploy both the Next.js app and Astro blog to Vercel with correct environment variables.

### Expected Outcomes

- `codexcampus.com` → Vercel via Cloudflare Proxy (orange cloud ON)
- SSL/TLS mode: Full (Strict) in Cloudflare
- Cloudflare Page Rules / Cache Rules: cache static assets (`/_next/static/*`, `/blog/*`) at edge
- Security headers via Cloudflare Transform Rules: `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`
- `vercel.json` with rewrites, security headers, and cron job config
- `.env.production` keys documented in README (not committed)
- Deployment checklist: Supabase prod project created, Resend domain `codexcampus.com` verified, GitHub/Google OAuth apps pointed to prod URLs
- `robots.txt` served from Next.js (allow all, point to sitemap)

### Todo List

1. Write `vercel.json` — rewrites for `/blog/*`, security headers, cron config
2. Write `public/robots.txt` with sitemap pointer
3. Document Cloudflare DNS setup in `docs/cloudflare-setup.md` (A/CNAME records for Vercel, MX for email, SPF/DKIM for Resend)
4. Document Resend domain verification steps for `codexcampus.com` in `docs/email-setup.md`
5. Create `docs/deployment-checklist.md` — step-by-step prod deploy guide
6. Add `next.config.ts` security headers (CSP, HSTS, X-Frame-Options, etc.)
7. Configure Vercel project: environment variables, Hobby plan, branch deploys

### Relevant Context

- PRD §6.1: Cloudflare architecture diagram (DNS/CDN layer)
- PRD §6.2 decision 2: Vercel rewrites for `/blog` subpath
- Resend Free tier: 3,000 emails/mo, requires domain DNS verification

---

## Sub-Task 12 — Dashboard & Navigation Shell

**Status:** `[x] complete`

### Intent

Build the authenticated dashboard shell — navigation sidebar, top bar, breadcrumbs, and the main dashboard overview page showing the user's portfolio stats and quick-action cards.

### Expected Outcomes

- `/dashboard` — overview page: verification progress bar, project count, log count, badge showcase
- Sidebar navigation: Dashboard, My Projects, Comprehension Logs, Import from GitHub, Settings, Help
- Topbar: avatar, name, sign-out button
- Mobile-responsive: collapsible sidebar on `<768px`
- Empty state components for new users (no projects, no logs)
- Loading skeletons for async data
- WCAG AA: keyboard-navigable sidebar, focus traps in mobile drawer

### Todo List

1. Build `DashboardLayout` — sidebar + topbar shell
2. Build `Sidebar` component (desktop persistent, mobile drawer)
3. Build `DashboardOverview` page — stats cards, verification progress, quick actions
4. Build `EmptyState` component (reusable across projects, logs, badges)
5. Build `SkeletonCard` loading placeholder
6. Wire all navigation links to their target pages
7. E2E test: sign in → land on dashboard → sidebar nav works → mobile responsive

### Relevant Context

- Jakob's Law: mirror GitHub/Vercel dashboard sidebar layout
- PRD §4: all Phase 1 features surfaced from dashboard

---

## Sub-Task 13 — Comprehension Challenges (Phase 1 Stub)

**Status:** `[x] complete`

### Intent

Build the challenges listing and detail pages with a stub sandbox runner. The UI and DB schema are live in Phase 1; the Docker execution engine is activated in Phase 2. Students can read challenges and submit defense writeups in Phase 1.

### Expected Outcomes

- `/challenges` — public listing of broken open-source repo challenges
- `/challenges/[id]` — challenge detail: description, broken code display, submission form
- Submission form: defense writeup textarea + "Submit" button
- On submission: creates `user_badges` row with `badge_type = 'challenge_attempt'`
- Sandbox execution returns a stub response ("Sandbox active in Phase 2") in Phase 1
- Level 4 badge awarded on Phase 2 when real sandbox passes tests

### Todo List

1. Create `challenges` table migration: `id, title, description, difficulty, repo_url, test_suite_url`
2. Seed 3 starter challenges (memory leak, N+1 query, React hydration bug — descriptions only)
3. Build `/challenges/page.tsx` — challenge list (difficulty filter, tech-stack filter)
4. Build `/challenges/[id]/page.tsx` — challenge detail + submission form
5. Add `POST /api/challenges/[id]/submit` route — saves defense writeup, returns stub sandbox result
6. Unit test: submission handler, stub sandbox response
7. Integration test: submit challenge → verify `user_badges` row created

### Relevant Context

- PRD §4.1 F5: Asynchronous Comprehension Challenges
- PRD §5: Level 4 badge — Challenge Passed (sandbox tests)
- Phase 2 will activate real Docker sandbox execution

---

## Sub-Task 14 — Polar Scaffolding (Phase 2 Gate — Inactive in Phase 1)

**Status:** `[x] complete`

### Why Polar (not Stripe or Paddle)

|                                            | Polar             | Stripe              | Paddle               |
| ------------------------------------------ | ----------------- | ------------------- | -------------------- |
| Monthly fee                                | $0                | $0                  | $0                   |
| Per-transaction cut                        | 4% (free tier)    | 2.9% + $0.30        | 5% + $0.50           |
| Business verification required             | No (GitHub login) | Partial             | Yes (upfront KYB)    |
| Built-in hosted checkout + customer portal | Yes               | DIY                 | Yes                  |
| Developer-first TypeScript SDK             | Yes               | Yes                 | Partial              |
| Merchant of Record (handles VAT/GST)       | Yes (Phase 2+)    | No (you handle tax) | Yes                  |
| Fits bootstrapped Phase 1                  | Best fit          | Good                | Overkill for Phase 1 |

Polar wins because: zero KYB friction to scaffold, $0/mo always, TypeScript-native, GitHub-native UX that matches the CodexCampus developer audience, and Merchant of Record activated in Phase 2 for global VAT compliance without extra config.

### Intent

Scaffold Polar integration with feature-flagged activation. All billing code exists but is unreachable in Phase 1 (behind `ENABLE_BILLING=false`). This avoids a painful retrofit in Phase 2.

### Expected Outcomes

- `@polar-sh/sdk` and `@polar-sh/nextjs` installed; `ENABLE_BILLING=false` flag guards all billing routes
- `/pricing` page — 3-column SaaS pricing card layout (Free / Pro $9/mo / Recruiter $299/mo) — static display only in Phase 1, Polar Checkout wired in Phase 2
- `POST /api/polar/webhook` — scaffolded, validates Polar webhook signature (HMAC-SHA256), no-ops in Phase 1
- `POST /api/polar/checkout` — returns 503 "Billing launches soon" behind feature flag in Phase 1
- Unit test: webhook signature validation, feature-flag guard

### Todo List

1. Install `@polar-sh/sdk` and `@polar-sh/nextjs`
2. Add `ENABLE_BILLING=false`, `POLAR_ACCESS_TOKEN`, `POLAR_WEBHOOK_SECRET`, `POLAR_ORGANIZATION_ID` to `.env.example`
3. Build `/pricing` page — static 3-column pricing cards (Jakob's Law: standard SaaS pricing layout)
4. Define 3 Polar product stubs in `src/lib/polar/products.ts`: `free`, `pro_monthly` ($9), `recruiter_seat` ($299)
5. Add `POST /api/polar/webhook` with Polar HMAC-SHA256 signature verification (no-op in Phase 1)
6. Add `POST /api/polar/checkout` with `ENABLE_BILLING` guard (returns 503 in Phase 1)
7. Unit test: feature flag guard, webhook signature validation

### Relevant Context

- PRD §9: Monetization — Pro $5–10/mo, Recruiter $200–500/seat/mo
- PRD §7 Phase 2: billing activation trigger
- Jakob's Law: 3-column pricing card is the universal SaaS pattern
- Polar docs: https://docs.polar.sh/integrate/sdk/nextjs

---

## Sub-Task 15 — Full Test Suite & Launch Readiness Audit

**Status:** `[x] complete`

### Intent

Run the complete test pyramid (unit → integration → E2E), fix any failures, run Lighthouse CI on all critical pages, and produce a launch-readiness checklist confirming Phase 1 is production-deployable.

### Expected Outcomes

- All unit tests pass (`pnpm test`)
- All integration tests pass against local Supabase
- Playwright E2E tests pass for all 5 critical journeys:
  1. Student sign-up → profile creation → public portfolio visible
  2. GitHub repo import → stack detection → verification badge
  3. Comprehension Log create → publish → public log visible
  4. Privacy toggle → recruiter discoverability on/off
  5. Data export → account deletion
- Lighthouse CI ≥ 90 on main app pages, ≥ 95 on blog pages
- Zero `console.error` in production build
- Launch checklist in `docs/launch-checklist.md` — all items checked off

### Todo List

1. Run `pnpm test` — fix any unit/integration failures
2. Run Playwright E2E suite — fix any failures
3. Run Lighthouse CI on: homepage, `/@handle`, `/dashboard`, `/challenges`, `/blog`
4. Audit all API routes for missing rate-limits or missing RBAC guards
5. Audit all tables for missing RLS policies
6. Run `pnpm build` — confirm zero errors, zero warnings
7. Produce `docs/launch-checklist.md` with sign-off per item

### Relevant Context

- `agentic_instruction.md` §4: Definition of Done checklist
- `agentic_instruction.md` §3 step 3: break the app after every task
- `agentic_instruction.md` §3 step 4: concurrent user simulation

---

## Skill Activation Map

The following Bob skills should be activated during specific sub-tasks in Agent mode:

| Sub-Task        | Skill to Activate | Reason                                         |
| --------------- | ----------------- | ---------------------------------------------- |
| Sub-Task 1      | `launch-with-aws` | Cloudflare + Vercel deployment patterns        |
| Sub-Task 2      | `aws-database`    | Supabase/PostgreSQL schema best practices      |
| Sub-Task 3      | `aws-auth`        | OAuth + session management patterns            |
| Sub-Task 11     | `agency-seo`      | Cloudflare CDN + SEO header configuration      |
| Sub-Task 10     | `agency-seo`      | Blog SEO optimisation, meta tags, sitemap      |
| Sub-Task 14     | `aws-serverless`  | Polar webhook + route handler patterns         |
| Any UI sub-task | `unslop`          | Polish UI to avoid AI-generated visual clichés |

> **Note:** Founder skills have already informed this PRD (board, marketing, CFO, competitors, pricing). They do not need re-activation during the build phase unless business strategy is re-evaluated mid-build.

---

## Email Address Reference

| Purpose                                                     | Address                                                                   |
| ----------------------------------------------------------- | ------------------------------------------------------------------------- |
| Transactional (magic-link, OTP, verification, badge alerts) | `noreply@codexcampus.com`                                                 |
| Support (help requests, account issues, GDPR/DPDP requests) | `support@codexcampus.com`                                                 |
| Marketing & promotions (launch announcements, newsletters)  | `team@codexcampus.com`                                                    |
| Resend sender domain                                        | `codexcampus.com` (DNS-verified via CNAME records in Cloudflare)          |
| SPF record                                                  | `TXT @ "v=spf1 include:amazonses.com ~all"` (Resend default)              |
| DMARC record                                                | `TXT _dmarc "v=DMARC1; p=quarantine; rua=mailto:support@codexcampus.com"` |

---

## Implementation Order

```
Sub-Task 1  → Sub-Task 2  → Sub-Task 3  → Sub-Task 12
                                              ↓
                          Sub-Task 4  ← Sub-Task 12
                              ↓
                          Sub-Task 5  → Sub-Task 6
                              ↓
                          Sub-Task 7  → Sub-Task 8
                              ↓
                          Sub-Task 9
                              ↓
                          Sub-Task 10 → Sub-Task 11
                              ↓
                          Sub-Task 13 → Sub-Task 14 → Sub-Task 15
```

Sequential dependencies: 1 → 2 → 3 are strictly sequential. All others can begin once their direct dependency is complete.
