# SuperAdmin Panel & Vault Enhancement Plan

## Top-Level Overview

### Goal
Activate, harden, and extend the SuperAdmin system on CodexCampus — routing the existing AdminDashboard, expanding "Add to Vault" for superadmin-exclusive post types, showing contextual user-facing UI for each post type, adding a private IdeaVault section, and implementing zero-cost automation for the admin workflow.

### Scope
- **Frontend:** Route `/admin`, superadmin-only guard, new post type forms in AddToVault, contextual post cards + action forms in ExploreVault/ProjectDetail, IdeaVault tab in AdminDashboard
- **Backend:** New DB columns/tables, new API routes for post type management, applications inbox, IdeaVault CRUD, acknowledgement tracking
- **Automation:** In-process scheduled jobs (no paid service) for OTP cleanup, ping keepalive, stale request flagging — all already at zero extra infra cost

### Core Principles
- **Zero regression**: All existing student/faculty flows are untouched; all new code is additive
- **Free tier safe**: No new emails on user-triggered events; no new storage buckets; no paid scheduling services
- **Role-gated at every layer**: All new admin routes require `role === 'superadmin'`; frontend shows admin UI only when `user.role === 'superadmin'`

### Confirmed Design Decisions (from user review)
1. **6 post types confirmed**: `project`, `hq_post`, `announcement`, `notice`, `problem_statement`, `hackathon`
2. **Applications inbox**: Separate sub-tabs per post type — HQ Applications, Hackathon Applications, Problem Statement Applications (mirrors Contributions vs Maintainers pattern)
3. **IdeaVault "Publish" button**: Add a stub "Publish to Platform" button; clicking it requires superadmin password confirmation before submitting (strict modal: password field + confirm button, cancel aborts completely)
4. **Apply button label**: "Apply Now" (not just "Apply")
5. **Hidden fields on user-facing view**: If superadmin left a field blank at post creation time, that field section is completely hidden from user-facing post detail — never rendered as an empty label or placeholder

### UX Constraints — Must Not Repeat (hard rules for all new modals and forms)
- **No background scroll lock**: When any modal opens, `document.body` must NOT get `overflow: hidden`; page stays scrollable behind the modal
- **No "back to top" jump**: Opening/closing a modal must not change `window.scrollY` in any way; use `position: fixed` on the overlay, never manipulate scroll position
- **No autofill exposure**: All new forms must have `autoComplete="off"` on the `<form>` element and `autoComplete="new-password"` on sensitive fields; pre-filled values (name, email from localStorage) are set via `defaultValue` + `readOnly` where the user should not change them
- **No text pre-selection**: On modal open, no `input.select()` or `input.focus()` calls that cause the browser to highlight/select existing text
- **No overlapping z-index**: All new modals use `z-50`; the overlay is `fixed inset-0 z-50 flex items-center justify-center`; never nest two modals at the same z-level; the bug report button sits at `z-40` (already existing) — admin modals must not cover it unless intentional
- **Form window must fully close on Cancel**: Cancel / close-X must reset ALL local state in that modal (form values, error messages, loading flags) before unmounting — use a key-reset pattern or explicit state reset in the close handler

### Approach
- Extend `projects` table with a `post_type` discriminator column
- Add new tables: `admin_applications`, `post_acknowledgements`, `idea_vault`
- All new post types use the same `projects` table row — differentiated by `post_type`
- User-visible UI rendered conditionally per `post_type` on project cards and detail pages
- Scheduling via `setInterval` in `server.js` startup (no cron daemon, no paid tier)

---

## Sub-Task 1 — Route and Guard the Admin Dashboard

**Status:** `[ ] pending`

**Intent**
The `AdminDashboard.tsx` component is complete but has no route in `App.tsx`. This sub-task activates it with a superadmin-only frontend guard so no student or faculty user can access `/admin`.

**Expected Outcomes**
- Navigating to `/admin` as a superadmin shows the AdminDashboard
- Navigating to `/admin` as any other role silently redirects to `/`
- The Navbar shows a visible "Admin" link only when `user.role === 'superadmin'`
- No existing routes or components are changed

