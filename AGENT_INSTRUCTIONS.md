# CodexCampus — Full Agent Onboarding Instructions

> **Purpose:** This document gives a new Agentic AI a complete, ground-truth understanding of the CodexCampus project — its mission, architecture, tech stack, file structure, data model, API surface, business rules, deployment setup, and the exact state of in-progress work — so that work can resume from exactly where it was left off after a token-exhaustion cutover.
>
> ⚠️ **Do NOT modify this file unless the user explicitly asks you to.**

---

## 1. Project Overview

**CodexCampus** is a campus project knowledge-base platform that allows students and faculty to:

- **Preserve** their college projects (code, docs, handover notes) in a vault.
- **Explore** other students' vaulted projects, filter by tech stack, status, department, grad year, and bookmark favourites.
- **Collaborate** by finding teammates or maintainers for live or legacy projects.

The platform is **institutional-email-gated** — only students with recognised college/university email domains can register. Unknown domains must be approved by the admin first.

---

## 2. Repository Structure

```
CodexCampus/
├── backend/                  # Node.js / Express API (unchanged)
│   └── ...                   # See original structure — no backend changes in Next.js migration
│
├── frontend/                 # ⚠️ LEGACY: React 19 + Vite (kept for reference, NOT deployed)
│   └── src/                  # Source of truth for pre-migration logic; do not edit
│
├── frontend-next/            # ✅ PRODUCTION: Next.js 15 App Router (TypeScript)
│   ├── src/
│   │   ├── app/
│   │   │   ├── layout.tsx              # Root layout — OG defaults, JSON-LD schemas, Providers
│   │   │   ├── page.tsx                # Home (SSG, SoftwareApplication schema)
│   │   │   ├── about/page.tsx          # About (SSG, AEO anchor, 150-word AI description)
│   │   │   ├── faq/page.tsx            # FAQ (SSG, FAQPage JSON-LD schema)
│   │   │   ├── blog/
│   │   │   │   ├── page.tsx            # Blog index (SSG)
│   │   │   │   └── [slug]/page.tsx     # Individual posts (SSG, BlogPosting schema)
│   │   │   ├── explore/
│   │   │   │   ├── page.tsx            # ExploreVault (protected, client)
│   │   │   │   └── [tech]/page.tsx     # Programmatic SEO — /explore/react etc.
│   │   │   ├── dashboard/page.tsx      # Dashboard (protected, client)
│   │   │   ├── add-to-vault/page.tsx   # AddToVault (protected, client)
│   │   │   ├── sitemap.ts              # XML sitemap (static + blog + tech routes)
│   │   │   └── robots.ts               # robots.txt
│   │   ├── components/
│   │   │   ├── layouts/Navbar.tsx      # Auth-aware navbar (Zustand)
│   │   │   ├── layouts/Footer.tsx      # Footer with blog/about/faq links
│   │   │   └── features/              # LoginModal, ContactModal, HomeClient,
│   │   │                              # ExploreVaultFull, DashboardClient, AddToVaultClient
│   │   ├── lib/
│   │   │   ├── api.ts                  # Fetch wrapper (credentials:include + Bearer fallback)
│   │   │   ├── blog.ts                 # MDX post reader (server-only)
│   │   │   ├── schemas.ts              # JSON-LD schema helpers (Organization, FAQ, Blog, etc.)
│   │   │   ├── utils.ts                # cn() (clsx + tailwind-merge)
│   │   │   └── departments.ts          # Canonical department list
│   │   ├── store/useAuthStore.ts       # Zustand auth store (replaces localStorage + reload)
│   │   └── types/index.ts             # Shared TypeScript types (User, Project, BlogPost)
│   ├── content/blog/                  # MDX blog posts (5 seed posts on project handover)
│   ├── public/
│   │   ├── logo.png, favicon_io/
│   │   └── llms.txt                    # AEO: AI crawler directives (ChatGPT, Perplexity)
│   ├── middleware.ts                   # Auth protection for /explore, /dashboard, /add-to-vault
│   ├── next.config.ts                  # Image domains, serverExternalPackages
│   ├── vercel.json                     # Next.js framework preset for Vercel
│   ├── .env.local                      # Dev: NEXT_PUBLIC_API_URL + NEXT_PUBLIC_APP_URL
│   └── .env.production                 # Prod: Vercel env vars
│
├── render.yaml               # Render.com deploy config for backend
└── AGENT_INSTRUCTIONS.md     # ← this file
```

