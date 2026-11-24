# CodexCampus

> **Proof You Built It** — Verified developer portfolios with AI comprehension logs.

CodexCampus is a developer portfolio platform that lets students prove they _understand_ the code they ship — not just that it exists. It features verified portfolio projects, a 6-tier badge system, and the AI Comprehension Log: a structured, git-commit-backed record of your debugging reasoning.

---

## Stack

| Layer          | Technology                                                         |
| -------------- | ------------------------------------------------------------------ |
| Frontend / API | Next.js 15 (App Router) + TypeScript + Tailwind CSS v4 + shadcn/ui |
| Blog           | Astro 5 + MDX (served at `/blog`)                                  |
| Database       | Supabase PostgreSQL (Row Level Security)                           |
| Auth           | Supabase Auth (GitHub OAuth, Google OAuth, email magic-link)       |
| Storage        | Supabase Storage                                                   |
| Hosting        | Vercel (Hobby)                                                     |
| DNS / CDN      | Cloudflare Free Tier                                               |
| Email          | Resend (`noreply@codexcampus.com`)                                 |
| Payments       | Polar (Phase 2 gate — scaffolded, inactive in Phase 1)             |

---

## Monorepo Structure

```
codexcampus/
├── apps/
│   ├── web/          # Next.js 15 app — main platform
│   └── blog/         # Astro 5 — SEO blog served at /blog
├── supabase/
│   ├── config.toml   # Supabase CLI config
│   ├── migrations/   # SQL migration files
│   └── seed.sql      # Local dev seed data
├── docs/             # Architecture, deployment, setup guides
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── vercel.json
└── .env.example
```

---

## Getting Started

### Prerequisites

- Node.js >= 20
- pnpm >= 9 (`npm install -g pnpm`)
- Supabase CLI (`npm install -g supabase`)
- Docker (required for local Supabase)

### 1. Clone & install

```bash
git clone https://github.com/your-org/codexcampus
cd codexcampus
pnpm install
```

### 2. Set up environment variables

```bash
cp .env.example apps/web/.env.local
# Fill in the values in apps/web/.env.local
```

Required variables:

- `NEXT_PUBLIC_SUPABASE_URL` — your Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase anon (public) key
- `SUPABASE_SERVICE_ROLE_KEY` — Supabase service role key (server-only)

See `.env.example` for the complete list.

### 3. Start local Supabase

```bash
supabase start
supabase db reset   # applies migrations + seed data
```

### 4. Start the web app

```bash
pnpm dev            # starts apps/web on http://localhost:3000
pnpm dev:blog       # starts apps/blog on http://localhost:4321
```

---

## Development Workflow

```bash
# Run all tests
pnpm test

# Type-check
pnpm --filter web typecheck
pnpm --filter blog astro check

# Lint + format
pnpm lint
pnpm format

# Build
pnpm build

# E2E tests (requires running dev server)
pnpm --filter web test:e2e
```

---

## Database Migrations

After every schema change:

```bash
# Apply changes locally
supabase db reset

# Regenerate TypeScript types
supabase gen types typescript --local > apps/web/src/types/database.ts
```

---

## Verification Badge Tiers

| Level | Badge             | How Earned                                         |
| ----- | ----------------- | -------------------------------------------------- |
| 0     | Unverified        | Account exists                                     |
| 1     | Account Verified  | Signed in via GitHub/Google OAuth                  |
| 2     | Commit Verified   | >15% authorship confirmed via GitHub Commits API   |
| 3     | Live URL Verified | Project URL returns HTTP 200 + optional meta-tag   |
| 4     | Challenge Passed  | Passed a Comprehension Challenge (Phase 2)         |
| 5     | AI Comprehender   | Published Comprehension Log with rubric score ≥ 80 |

---

## Domain & Email

| Purpose       | Address                   |
| ------------- | ------------------------- |
| Transactional | `noreply@codexcampus.com` |
| Support       | `support@codexcampus.com` |
| Marketing     | `team@codexcampus.com`    |

---

## Contributing

1. Branch from `main` — no direct pushes
2. Run `pnpm test` and `pnpm build` before opening a PR
3. Ensure RLS policies ship with any new table
4. WCAG AA on every new UI component
5. Add unit + integration tests before marking a PR done

---

## License

Private — © 2025 CodexCampus. All rights reserved.