**Todo List**
1. Create `AdminRoute.tsx` component (sibling to `ProtectedRoute.tsx`) — checks `localStorage.user.role === 'superadmin'`; if not, redirect to `/`
2. In `App.tsx`, import `AdminDashboard` and `AdminRoute`, add `<Route path="/admin" element={<AdminRoute><AdminDashboard /></AdminRoute>} />` inside `<Routes>`
3. In `Navbar.tsx`, add a conditional "Admin Panel" link visible only when `user.role === 'superadmin'`
4. Verify no other changes are needed to existing routes

**Relevant Context**
- `frontend/src/App.tsx` — add import + route at line ~53 after existing protected block
- `frontend/src/components/ProtectedRoute.tsx` — pattern to follow for `AdminRoute.tsx`
- `frontend/src/components/Navbar.tsx` — role-conditional link already done for faculty; follow same pattern
- `frontend/src/pages/AdminDashboard.tsx` — component is ready, no changes needed here

---

## Sub-Task 2 — Database: Add `post_type` Discriminator and New Tables

**Status:** `[ ] pending`

**Intent**
Extend the existing `projects` table with a `post_type` column so all post types share one table. Add three new tables: `admin_applications` (for HQ/Hackathon/ProblemStmt applicants), `post_acknowledgements` (for Announcement/Notice "read" tracking), and `idea_vault` (private superadmin ideas).

**Expected Outcomes**
- `projects.post_type` column exists with values: `'project'` (default, all existing rows), `'hq_post'`, `'announcement'`, `'notice'`, `'problem_statement'`, `'hackathon'`
- `admin_applications` table holds applicant submissions per post
- `post_acknowledgements` table holds user-level acknowledgement per post
- `idea_vault` table holds private superadmin entries
- All existing `projects` rows have `post_type = 'project'` (backfill via migration)
- No existing queries break (all existing queries implicitly filter or include the new column without side effects)

**Todo List**
1. In `backend/db/migrate_v2-v7.js` (or a new `migrate_v8.js`), add:
   - `ALTER TABLE projects ADD COLUMN IF NOT EXISTS post_type VARCHAR(30) DEFAULT 'project'`
   - `UPDATE projects SET post_type = 'project' WHERE post_type IS NULL`
   - `UPDATE projects SET post_type = 'hq_post' WHERE is_hq_post = true`
   - `CREATE TABLE IF NOT EXISTS admin_applications (id SERIAL PRIMARY KEY, post_id INT REFERENCES projects(id) ON DELETE CASCADE, post_type VARCHAR(30), applicant_name VARCHAR(200), applicant_email VARCHAR(200), applicant_mobile VARCHAR(20), current_year VARCHAR(20), college_name VARCHAR(200), linkedin_url VARCHAR(300), github_url VARCHAR(300), resume_link VARCHAR(300), message TEXT, status VARCHAR(20) DEFAULT 'pending', admin_note TEXT, created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ DEFAULT NOW())`
   - `CREATE TABLE IF NOT EXISTS post_acknowledgements (post_id INT REFERENCES projects(id) ON DELETE CASCADE, user_id INT REFERENCES users(id) ON DELETE CASCADE, acknowledged_at TIMESTAMPTZ DEFAULT NOW(), PRIMARY KEY (post_id, user_id))`
   - `CREATE TABLE IF NOT EXISTS idea_vault (id SERIAL PRIMARY KEY, title VARCHAR(300) NOT NULL, description TEXT, category VARCHAR(100), priority VARCHAR(20) DEFAULT 'medium', status VARCHAR(30) DEFAULT 'idea', tags TEXT, notes TEXT, target_release VARCHAR(100), created_at TIMESTAMPTZ DEFAULT NOW(), updated_at TIMESTAMPTZ DEFAULT NOW())`
2. Run the migration once against the Supabase database

**Relevant Context**
- `backend/db/migrate_v2-v7.js` — existing migration pattern; follow same style
- `backend/db/index.js` — pg Pool used for all queries
- Existing `is_hq_post` boolean column is preserved; `post_type` is a parallel discriminator for finer typing

---

## Sub-Task 3 — Backend: Extend Post Creation API for All Post Types

**Status:** `[ ] pending`

**Intent**
The existing `POST /api/projects` creates student projects and HQ posts. Extend it to accept the new `post_type` values and their specific fields. Only superadmin can create non-`project` post types. Add backend validation for each type's required fields.