---

## 3. Tech Stack

### Backend
| Layer | Technology |
|---|---|
| Runtime | Node.js (CommonJS, `"type": "commonjs"`) |
| Framework | Express 5 |
| Database | PostgreSQL via `pg` (connection pool) |
| Auth | JWT (`jsonwebtoken`) + bcrypt password hashing (`bcryptjs`) |
| Email | Resend SDK (`resend`) |
| Security | `helmet`, `express-rate-limit`, parameterised SQL queries |
| Testing | Jest + Supertest |

### Frontend (Next.js — `frontend-next/`)
| Layer | Technology |
|---|---|
| Framework | **Next.js 15** App Router (TypeScript) |
| Rendering | SSG for public pages, Client Components for auth-protected pages |
| Styling | Tailwind CSS v4, custom `glass` utility |
| Routing | Next.js App Router (`app/` directory) |
| Auth Protection | `middleware.ts` (HttpOnly cookie check) |
| HTTP Client | Native `fetch` in `src/lib/api.ts` (credentials:include + Bearer fallback) |
| State (Auth) | **Zustand** `useAuthStore` — replaces `localStorage + window.reload()` |
| Data Fetching | **TanStack React Query v5** |
| Icons | `lucide-react` + `react-icons` (fa6) |
| Blog | `next-mdx-remote` + `gray-matter` (MDX files in `content/blog/`) |
| SEO | Metadata API, sitemap.ts, robots.ts, JSON-LD schemas, Open Graph |
| AEO/GEO | FAQPage schema, Organization schema, llms.txt, About page AI-answer blocks |

### Legacy Frontend (`frontend/` — Vite/React, NOT deployed)
The original Vite + React 19 + React Router frontend is kept as a reference.
**Do not deploy this.** The Next.js version in `frontend-next/` is production.

### Deployment
| Service | Platform |
|---|---|
| Backend | Render.com (config: `render.yaml`) |
| Frontend | **Vercel** (config: `frontend-next/vercel.json`, framework: Next.js) |
| Database | Supabase PostgreSQL (production) |
| DNS / CDN | Vercel Edge |

---

## 4. Database Schema

All tables created by `backend/db/init.js` (run once — **never re-run**).
For schema changes use **Supabase SQL Editor** with `ALTER TABLE`.

```sql
institutions         -- approved college domains / faculty registration
  id SERIAL PK
  name VARCHAR(255)
  domain_regex VARCHAR(255)   -- stored as plain domain string (e.g. "rkgit.edu.in")
  unique_code VARCHAR(100) UNIQUE  -- department code used by faculty signup

users
  id SERIAL PK
  full_name, email UNIQUE, password_hash
  mobile, college_name, course, branch, grad_year
  role VARCHAR(50)  DEFAULT 'student'   -- 'student' | 'faculty'
  department_code VARCHAR(100)          -- set for faculty users
  profile_photo TEXT
  created_at TIMESTAMP

otps
  id SERIAL PK
  email, otp VARCHAR(10), expires_at TIMESTAMP   -- TTL: 10 minutes
  created_at TIMESTAMP

projects
  id SERIAL PK
  title, description, core_problem, what_works, known_bugs
  status VARCHAR(50)    -- 'Handover Ready' | 'Need Maintainers' | 'Active FYP'
  live_link TEXT
  doc_url TEXT          -- ⚠️ NEEDS: ALTER TABLE projects ADD COLUMN doc_url TEXT; (run in Supabase SQL editor)
  is_group_project BOOLEAN DEFAULT false
  lead_author_id INTEGER → users(id)
  created_at TIMESTAMP

project_members       -- JOIN table: project ↔ users (includes lead author)
  project_id → projects(id) CASCADE
  user_id    → users(id)    CASCADE
  PRIMARY KEY (project_id, user_id)

tech_stacks           -- one row per tech per project
  id SERIAL PK
  name VARCHAR(100)
  project_id → projects(id) CASCADE

saved_projects        -- bookmarks
  user_id    → users(id)    CASCADE
  project_id → projects(id) CASCADE
  saved_at TIMESTAMP
  PRIMARY KEY (user_id, project_id)

college_requests      -- pending domain approval requests from students
  id SERIAL PK
  student_name, student_email, college_name, domain
  message TEXT
  status VARCHAR(20) DEFAULT 'pending'   -- 'pending' | 'approved'
  approval_token VARCHAR(100) UNIQUE     -- secure random hex, emailed to admin
  created_at TIMESTAMP
```