**Expected Outcomes**
- `POST /api/projects` with `post_type: 'announcement'|'notice'|'hackathon'|'problem_statement'` only succeeds if `req.user.role === 'superadmin'`
- Each type saves its relevant attributes into the existing `projects` columns (reusing existing nullable columns where semantically appropriate)
- The explore query (`GET /api/projects`) returns `post_type` in the response payload
- A `GET /api/projects/:id` returns `post_type` so the detail page can render the correct UI

**Todo List**
1. In `backend/routes/projects.js`, in the `POST /` handler: check if `post_type` is non-`project`; if so, require `req.user.role === 'superadmin'` (403 otherwise)
2. Save `post_type` to the INSERT statement
3. In the `GET /` (explore) query, add `post_type` to the SELECT list
4. In the `GET /:id` (detail) query, add `post_type` to the SELECT list
5. Add a `target_audience` column approach: reuse existing `hq_audience` column (`both`/`students`/`faculty`) for all post types (not just HQ) and `hq_visibility` + `hq_post_colleges` for college targeting — document this reuse in a code comment
6. In `GET /api/projects` (explore), add a server-side filter: if `post_type` is `announcement`/`notice`, check that the logged-in user's role matches `hq_audience` and their college matches the visibility rules — non-matching posts are excluded from the response (audience enforcement without a separate query)

**Relevant Context**
- `backend/routes/projects.js` — lines 1–150 for existing POST and GET handlers
- `projects` table already has `hq_audience`, `hq_visibility`, `hq_post_colleges`, `skills_required`, `roles_needed`, `stipend_amount`, `duration` — all can be reused for the new types
- `backend/middleware/authMiddleware.js` — `req.user.role` is available

---

## Sub-Task 4 — Backend: Admin Applications API

**Status:** `[ ] pending`

**Intent**
Create REST endpoints for submitting and managing applications to HQ/Hackathon/ProblemStatement posts. Submission is open to any logged-in user; management (list, status update, note, delete, export) is superadmin-only.

**Expected Outcomes**
- `POST /api/projects/:id/apply` — logged-in user submits application (no email sent, silent)
- `GET /api/admin/applications` — superadmin lists all applications with filters (post_id, status, post_type)
- `PUT /api/admin/applications/:id` — superadmin updates status and/or admin_note
- `DELETE /api/admin/applications/:id` — superadmin hard-deletes
- Export hook added to the existing `/api/admin/export` route (type=applications)
- Duplicate application prevention: one application per user per post

**Todo List**
1. In `backend/routes/projects.js`, add `POST /:id/apply` handler: validate fields, check for duplicate, INSERT into `admin_applications`
2. In `backend/routes/admin.js`, add:
   - `GET /applications` with filters `post_id`, `post_type`, `status`, pagination
   - `PUT /applications/:id` for status + admin_note update
   - `DELETE /applications/:id`
3. In the existing `/api/admin/export` handler, add `type=applications` branch that returns CSV of applications (follows exact same pattern as existing users/projects/contributions export)
4. In `backend/routes/projects.js` apply handler, for `hackathon` post type: do not require linkedin/resume/message fields (make them nullable/optional at DB level, which they already are)

**Relevant Context**
- `backend/routes/admin.js` lines 407–600 — contributions and maintainers pattern is nearly identical; copy/adapt
- `backend/routes/projects.js` lines 1–210 — existing POST handler and project fetch pattern

---

## Sub-Task 5 — Backend: Post Acknowledgement API

**Status:** `[ ] pending`

**Intent**
Allow users to mark Announcement/Notice posts as "acknowledged/read" — stored in `post_acknowledgements` table. No email, no side effects, zero Resend usage. SuperAdmin can see acknowledgement counts per post in the admin panel.

**Expected Outcomes**
- `POST /api/projects/:id/acknowledge` — idempotent (re-acknowledging same post is a no-op)
- `GET /api/projects/:id` returns `acknowledged: true|false` for the current user
- `GET /api/admin/posts/:id/acknowledgements` — superadmin sees total count and list of who acknowledged

**Todo List**
1. In `backend/routes/projects.js`, add `POST /:id/acknowledge`: INSERT INTO `post_acknowledgements (post_id, user_id)` with ON CONFLICT DO NOTHING (idempotent)
2. In the `GET /:id` detail handler, add a LEFT JOIN on `post_acknowledgements` for the current user to return `acknowledged: boolean`
3. In `backend/routes/admin.js`, add `GET /posts/:id/acknowledgements` returning count + user list (paginated)

**Relevant Context**
- Pattern of `saved_projects` table (which is also a user-post join with idempotent insert) in `backend/routes/users.js`

---

## Sub-Task 6 — Backend: IdeaVault API

**Status:** `[ ] pending`

**Intent**
Full CRUD for the private IdeaVault — only superadmin can access these endpoints.

**Expected Outcomes**
- `GET /api/admin/ideas` — list ideas with optional filter by status/category/priority
- `POST /api/admin/ideas` — create idea
- `PUT /api/admin/ideas/:id` — update idea fields
- `DELETE /api/admin/ideas/:id` — delete idea

**Todo List**
1. In `backend/routes/admin.js`, add four handlers for `idea_vault` CRUD:
   - GET with filters on status, category, priority
   - POST with fields: title, description, category, priority, status, tags, notes, target_release
   - PUT (full update, PATCH semantics)
   - DELETE
2. All four handlers guarded by `requireSuperAdmin` middleware (already available in the file)

**Relevant Context**
- `backend/routes/admin.js` — all existing endpoints follow the same guard + async pattern; append to bottom before `module.exports`
- IdeaVault table schema defined in Sub-Task 2

---

## Sub-Task 7 — Frontend: Superadmin "Add to Vault" — All Post Types

**Status:** `[ ] pending`

**Intent**
The existing `AddToVault.tsx` has one superadmin section (HQ Post). Extend it to offer a **post type selector** with type-specific field sections. The regular student form is completely unchanged. Target Audience (role + college scope) is configurable per post and hidden from all other users.

**Expected Outcomes**
- When `user.role === 'superadmin'`, a "Post Type" selector appears at the top of the form
- Selecting `project` renders the unchanged existing student form
- Selecting `hq_post` renders the existing HQ Post form (with improvements)
- Selecting `announcement`, `notice`, `problem_statement`, `hackathon` each renders a tailored form section with the right fields
- Every type shows the **Target Audience panel** (role: students/faculty/both + college scope: all/selected)
- Students and faculty never see the post type selector or Target Audience panel
- On submit, `post_type` is included in the POST body

**Form Fields Per Type:**

| Post Type | Core Fields | Extra Fields |
|---|---|---|
| project | title, description, coreProblem, whatWorks, knownBugs, status, liveLink, tech, team, evalCode | — |
| hq_post | title, description, skillsRequired, rolesNeeded, stipend, duration, liveLink | Target Audience |
| announcement | title, description | Target Audience, optional expiry date |
| notice | title, description, urgency level (info/warning/critical) | Target Audience, optional expiry date |
| problem_statement | title, description, coreProblem, skillsRequired, duration | Target Audience |
| hackathon | title, description, duration, liveLink (registration link), deadline | Target Audience |