**Indexes:** `idx_users_email`, `idx_projects_lead_author`, `idx_tech_stacks_project`, `idx_project_members_user`, `idx_project_members_project`, `idx_saved_projects_user`, `idx_otps_email`, `idx_college_requests_token`, `idx_college_requests_domain`, `idx_college_requests_status`

---

## 5. API Surface

**Base URL:** `http://localhost:5000` (dev) / `https://codexcampus.onrender.com` (prod)

All authenticated routes require: `Authorization: Bearer <JWT>`

### Auth — `/api/auth/*` (rate-limited: 10 req/hr per IP)

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/send-otp` | ❌ Public | Validates email domain, generates 6-digit OTP (10 min TTL), sends via Resend. Returns `403 DOMAIN_NOT_REGISTERED` for unknown domains. Faculty path: include `departmentCode` to bypass domain check. |
| POST | `/api/auth/register` | ❌ Public | Verifies OTP, creates user. Role is `'faculty'` if `departmentCode` present, else `'student'`. Returns JWT. |
| POST | `/api/auth/login` | ❌ Public | Email + password → JWT (`7d` expiry). Returns `{ token, user: { id, fullName, email, role } }`. |
| POST | `/api/auth/request-college` | ❌ Public | Student with unrecognised domain submits college access request. Emails admin with one-click approve link. |
| GET | `/api/auth/approve-college?token=<hex>` | ❌ Admin link | One-click domain approval. Returns HTML page. |
| POST | `/api/auth/check-email` | ❌ Public | Checks if an email is already registered. Returns `{ exists: true/false }`. Used in LoginModal before OTP send. |
| POST | `/api/auth/forgot-password` | ❌ Public | Sends a reset-password OTP to the given email. |
| POST | `/api/auth/reset-password` | ❌ Public | Verifies OTP + sets new hashed password. |
| POST | `/api/auth/request-faculty-code` | ❌ Public | Faculty "request department code" form → emails admin with the request details. |

### Projects — `/api/projects/*`

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/projects` | ✅ Required | Explore Vault. Query params: `search`, `tech` (single), `status`, `college`, `department` (branch), `gradYear`. Returns `{ projects: [...] }`. Each row includes `author_name`, `college_name`, `author_branch`, `author_grad_year`, `tech_stacks[]`. Multi-tech/status filtering is done client-side. |
| GET | `/api/projects/me` | ✅ Required | Returns all projects where the logged-in user is a member. |
| POST | `/api/projects` | ✅ Required | Add to Vault. Body: `{ title, description, coreProblem, whatWorks, knownBugs, status, liveLink, isGroupProject, teamEmails[], techStacks[] }`. Uses a DB transaction across `projects`, `project_members`, `tech_stacks`. |

### Users — `/api/users/*`

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/api/users/me` | ✅ Required | Returns fresh profile row from DB as `{ user: {...} }`. |
| PUT | `/api/users/me` | ✅ Required | OTP-gated update for `mobile` or `email`. Body: `{ field: 'mobile'|'email', value, otp }`. Verifies OTP against current email before updating. |
| GET | `/api/users/saved` | ✅ Required | Returns saved/bookmarked projects for logged-in user. |
| POST | `/api/users/saved/:projectId` | ✅ Required | Bookmark a project (`ON CONFLICT DO NOTHING`). |
| DELETE | `/api/users/saved/:projectId` | ✅ Required | Remove bookmark. |
| GET | `/api/users/stats` | ✅ Required | Returns `{ handedOver, savedCount }`. |

### Health

| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | Returns `{ status: 'ok' }` — used by Render health checks. |

---

## 6. Environment Variables

### Backend — `backend/.env`

```env
PORT=5000
DATABASE_URL=postgres://postgres:password@localhost:5432/codexcampus
JWT_SECRET=<min 32 chars — required, server refuses to start without it>
RESEND_API_KEY=<from resend.com dashboard>
FRONTEND_URL=http://localhost:5173       # controls CORS allowed origin
BACKEND_URL=http://localhost:5000        # used to build admin approve-college URL
ADMIN_EMAIL=codexcampushq@gmail.com
NODE_ENV=development
# Optional:
RESEND_FROM_EMAIL=noreply@yourdomain.com  # once Resend domain verified; defaults to onboarding@resend.dev sandbox

# ⚠️ NEEDED FOR FILE UPLOAD FEATURE (not yet added):
SUPABASE_URL=<your Supabase project URL>
SUPABASE_SERVICE_KEY=<your Supabase service_role key — NOT the anon key>
```

**Production (Render):**
- `DATABASE_URL` → Supabase connection string with `?sslmode=require`
- `FRONTEND_URL` → `https://codexcampus.vercel.app`
- `BACKEND_URL` → `https://codexcampus.onrender.com`
- SSL: `db/index.js` sets `ssl: { rejectUnauthorized: false }`

### Frontend — `frontend/.env.local` (gitignored)

```env
VITE_API_URL=https://codexcampus.onrender.com
```

In dev, `VITE_API_URL` is unset and `api.js` falls back to `http://localhost:5000`.

---

## 7. Authentication & Session Model

- **No server-side sessions.** Auth is stateless JWT.
- **Token storage:** `localStorage` keys `token` and `user` (plain JSON of `{ id, fullName, email, role }`).
- **JWT payload:** `{ userId, role, iat, exp }` — `exp` = 7 days.
- **`req.user`** is populated by `authMiddleware.js` → `{ userId, role }`.
- **Logout:** Client removes `localStorage.token` and `localStorage.user`, then navigates to `/` + calls `window.location.reload()`.
- **`ProtectedRoute`:** Redirects unauthenticated users to `/` and fires `window.dispatchEvent(new CustomEvent('open-login-modal'))`.
- **Welcome popup:** First-visit (guest, no token) gets a `LoginModal` popup after 2-second delay. Gated by `sessionStorage` key `cc_welcome_shown` so it only shows once per session.

---

## 8. Email Domain Classification (`auth.js`)

Three tiers applied on every OTP request:

| Tier | Action |
|---|---|
| **Personal** (gmail, yahoo, outlook, …) | Blocked — return 400 |
| **Disposable** (mailinator, 10minutemail, …) | Blocked — return 400 |
| **Institutional suffix** (.edu, .edu.in, .ac.in, .ac.uk, .co.in, …) | Auto-approved — proceed to OTP |
| **Unknown** (private college domain not in `institutions` table) | Return `403 DOMAIN_NOT_REGISTERED`. Frontend shows the Request Access form. |

Faculty bypass: if `departmentCode` is in the request body, domain classification is skipped entirely and the department code is validated against `institutions.unique_code`.

---

## 9. Frontend Architecture

### Routing (`App.jsx`)
```
/               → Home         (public)
/explore        → ExploreVault (protected)
/dashboard      → Dashboard    (protected)
/add-to-vault   → AddToVault   (protected)
```

### Component Hierarchy
```
App
├── Navbar           (sticky, auth-aware, fires/listens to 'open-login-modal' event)
│   ├── LoginModal
│   └── ContactModal
├── <Routes>
│   ├── Home
│   └── ProtectedRoute (Outlet)
│       ├── ExploreVault
│       ├── Dashboard
│       └── AddToVault
└── Footer
```

### `LoginModal` Flow
```
step='choose'  →  "I'm a Student"  →  step='student'
               →  "I'm Faculty"    →  step='faculty'

step='student':
  mode='signup'  → email → check-email (403 if already exists) → Send OTP
                   (if 403 DOMAIN_NOT_REGISTERED → show Request Access inline panel)
                   → OTP + profile fields → Verify & Create Account
  mode='login'   → email + password → Login
  mode='forgot'  → email → Send reset OTP → Enter OTP + new password → Reset

step='faculty':
  mode='signup'  → departmentCode + email → Verify Code & Send OTP
                   ("Request your college's department code" link → inline request panel)
                   → OTP + profile fields → Verify & Create Account
  mode='login'   → email + password → Login
```
After successful login/register: sets `localStorage.token` + `localStorage.user`, calls `window.location.reload()`.

### `api.js` — HTTP Client
```js
// frontend/src/utils/api.js
api.get(path)               // GET with Bearer token
api.post(path, body)        // POST JSON with Bearer token
api.delete(path)            // DELETE with Bearer token
api.publicPost(path, body)  // POST JSON without auth (used for /request-college)

// ⚠️ NOT YET ADDED — needed for file upload feature:
// api.postForm(path, formData) — POST multipart/form-data with Bearer token (NO Content-Type header)
```

### State Management
- **No Redux, no Context.** All state is local `useState`.
- User data read from `localStorage.getItem('user')` wherever needed.
- Dashboard uses URL search params (`?tab=profile|handovers|saved`) to preserve tab state.

### Styling Conventions
- Dark theme: base `bg-slate-950`, surfaces `bg-slate-900 / bg-slate-800`
- Accent palette: `cyan-400/cyan-500` (primary), `blue-400/blue-500` (secondary), `emerald-400` (success), `purple-400` (bookmarks), `red-400` (errors/logout)
- `.glass` utility class: `backdrop-blur + bg-white/5 + border border-white/10` (defined in `index.css`)
- Glow orb backgrounds: absolute `blur-[120px]` divs in `App.jsx`
- Mobile-first responsive: filter sidebar is `hidden md:block`; mobile uses a bottom-sheet drawer

---

## 10. Developer Commands

### Backend
```powershell
cd backend
npm install          # install deps
npm run db:init      # create all tables + indexes (one-time only)
npm run dev          # start with --watch (auto-restart on change)
npm start            # production start
npm test             # Jest security tests
npm run test:security # npm audit
```

### Frontend — Next.js (PRODUCTION — `frontend-next/`)
```powershell
cd frontend-next
npm install
npm run dev          # Next.js dev server → http://localhost:3000
npm run build        # production build → .next/
npm start            # serve built app locally
npx tsc --noEmit    # TypeScript type-check (no SWC binary required)
```
⚠️ **Local SWC note:** On this machine the SWC `.node` binary is blocked by Windows AppLocker.
`npm run build` will fail locally. This is HARMLESS — Vercel's Linux CI builds without issue.
Use `npx tsc --noEmit` for local validation instead.

### Frontend — Legacy Vite (`frontend/` — NOT deployed, reference only)
```powershell
cd frontend
npm install
npm run dev          # Vite dev server → http://localhost:5173
npm run build        # production build → dist/
npm run lint         # oxlint
```

### Git / Deploy
```powershell
# Stage, commit, push — both Render (backend) and Vercel (frontend) auto-deploy on push to main
git -C "c:\Users\VIRAT SAROJ\.vscode\CodexCampus" add <files>
git -C "c:\Users\VIRAT SAROJ\.vscode\CodexCampus" commit -m "your message"
git -C "c:\Users\VIRAT SAROJ\.vscode\CodexCampus" push origin main
# NOTE: Git will show "remote: This repository moved" warning — this is HARMLESS, push still succeeds.
```

### Validation before pushing
```powershell
cd frontend; npm run build   # must pass with no errors
node --check backend/routes/projects.js  # syntax check any changed backend file
```

---

## 11. Completed Features (all live on Vercel + Render)

1. **OTP-gated registration** — student and faculty flows; email domain gating; college request + admin approve.
2. **Login** — email + password → JWT.
3. **Forgot password** — OTP to current email → reset password.
4. **Faculty "Request department code"** — inline panel in LoginModal → `POST /api/auth/request-faculty-code` → admin email.
5. **Email pre-check** — `POST /api/auth/check-email` called before sending OTP; shows "already registered" error instantly.
6. **Add to Vault** — multi-section form (basic info, tech details, handover notes); JSON POST to `POST /api/projects`; transaction across 3 tables; redirects to dashboard on success.
7. **Explore Vault** — grid of project cards; search; tech stack (checkbox multi-select), project status (checkbox multi-select), department (radio), graduation year (radio) filters; server-side `department` + `gradYear` filter params; client-side multi-tech + multi-status filter; bookmark toggle; college-specific empty state.
8. **Mobile filter drawer** — filter sidebar hidden on mobile (`hidden md:block`); "Filters" pill button opens bottom-sheet drawer; active filter chips shown with × to remove.
9. **Dashboard** — 3 tabs (`?tab=profile|handovers|saved`); fetches `/api/users/me` on mount (real name, no `?` in avatar); profile overview with pencil-icon OTP-gated edit for mobile/email; handed-over projects list; saved/bookmarked projects list; empty states with CTAs; logout button below tabs.
10. **Mobile validation** — `MOBILE_REGEX = /^(\+\d{1,3})?[6-9]\d{9}$/` enforced in both backend (`auth.js` register, `users.js` PUT /me) and frontend (LoginModal, Dashboard edit modal).
11. **Navbar** — avatar pill is a direct `<Link to="/dashboard">`; `fullName` resolved from both `fullName` (login response) and `full_name` (API response); mobile hamburger menu unchanged.
12. **Favicon** — configured via `frontend/public/favicon_io/` (manifest, apple-touch-icon, 512×512).
13. **`GET /api/users/stats`** — returns `{ handedOver, savedCount }`.
14. **`PUT /api/users/me`** — OTP-gated update for mobile or email.

---

## 12. In-Progress Feature — File Upload (NOT YET IMPLEMENTED)

This is the task interrupted mid-session. **Zero code has been written for this feature yet.**

### Goal
Allow users to optionally attach a project document (PDF, PPT, PPTX, or README.md, ≤ 5 MB) when submitting a project. Files are stored in **Supabase Storage** (private bucket). The file URL is stored in `projects.doc_url`. Project cards show a "📄 View Report" link when a doc is attached.

### Why Supabase Storage
- Render filesystem is **ephemeral** — any file written to disk is lost on redeploy.
- The project already uses Supabase for PostgreSQL, so Supabase Storage uses the same dashboard/account.
- Free tier: 1 GB storage.
- Files in a private bucket require a **signed URL** (time-limited). Never expose the raw storage URL.

### Admin Manual Steps (must be done before code works)

1. **Supabase Dashboard → Storage → New Bucket**
   - Name: `project-docs`
   - Toggle: **Private** (not public)

2. **Supabase Dashboard → Settings → API**
   - Copy `Project URL` → will be `SUPABASE_URL`
   - Copy `service_role` key (NOT the `anon` key) → will be `SUPABASE_SERVICE_KEY`

3. **Supabase SQL Editor** — run:
   ```sql
   ALTER TABLE projects ADD COLUMN doc_url TEXT;
   ```

4. **Render Dashboard → Environment** — add:
   - `SUPABASE_URL` = your project URL
   - `SUPABASE_SERVICE_KEY` = your service_role key

### Backend Changes Required

**A. Install packages (in `backend/`):**
```powershell
npm install multer @supabase/supabase-js file-type
```

**B. New file: `backend/middleware/upload.js`**
```js
// multer with memoryStorage (no disk), 5 MB limit, MIME whitelist
const multer = require('multer');
const storage = multer.memoryStorage();
const ALLOWED_MIME = new Set([
  'application/pdf',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/markdown', 'text/plain', // for .md files
]);
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: (req, file, cb) => {
    if (ALLOWED_MIME.has(file.mimetype)) cb(null, true);
    else cb(new Error('Only PDF, PPT, PPTX, or Markdown files are allowed'));
  },
});
module.exports = upload;
```

**C. Update `backend/routes/projects.js`**

- Add `@supabase/supabase-js` Supabase client (service_role key) at top.
- Change `POST /api/projects` to use `upload.single('docFile')` middleware.
- After inserting the project row and getting `projectId`:
  - If `req.file` is present, validate actual buffer MIME with `file-type` package.
  - Upload to Supabase Storage: `project-docs/{projectId}/{uuid}.{ext}`.
  - Store the returned path as `doc_url` in the projects row.
- Add new route `GET /api/projects/:id/doc`:
  - Requires auth.
  - Generates a **signed URL** (60-min expiry) from the stored path.
  - Returns `{ url: signedUrl }`.
  - Never expose the raw `doc_url` storage path directly.

**D. Update `backend/.env.example`**
```
SUPABASE_URL=
SUPABASE_SERVICE_KEY=
```

### Frontend Changes Required

**A. `frontend/src/utils/api.js` — add `postForm`:**
```js
postForm: (path, formData) =>
  fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    headers: {
      // NO Content-Type — browser sets multipart boundary automatically
      ...(localStorage.getItem('token') ? { Authorization: `Bearer ${localStorage.getItem('token')}` } : {}),
    },
    body: formData,
  }).then((r) => r.json()),
```

**B. `frontend/src/pages/AddToVault.jsx`**
- Add new state: `const [docFile, setDocFile] = useState(null)`.
- Add section **"4. Project Documentation (optional)"** with:
  - `<input type="file" accept=".pdf,.ppt,.pptx,.md">` styled like existing inputs.
  - Show selected filename + size below the input.
  - Client-side validation: reject if > 5 MB, show error.
- Change `handleSubmit` to build a `FormData` object instead of a plain JSON payload:
  ```js
  const fd = new FormData();
  fd.append('title', form.title.trim());
  // ... append all other text fields ...
  fd.append('techStacks', JSON.stringify(techStacksArray));  // or repeat keys
  fd.append('teamEmails', JSON.stringify(teamEmailsArray));
  if (docFile) fd.append('docFile', docFile);
  const data = await api.postForm('/api/projects', fd);
  ```
- The backend currently receives `req.body` for JSON fields. With `multipart/form-data`, `multer` will parse text fields into `req.body` and the file into `req.file`. Arrays (`techStacks`, `teamEmails`) sent as JSON strings need `JSON.parse()` on the backend.

**C. `frontend/src/pages/ExploreVault.jsx` — project card**
- After the existing `{p.live_link && <a href...>}` block, add:
  ```jsx
  {p.doc_url && (
    <a href={`${BASE_URL}/api/projects/${p.id}/doc`}
      target="_blank" rel="noopener noreferrer"
      className="mt-1 flex items-center space-x-1 text-xs text-blue-400 hover:underline"
      onClick={async (e) => {
        e.preventDefault();
        const token = localStorage.getItem('token');
        const res = await fetch(`${BASE_URL}/api/projects/${p.id}/doc`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const { url } = await res.json();
        if (url) window.open(url, '_blank');
      }}
    >
      <span>📄</span><span>View Report</span>
    </a>
  )}
  ```
  Import `BASE_URL` from `../utils/api`.

**D. `frontend/src/pages/Dashboard.jsx` — `ProjectCard` sub-component**
- Same "📄 View Report" signed-URL link as in ExploreVault.
- The `ProjectCard` component is defined at the bottom of `Dashboard.jsx` (around line 419).
- After the existing `{p.live_link && ...}` anchor, add the same doc_url link.

### Key Technical Constraints
- `multer.memoryStorage()` — never write to disk (Render ephemeral FS).
- Use `file-type` to validate actual buffer MIME, not just the file extension (spoofing protection).
- Store only the **storage object path** (e.g. `project-docs/42/uuid.pdf`) in `doc_url`, never a raw signed URL (they expire).
- The `GET /api/projects/:id/doc` route generates a fresh signed URL on each request.
- Frontend fetch for doc uses `Authorization` header — cannot use a plain `<a href>` because the route is authenticated.

---

## 13. Known TODOs / Incomplete Features

| # | Feature | Status |
|---|---|---|
| 1 | **File upload** | ⚠️ In progress — see Section 12 |
| 2 | **ContactModal backend** | `ContactModal.jsx` fakes a "sent" state. Needs `POST /api/contact` → Resend email to admin |
| 3 | **College filter UI in ExploreVault** | Backend supports `?college=` param but no UI input for it |
| 4 | **Profile photo** | `profile_photo` column exists in DB but no upload UI or endpoint |
| 5 | **Multi-tech SQL filter** | When ≥2 techs selected, client does in-memory pass. Backend only handles single `tech` param |
| 6 | **Security test assertion** | `security.test.js` line ~43 expects `'valid institutional email'` in error but actual message may differ — review |

---

## 14. Security Notes

- JWT secret is **required** — server refuses to start without `JWT_SECRET` env var.
- CORS is locked to `FRONTEND_URL` in production.
- Global rate limit: 150 req / 15 min per IP. Auth routes: 10 req / hr per IP.
- All SQL queries use **parameterised placeholders** (`$1, $2, ...`) — no string interpolation.
- Passwords hashed with bcrypt, salt rounds = 10.
- Helmet sets `X-Frame-Options`, `Strict-Transport-Security`, `X-Content-Type-Options`, etc.
- Admin approval link is a **secret one-time token** (`crypto.randomBytes(32).toString('hex')`).
- File uploads: validate MIME from buffer (`file-type`), not from `file.mimetype` alone; store in private bucket; serve only via short-lived signed URLs.

---

## 15. Deployment Configuration

### Backend — Render (`render.yaml`)
- Service name: `codexcampus-backend`
- Root dir: `backend/`
- Build: `npm install`
- Start: `node server.js`
- Health check: `GET /api/health`
- Secrets (set in Render dashboard, not in file): `JWT_SECRET`, `DATABASE_URL`, `RESEND_API_KEY`, `FRONTEND_URL`, `BACKEND_URL`, `ADMIN_EMAIL`
- Pending secrets (not yet added): `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`

### Frontend — Vercel (`frontend/vercel.json`)
- All routes rewrite to `/index.html` (SPA mode).
- Build env: `VITE_API_URL=https://codexcampus.onrender.com`
- Production URL: `https://codexcampus.vercel.app`

---

## 16. Quick Reference — File-to-Feature Map

| Feature | Files |
|---|---|
| OTP flow + domain gating | `backend/routes/auth.js`, `backend/utils/email.js`, `frontend/src/components/LoginModal.jsx` |
| Forgot password | `backend/routes/auth.js` (forgot-password + reset-password routes), `frontend/src/components/LoginModal.jsx` (mode='forgot') |
| Faculty code request | `backend/routes/auth.js` (request-faculty-code), `backend/utils/email.js` (sendFacultyCodeRequestNotification), `frontend/src/components/LoginModal.jsx` |
| Email pre-check | `backend/routes/auth.js` (check-email), `frontend/src/components/LoginModal.jsx` |
| College domain request + admin approval | `backend/routes/auth.js` (request-college + approve-college), `backend/utils/email.js` |
| Project vault — browse + filter + bookmark | `backend/routes/projects.js` (GET /), `backend/routes/users.js` (saved), `frontend/src/pages/ExploreVault.jsx` |
| Add project to vault | `backend/routes/projects.js` (POST /), `frontend/src/pages/AddToVault.jsx` |
| File upload for projects | `backend/middleware/upload.js` (NEW), `backend/routes/projects.js` (POST / + GET /:id/doc), `frontend/src/utils/api.js` (postForm), `frontend/src/pages/AddToVault.jsx`, `frontend/src/pages/ExploreVault.jsx`, `frontend/src/pages/Dashboard.jsx` |
| User dashboard | `backend/routes/users.js`, `backend/routes/projects.js` (GET /me), `frontend/src/pages/Dashboard.jsx` |
| OTP-gated profile edit | `backend/routes/users.js` (PUT /me), `frontend/src/pages/Dashboard.jsx` (edit modal) |
| Auth guard | `backend/middleware/authMiddleware.js`, `frontend/src/components/ProtectedRoute.jsx` |
| DB schema | `backend/db/init.js` |
| DB connection | `backend/db/index.js` |
| API base URL config | `frontend/src/utils/api.js`, `frontend/vercel.json` |
| Security tests | `backend/tests/security.test.js` |

---

*Last updated after session cutover. Resume at Section 12 — file upload feature implementation.*