**Todo List**
1. In `AddToVault.tsx`, wrap the entire form in a post-type-aware branch: if `isSuperAdmin`, show post type selector above the form
2. Extract the Target Audience panel into a small reusable section component inside the file (not a separate file — it's only used here)
3. Add form state fields for: `postType`, `urgencyLevel`, `deadline`, `expiryDate`
4. Add type-specific validation before submit (e.g., `hackathon` requires `liveLink` as registration URL, `deadline` required)
5. Include `post_type`, `target_audience`, and type-specific fields in the form submission payload
6. Existing student/faculty path: no changes, exactly as before

**Relevant Context**
- `frontend/src/pages/AddToVault.tsx` — `isSuperAdmin` already computed at line 40; `hq` state already tracks visibility/audience
- Follow existing conditional rendering pattern (the `{isSuperAdmin && ...}` block starting at line ~62)

---

## Sub-Task 8 — Frontend: Contextual Post Cards and Action UI in ExploreVault

**Status:** `[ ] pending`

**Intent**
Users browsing the vault see post cards. Each card should visually differentiate by type and show the correct action. Students/faculty never see Target Audience settings. Posts that don't match the user's audience are already filtered server-side (Sub-Task 3) — the UI just needs to render what comes back correctly.

**Expected Outcomes**
- Project cards look exactly as they do today (no change)
- HQ Post / Hackathon / Problem Statement cards show a prominent type badge and an "Apply Now" button
- Announcement / Notice cards show the post type badge and an "Acknowledge" button (turns to "✓ Read" after clicking — stored locally + via API)
- IdeaVault entries are never shown in Explore (filtered at API level)
- A new filter chip "Post Type" appears in ExploreVault filters to let users filter by type
- **Blank-field hiding**: Any field the superadmin left empty at post creation is completely absent from the user-facing card and detail view — no empty label, no dash, no placeholder rendered

**Todo List**
1. In `ExploreVault.tsx`, add a `postType` filter chip to the filter panel (alongside existing status/tech filters)
2. In the project card render, add a `post_type` badge renderer: maps type → label + color (e.g., "📢 Announcement" in amber, "🏆 Hackathon" in purple, "⚡ Notice" in red)
3. Add action button logic per card:
   - `hq_post | problem_statement | hackathon` → **"Apply Now"** button → opens ApplyModal (Sub-Task 9)
   - `announcement | notice` → "Acknowledge" button → calls `POST /api/projects/:id/acknowledge`, button state changes to "✓ Read" (also initialise state from project's `acknowledged` field returned by API)
   - `project` → existing "View Details" / bookmark behavior unchanged
4. For every field rendered in the post card or detail view, wrap with a truthiness check: only render the field's row/section if the value is a non-empty string (not null, not undefined, not empty string `""`)

**Relevant Context**
- `frontend/src/pages/ExploreVault.tsx` — existing filter + card render pattern
- The `acknowledged` boolean per project will be returned by the API after Sub-Task 3/5

---

## Sub-Task 9 — Frontend: Apply Modal and Acknowledgement Flow

**Status:** `[ ] pending`

**Intent**
Build the "Apply Now" modal that users see when they click the button on HQ/Hackathon/ProblemStatement posts. Hackathon type shows a lighter field set. All UX constraints from the Core Principles section are strictly enforced here.

**Expected Outcomes**
- Apply Now modal shows correct fields based on `post_type` of the target post
- Fields pre-filled from `localStorage.user` are displayed but NOT editable (readOnly) so the user cannot accidentally change their own name/email/college — removes autofill risk
- Form validates required fields before submission; error shown inline, no page scroll
- On successful submit, button changes to "✓ Applied" and modal closes cleanly
- No email is sent; silent submission to `admin_applications` table
- Modal overlay is `position: fixed`, does NOT add `overflow: hidden` to body, does NOT call `scrollTo(0,0)`
- Cancel / close-X resets all local state (form values, errors, loading) before unmounting
- `<form autoComplete="off">` on the form element; editable inputs have `autoComplete="off"`
- Acknowledge flow (Announcement/Notice) is a single button click with instant optimistic toggle — no modal required

**Todo List**
1. Create `frontend/src/components/ApplyModal.tsx`:
   - Props: `postId`, `postType`, `postTitle`, `onClose` — pass a numeric `key` from parent to force full remount on open (state reset guaranteed)
   - Read-only pre-filled fields: `applicantName` (from `localStorage.user.fullName`), `applicantEmail` (from `localStorage.user.email`), `collegeName` (from `localStorage.user.college_name`) — rendered as styled read-only inputs, NOT hidden
   - User-editable fields: `mobile`, `currentYear`, `linkedinUrl` (hidden for `hackathon`), `githubUrl`, `resumeLink` (hidden for `hackathon`), `message` (hidden for `hackathon`)
   - `<form autoComplete="off">` — no browser autocomplete on any field
   - Overlay: `fixed inset-0 z-50 flex items-start justify-center overflow-y-auto py-8` — modal card is scrollable within the overlay, page scroll is unaffected
   - Close handler: clears all form state then calls `onClose`
   - Submit calls `POST /api/projects/:postId/apply`; on success show inline success message, call `onClose` after 1.5s
2. In `ExploreVault.tsx` and `ProjectDetail.tsx`, wire the "Apply Now" button to open `ApplyModal` with a new `key={Date.now()}` on each open to guarantee clean mount
3. Acknowledgement: in-line button handler calls `POST /api/projects/:id/acknowledge`, toggling local `acknowledged` state per post id in a `Set` — no modal opened

**Relevant Context**
- `frontend/src/components/LoginModal.tsx` — modal pattern reference; but note: the NEW modal must NOT copy any body scroll-lock behavior if it exists there
- `frontend/src/utils/api.ts` — `api.post` helper

---

## Sub-Task 10 — Frontend: AdminDashboard — Applications Tab + IdeaVault Tab

**Status:** `[ ] pending`

**Intent**
Add two new tabs to `AdminDashboard.tsx`:
1. **Applications** — separate sub-tabs per post type (HQ / Hackathon / Problem Statement), each showing applicants with status management, admin notes, and CSV export
2. **IdeaVault** — completely private CRUD for superadmin ideas/plans, with a password-confirmed "Publish to Platform" stub button

**Expected Outcomes**
- "Applications" tab appears in the tab bar; inside it, three sub-tabs: "HQ Applications", "Hackathon Applications", "Problem Statement Applications" (mirrors the Contributions vs Maintainers two-tab pattern)
- Each sub-tab: filterable by status, per-item status update (pending → reviewed → accepted/rejected) + admin_note + delete, CSV export button
- "IdeaVault" tab appears with a lock icon and a distinct visual treatment
- Ideas show: title, description, category, priority (color-coded), status badge, tags, notes, target_release
- "Publish to Platform" button on each idea: clicking opens a strict confirmation modal — password field (`autoComplete="new-password"`), Confirm/Cancel; Cancel closes modal and resets state fully; Confirm calls stub endpoint (backend marks idea as publish-requested, no further action in this plan)
- IdeaVault creation/edit form: inline expand (no page jump), all UX constraints applied — no scroll lock, no autofill, no text pre-selection

**Todo List**
1. In `AdminDashboard.tsx`, add two entries to the `TABS` array: `{ id: 'applications', label: 'Applications', icon: ClipboardList }` and `{ id: 'ideavault', label: 'IdeaVault', icon: Lock }`
2. Add `ApplicationsTab` component inside `AdminDashboard.tsx`:
   - Internal `subTab` state: `'hq_post' | 'hackathon' | 'problem_statement'`
   - Sub-tab selector follows exact same pattern as `RequestsTab` college/faculty selector
   - Each sub-tab fetches `GET /api/admin/applications?post_type=<subTab>` with status filter + pagination
   - Per-item: status select dropdown + "Save" button, admin_note textarea + "Save" button, Trash delete button
   - Export CSV button per sub-tab: calls `/api/admin/export?type=applications&post_type=<subTab>`
3. Add `IdeaVaultTab` component inside `AdminDashboard.tsx`:
   - "New Idea" button toggles an inline form section at top (no modal, no scroll jump — form appears in document flow)
   - Per-idea card: title, description (truncated), category, priority badge, status badge, tags, target_release
   - Edit button: expands the same inline form pre-filled with idea data (key-reset on each edit open)
   - Delete button: inline confirmation text (no modal) — "Are you sure? [Yes, Delete] [Cancel]"
   - "Publish to Platform" button: opens a `PasswordConfirmModal` (separate small component): overlay `fixed inset-0 z-50`, password input `autoComplete="new-password"`, no `overflow:hidden` on body, Cancel fully resets state, Confirm calls `PUT /api/admin/ideas/:id/publish-request`
4. Render `{tab === 'applications' && <ApplicationsTab />}` and `{tab === 'ideavault' && <IdeaVaultTab />}` in the tab renderer

**Relevant Context**
- `frontend/src/pages/AdminDashboard.tsx` — `ContributionsTab` (lines ~407+) is the closest pattern for ApplicationsTab
- Import `ClipboardList` and `Lock` from `lucide-react`

---

## Sub-Task 11 — Backend: Free-Tier Automation (Zero Extra Cost)

**Status:** `[ ] pending`

**Intent**
Implement platform health automation using only in-process `setInterval` in `server.js` — no cron daemon, no paid scheduler, no external service. All jobs run inside the existing Render.com free-tier Node process. No new emails are sent.

**Expected Outcomes**
- OTP cleanup: expired OTPs purged from `otps` table every 30 minutes (already partially exists via TTL; this adds a DB-level sweep)
- Stale request auto-flagging: college and faculty requests older than 30 days with status `pending` are auto-updated to `auto_expired` status (no email, just DB flag)
- Post expiry: projects with `post_type` in `announcement/notice/hackathon` and a non-null `expires_at` column that has passed are soft-deleted (status set to `archived`) — checked every 6 hours
- Keepalive ping: `SELECT 1` to Supabase every 4 minutes (already exists as `/api/ping` route; this ensures it runs even if no HTTP traffic)
- All jobs log to `console.log` with timestamps; no external logging service

**Todo List**
1. Add `expires_at TIMESTAMPTZ` column to `projects` table via migration (nullable; only set on announcement/notice/hackathon posts by superadmin)
2. In `backend/server.js`, after `app.listen(...)`, add four `setInterval` blocks:
   - Every 30 min: `DELETE FROM otps WHERE expires_at < NOW()`
   - Every 6 hours: `UPDATE projects SET status = 'Archived' WHERE post_type IN ('announcement','notice','hackathon') AND expires_at IS NOT NULL AND expires_at < NOW()`
   - Every 24 hours: `UPDATE college_requests SET status = 'auto_expired' WHERE status = 'pending' AND created_at < NOW() - INTERVAL '30 days'` and same for `faculty_requests`
   - Every 4 min: `SELECT 1` to db (DB keepalive — replaces the current HTTP ping route dependency)
3. Wrap each interval callback in try/catch to prevent one failure from crashing others
4. Keep the existing `/api/ping` HTTP route as-is for Render health checks

**Relevant Context**
- `backend/server.js` — `app.listen` at the bottom; add intervals after it
- `backend/db/index.js` — `db.query()` is the pool; use it directly
- Existing `/api/ping` and `/api/health` routes are preserved

---

## Sub-Task 12 — Navbar and Routing Polish

**Status:** `[ ] pending`

**Intent**
Final wiring: ensure the Navbar correctly shows Admin Panel link only for superadmin, the AddToVault page is accessible for superadmin from the navbar, and the ProjectDetail page renders post-type-specific UI (Apply / Acknowledge buttons for the correct types).

**Expected Outcomes**
- SuperAdmin sees: "Explore Vault", "Add to Vault", "Admin Panel" in Navbar
- Students see: "Explore Vault", "Add to Vault" (unchanged)
- Faculty sees: "Explore Vault", "Department Projects" (unchanged)
- ProjectDetail page renders the correct CTA (Apply / Acknowledge / nothing) based on `post_type` and user role
- Superadmin viewing their own post in ProjectDetail sees an "Edit Post" button instead of Apply/Acknowledge

**Todo List**
1. Verify `Navbar.tsx` changes from Sub-Task 1 cover the "Admin Panel" link
2. In `ProjectDetail.tsx`, read `post_type` from the fetched project and render:
   - `hq_post | problem_statement | hackathon` + user is not superadmin → "Apply" button (opens ApplyModal)
   - `announcement | notice` + user is not superadmin → "Acknowledge" button
   - superadmin viewing own post → "Edit Post" button (future scope — just placeholder for now)
   - `project` → existing behavior (contribute/maintain buttons) unchanged

**Relevant Context**
- `frontend/src/pages/ProjectDetail.tsx` — existing CTA logic
- `frontend/src/components/Navbar.tsx` — existing role-conditional link logic

---

## Implementation Order

Sub-Tasks must be executed in this order to avoid dependency issues:

```
ST-2 (DB migration)
  → ST-3 (backend post types)
    → ST-11 (automation)
  → ST-4 (backend applications)
  → ST-5 (backend acknowledgements)
  → ST-6 (backend IdeaVault)
ST-1 (route admin panel)
  → ST-10 (admin new tabs)
ST-7 (frontend AddToVault)
  → ST-8 (ExploreVault cards)
    → ST-9 (Apply modal)
      → ST-12 (routing polish)
```

Safe parallel execution groups:
- **Group A (DB + Backend):** ST-2 → ST-3, ST-4, ST-5, ST-6 → ST-11
- **Group B (Frontend Admin):** ST-1 → ST-10
- **Group C (Frontend User-facing):** ST-7 → ST-8 → ST-9 → ST-12

Group B can start after ST-1; Group C can start in parallel with Group A backend work.
