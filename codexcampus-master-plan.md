# CodexCampus Master Plan — Best Website + Super Admin Panel + Department Features

## Top-Level Overview

### Goal
Deliver the best version of CodexCampus: fix all known bugs, build the missing admin panel, add faculty qualification profiles, enforce year-aware group-formation rules (max 4 students per group, max 3 groups per faculty — for 3rd and 4th year only), add a Faculty Stack view visible to relevant-year students, upgrade the login modal to accept personal emails with profile-completion prompts, add automatic file compression, verification tick badges (blue for college email, gold for faculty with department code), and polish the entire frontend into a world-class dark-theme product.

### Scope
- **Bug fixes** — 7 critical bugs from the audit + 11 warnings resolved
- **Login modal upgrade** — Gmail/Hotmail/Outlook accepted with no roll-number barrier at login; profile-completion warning triggered only when a student tries to submit a project without completing their profile
- **Faculty profile** — qualifications, specialisations, visible only to students in the same department; one faculty can belong to multiple departments
- **Year-aware group formation** — max 4 students per group, max 3 groups per faculty — **applies to 3rd and 4th year students only** (major projects + internship details); 2nd year students use the existing simple upload flow unchanged
- **Faculty Stack view** — visible to students of the year(s) the faculty has posted for, and to faculty themselves; if faculty posts "submit projects for 3rd year" then only 3rd year students see that faculty's stack
- **Super Admin Panel** — full Next.js `/admin` frontend, **no link on the main website** (accessed via direct URL only); admin-only features added exclusively inside the panel
- **Verification ticks** — Blue tick for students who signed up with or verified a college (institutional) email; Gold tick for faculty who registered with a valid department code
- **Automatic file compression** — all uploaded images and PDFs are compressed server-side before storage
- **UI/UX polish** — homepage, dashboard, explore vault, project detail page, all missing pages built
- **All existing rubric scheme preserved as-is**
- **All existing evaluation group / marks flow preserved as-is**
- **Zero regression** — every existing student/faculty flow continues to work

### Design Principles
- **Minimal DB changes** — extend `users` table with new columns; reuse `evaluation_groups` for group-project assignment; add `grad_year` range checks for group rules
- **No new dependencies** — Tailwind CSS 4, Lucide icons, Zustand, React Query already present; `sharp` (Node.js) for image compression; `pdf-lib` or `ghostscript` via child_process for PDF compression
- **Dark ink-blue design system** — extend existing CSS variables; every new page follows the same glass-card, blue-accent, Lucide-icon pattern
- **Role gates at every layer** — backend middleware + frontend guards enforce all role-specific views
- **UX constraints** — no body scroll-lock on modals, no scroll-to-top on modal open, no autofill exposure (follow existing LoginModal patterns where good, fix where flagged)

### Clarified Rules Reference
| Rule | Detail |
|------|--------|
| Group formation | 3rd + 4th year students only; max 4 per group, max 3 groups per faculty |
| 2nd year | Unchanged — existing simple project upload flow |
| Personal email login | Accepted; no roll number required at login or signup |
| Profile completion | Prompted (non-blocking warning) when student submits a project without a complete profile |
| Faculty Stack visibility | Only students of the specific year(s) the faculty has targeted in their group post |
| Faculty department | A faculty member can belong to multiple departments |
| Admin panel access | Direct URL only — zero links on main website |
| Blue tick | Students with institutional/college email (verified domain) |
| Gold tick | Faculty who registered with a valid department code |
| File compression | Server-side, automatic, transparent to the user |
| Faculty profile visibility | Department-level only (same college + same department) |

---

## Sub-Task 1 — Critical Bug Fixes (All 7 Critical + Priority Warnings)

**Status:** `[ ] pending`

**Intent**
Resolve every critical bug identified in the audit so the existing platform works correctly before new features are added. These are pre-requisites for all other sub-tasks.

**Expected Outcomes**
- Faculty code emails send successfully (no undefined `domain` crash)
- Old localStorage-only sessions are not locked out of protected routes
- Expired token no longer sends empty Bearer to API silently
- React Query `QueryClient` is properly scoped per request (no data leakage in SSR)
- Bookmarks/saved projects show correctly in Explore Vault and Dashboard
- Domain lookup no longer produces false-positive college matches
- `fullName` / `full_name` dual-field resolved throughout UI

**Todo List**
1. `backend/utils/email.js` line 199 — Fix `domain` undefined: extract domain from `facultyEmail.split('@')[1]` before the call and pass it as the `domain` argument
2. `frontend-next/middleware.ts` — Add fallback: if `cc_token` cookie missing, check `Authorization` header OR accept a `token` query param for legacy sessions; redirect to home with a `?session=expired` flag on old format so the navbar can show a re-login prompt once instead of silently locking out
3. `frontend-next/src/components/features/DashboardClient.tsx` line 61 — Wrap the report fetch in `useAuthStore` token check; if token empty/expired, show "Session expired — please log in again" inline rather than a silent 401
4. `frontend-next/src/app/providers.tsx` — Move `new QueryClient()` inside `useState` initializer (using `useState(() => new QueryClient(...))`) so each server request gets its own instance
5. `frontend-next/src/components/features/ExploreVaultFull.tsx` line 96 — Change `data.saved` → `data.projects` to match the API response key
6. `frontend-next/src/components/features/DashboardClient.tsx` line 102 — Same fix: `data.saved` → `data.projects`
7. `backend/routes/auth.js` line 182 — Replace ILIKE domain fallback with an exact domain match only; if no exact match found, return `DOMAIN_NOT_REGISTERED` (never assign wrong college)
8. `frontend-next/src/types/index.ts` — Consolidate `User` type to use `full_name` only (matches DB column); update all UI references that read `fullName` to use `full_name` with a utility getter

**Relevant Context**
- `backend/utils/email.js` — `sendFacultyCodeIssuedEmail()` function
- `frontend-next/middleware.ts` — `cc_token` cookie check
- `frontend-next/src/app/providers.tsx` — `QueryClient` module-level instantiation
- `frontend-next/src/components/features/ExploreVaultFull.tsx` lines 90–100
- `frontend-next/src/components/features/DashboardClient.tsx` lines 60–110
- `backend/routes/auth.js` lines 175–195

---

## Sub-Task 2 — Database: Faculty Profile + Year-Aware Group Formation Schema

**Status:** `[ ] pending`

**Intent**
Extend the users table with faculty-specific profile columns (qualifications, specialisations, bio, office hours, LinkedIn), multi-department support, email type classification, and verification tick status. Add DB-level enforcement for group rules (3-group cap per faculty, 4-member cap per group) scoped to 3rd and 4th year students only.

**Expected Outcomes**
- `users` table has new nullable columns for faculty profile fields
- `users` has `email_type VARCHAR(20)` to classify institutional vs personal email
- `users` has `is_verified BOOLEAN DEFAULT false` and `verification_type VARCHAR(10)` to store tick status (blue = student institutional email, gold = faculty dept code)
- `faculty_departments` junction table allows one faculty to belong to multiple departments
- Group formation DB triggers scoped to `grad_year` 3 and 4 only (2nd year projects bypass these limits)
- New migration file: `backend/db/migrate_v13.js`

**Todo List**
1. Create `backend/db/migrate_v13.js` with:
   ```sql
   ALTER TABLE users ADD COLUMN IF NOT EXISTS qualifications TEXT;
   ALTER TABLE users ADD COLUMN IF NOT EXISTS specialisations TEXT;
   ALTER TABLE users ADD COLUMN IF NOT EXISTS faculty_bio TEXT;
   ALTER TABLE users ADD COLUMN IF NOT EXISTS office_hours TEXT;
   ALTER TABLE users ADD COLUMN IF NOT EXISTS linkedin_url VARCHAR(300);
   ALTER TABLE users ADD COLUMN IF NOT EXISTS email_type VARCHAR(20) DEFAULT 'institutional';
   ALTER TABLE users ADD COLUMN IF NOT EXISTS is_verified BOOLEAN DEFAULT false;
   ALTER TABLE users ADD COLUMN IF NOT EXISTS verification_type VARCHAR(10);
   -- verification_type: 'blue' (student+institutional email), 'gold' (faculty+dept code)

   CREATE TABLE IF NOT EXISTS faculty_departments (
     faculty_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
     department VARCHAR(200) NOT NULL,
     college_name VARCHAR(200) NOT NULL,
     PRIMARY KEY (faculty_id, department, college_name)
   );
   ```
2. Add DB trigger enforcing max 3 active groups per faculty (3rd+4th year only):
   ```sql
   CREATE OR REPLACE FUNCTION check_faculty_group_limit()
   RETURNS trigger AS $$
   BEGIN
     IF NEW.grad_year >= 3 THEN
       IF (SELECT COUNT(*) FROM evaluation_groups
           WHERE faculty_id = NEW.faculty_id AND deleted_at IS NULL
           AND grad_year >= 3) >= 3 THEN
         RAISE EXCEPTION 'Faculty can handle maximum 3 active groups for 3rd/4th year';
       END IF;
     END IF;
     RETURN NEW;
   END;
   $$ LANGUAGE plpgsql;
   CREATE TRIGGER faculty_group_limit_trigger
   BEFORE INSERT ON evaluation_groups
   FOR EACH ROW EXECUTE FUNCTION check_faculty_group_limit();
   ```
3. Add DB trigger enforcing max 4 members per group (3rd+4th year projects only):
   ```sql
   CREATE OR REPLACE FUNCTION check_group_size_limit()
   RETURNS trigger AS $$
   DECLARE v_year INT;
   BEGIN
     SELECT COALESCE(u.grad_year, 0) INTO v_year
     FROM projects p
     LEFT JOIN users u ON u.id = p.lead_author_id
     WHERE p.id = NEW.project_id;
     IF v_year >= 3 THEN
       IF (SELECT COUNT(*) FROM group_project_emails
           WHERE project_id = NEW.project_id) >= 4 THEN
         RAISE EXCEPTION 'Group cannot have more than 4 members';
       END IF;
     END IF;
     RETURN NEW;
   END;
   $$ LANGUAGE plpgsql;
   CREATE TRIGGER group_size_limit_trigger
   BEFORE INSERT ON group_project_emails
   FOR EACH ROW EXECUTE FUNCTION check_group_size_limit();
   ```
4. Run migration against Supabase DB; verify existing data not affected (all existing rows have NULL for new columns)

**Relevant Context**
- `backend/db/migrate_v12.js` — latest migration pattern to follow
- `backend/db/init.js` — base schema reference
- `backend/routes/evaluations.js` — group creation flow to update with cap check response
- `evaluation_groups` table already has a `grad_year` column (from migrate_v4) — use it for year scoping

---

## Sub-Task 3 — Backend: Faculty Profile API + Year-Scoped Group Rules + Verification

**Status:** `[ ] pending`

**Intent**
Expose faculty profile data via API (readable by department students, writable by faculty). Support multi-department faculty via `faculty_departments` table. Enforce the 3-group and 4-member caps for 3rd/4th year only. Set `is_verified` and `verification_type` at registration time. Add profile-completion check before project submission.

**Expected Outcomes**
- `GET /api/users/faculty/department` — returns all faculty in the requesting student's department; uses `faculty_departments` JOIN for multi-department faculty; includes verification tick in response
- `PUT /api/users/me` — saves faculty profile fields; also saves additional departments to `faculty_departments`
- `GET /api/users/me` — returns `is_verified` and `verification_type` so frontend can render the tick badge
- `POST /evaluations/groups` — for `grad_year >= 3`: checks active group count per faculty; returns 429 with clear message if at limit; 2nd year groups bypass the check entirely
- `GET /evaluations/groups/stack` — new endpoint: faculty sees groups with member lists and capacity; groups also carry the `target_year` so the frontend knows which students can see it
- `POST /api/projects` — if `grad_year >= 3` and `is_group_project = true`: enforce team size <= 4; if student profile is incomplete (no college_name or no branch), return 422 with `PROFILE_INCOMPLETE` error code and a user-friendly message
- Verification is set at registration: students with institutional email get `is_verified=true, verification_type='blue'`; faculty with valid department code get `is_verified=true, verification_type='gold'`

**Todo List**
1. `backend/routes/users.js` — Add `GET /faculty/department` handler:
   - JOIN `faculty_departments fd` on `fd.faculty_id = u.id` where `fd.college_name = $1 AND fd.department ILIKE $2`
   - Also match direct `users.branch` for backward compatibility
   - Return: `id, full_name, email, branch, qualifications, specialisations, faculty_bio, office_hours, linkedin_url, is_verified, verification_type, departments (array)`
2. `backend/routes/users.js` — `PUT /me` handler: add all new faculty profile fields; for `departments` array field, upsert into `faculty_departments` (delete existing rows for this faculty, re-insert); guard with role check
3. `backend/routes/users.js` — `GET /me` handler: include `is_verified` and `verification_type` in the SELECT; never expose `department_code`
4. `backend/routes/auth.js` — `POST /register` handler:
   - After successful registration, determine `is_verified` and `verification_type`:
     - Student + institutional email → `is_verified=true, verification_type='blue'`
     - Student + personal email → `is_verified=false, verification_type=NULL`
     - Faculty + valid dept code → `is_verified=true, verification_type='gold'`
   - INSERT these values alongside the new user row
5. `backend/routes/evaluations.js` — `POST /groups`: check `grad_year`; if `>= 3`, enforce count < 3 before INSERT; if `< 3` (2nd year), skip limit check entirely; return 429 with message "Max 3 active groups for 3rd/4th year reached"
6. `backend/routes/evaluations.js` — Add `GET /groups/stack` handler:
   - Fetch active groups for faculty with `grad_year` on each group
   - Per group: fetch projects via `evaluation_group_id`, then members from `group_project_emails`
   - Return: `{ groups: [{ id, name, code, grad_year, project_count, slots_used, capacity_remaining, projects: [{ id, title, members: [{ name, email, is_registered }] }] }] }`
7. `backend/routes/projects.js` — `POST /` (create project):
   - If `is_group_project = true` and `req.user.grad_year >= 3`: enforce team emails array <= 3 (lead + 3 = 4 max)
   - Check profile completeness: `SELECT college_name, branch FROM users WHERE id = $1`; if either is NULL or empty, return 422 `{ error: 'PROFILE_INCOMPLETE', message: 'Please complete your profile before submitting a group project' }`
   - 2nd year students: skip both checks

**Relevant Context**
- `backend/routes/evaluations.js` lines 1–100 — existing group creation pattern
- `backend/routes/users.js` — `GET /me` and `PUT /me` patterns (never expose `department_code`)
- `evaluation_groups.grad_year` column exists from migrate_v4

---

## Sub-Task 4 — Login Modal Upgrade (Personal Email Accepted, Profile-Completion Prompt)

**Status:** `[ ] pending`

**Intent**
Allow students and faculty to register and log in with personal email providers (Gmail, Hotmail, Outlook, Yahoo, iCloud) with no extra barrier at login. The only consequence of using a personal email is that the student does not receive the blue verification tick. Roll number is never required at login. A non-blocking profile-completion warning is shown only when a student without a completed profile tries to submit a project.

**Expected Outcomes**
- OTP send endpoint accepts all personal email domains without blocking and without triggering the "DOMAIN_NOT_REGISTERED" college request flow
- Student signup with personal email: proceeds normally; `email_type` stored as `'personal'`; `is_verified=false` (no blue tick)
- Student signup with institutional email: `email_type='institutional'`, `is_verified=true`, `verification_type='blue'` (blue tick awarded at registration)
- Faculty signup with valid department code: `is_verified=true`, `verification_type='gold'` (gold tick)
- Login modal UI: when personal email is detected, show a soft informational badge "You are using a personal email — your profile won't have a verification tick" (not an error, just information)
- No roll number field anywhere in the login or signup form
- Project submission: if the submitting student has incomplete profile (`college_name` or `branch` missing), show a prominent non-blocking warning banner "⚠ Your profile is incomplete — please update your profile for full features" with a "Complete Profile" button linking to dashboard; submission is NOT blocked for 2nd year students; for 3rd/4th year group projects, the backend will return 422 `PROFILE_INCOMPLETE` which is surfaced as an inline error
- Faculty using personal email: existing department code requirement unchanged

**Todo List**
1. `backend/utils/emailValidator.js` — Extend `personalDomains` list to include `gmail.com`, `hotmail.com`, `outlook.com`, `yahoo.com`, `icloud.com`; export `isPersonalDomain(email): boolean`
2. `backend/routes/auth.js` — `POST /send-otp`: for personal email domains, skip `DOMAIN_NOT_REGISTERED` check entirely; allow OTP to be sent; faculty personal email still requires `departmentCode` in request body
3. `backend/routes/auth.js` — `POST /register`: set `email_type` based on `isPersonalDomain(email)` → `'personal'` or `'institutional'`; set `is_verified` and `verification_type` as defined in Sub-Task 3 step 4; no `roll_number` field required
4. `frontend-next/src/components/features/LoginModal.tsx`:
   - Add `isPersonalEmail(email: string): boolean` utility (checks known personal domains)
   - When `isPersonalEmail(email)` is true during student signup: show a soft blue info badge (not red error) explaining no verification tick will be awarded
   - Remove any existing roll-number state/fields (or ensure none are added)
   - Personal email students see standard signup form — no extra required fields
5. `frontend-next/src/components/features/AddToVaultClient.tsx`:
   - After project form submission attempt: if API returns 422 `PROFILE_INCOMPLETE`, show inline banner with "Complete Profile" link to `/dashboard?tab=profile`
   - For 2nd year students: show a soft advisory "Complete your profile to get more visibility" (non-blocking, dismissible)

**Relevant Context**
- `frontend-next/src/components/features/LoginModal.tsx` — existing signup form state at lines 103–230
- `backend/utils/emailValidator.js` — existing domain classification
- `backend/routes/auth.js` — `send-otp` and `register` handlers

---

## Sub-Task 5 — Faculty Profile Page + Department Faculty Directory + Verification Ticks UI

**Status:** `[ ] pending`

**Intent**
Faculty can edit their full public profile (qualifications, specialisations, bio, office hours, LinkedIn, multiple departments). Students in the same department can browse the faculty directory. Verification tick badges (blue/gold) are rendered next to every user's name throughout the platform where `is_verified` is true.

**Expected Outcomes**
- New `/department` page: students see all faculty in their department; faculty see themselves + peers; protected route
- Faculty profile card includes: verification gold tick next to name, all profile fields, all departments as pills, LinkedIn button
- Dashboard profile tab for faculty: editable form for all new fields including a multi-select for departments (using `DEPARTMENT_VALUES` list); saves via `PUT /api/users/me`
- Dashboard profile tab for students: read-only display of `email_type` and verification status; blue tick shown next to their name if `is_verified=true`
- Verification tick component: `<VerifiedBadge type="blue"|"gold" />` — a small SVG check-circle rendered inline next to names; blue for students, gold for faculty; shown in: Navbar user display, project cards (author name), department directory, dashboard profile header, project detail page (member list, faculty name)
- Profile photo: wired to compression pipeline from Sub-Task 13 (image upload input calls `PUT /api/users/me/photo`)

**Todo List**
1. Create `frontend-next/src/components/ui/VerifiedBadge.tsx`:
   - Props: `type: 'blue' | 'gold'`, `size?: number`
   - Blue: filled circle with white checkmark, `title="Verified college email"`
   - Gold: same but gold/amber fill, `title="Verified faculty member"`
   - Used inline — no tooltip library needed; native `title` attribute suffices
2. `frontend-next/src/app/department/page.tsx` — New SSR page: fetches `GET /api/users/faculty/department` using server auth; renders `FacultyCard` list; protected in middleware
3. Create `frontend-next/src/components/features/FacultyCard.tsx`:
   - Glass card with avatar initials circle, `VerifiedBadge type="gold"` next to name
   - Qualification pills (blue-500 bg), specialisation tags (cyan-500 bg)
   - All departments listed as small pills
   - Office hours row with Clock icon
   - LinkedIn button (external link icon, opens in new tab)
4. `frontend-next/src/components/features/DashboardClient.tsx`:
   - Faculty profile tab: add new fields form; `departments` field uses a multi-checkbox or tag-input from `DEPARTMENT_VALUES`
   - Student profile tab: show `VerifiedBadge type="blue"` next to name if `user.is_verified && user.verification_type === 'blue'`; show "Personal email — not verified" note otherwise
5. Sprinkle `VerifiedBadge` across existing components: Navbar user display, project card author line, project detail page author + member names
6. Update `frontend-next/middleware.ts` to protect `/department` under the same guard as `/dashboard`

**Relevant Context**
- `frontend-next/src/lib/departments.ts` — `DEPARTMENT_VALUES` for multi-department select
- `frontend-next/src/types/index.ts` — `User` type must include `is_verified: boolean` and `verification_type: string | null`
- Backend `GET /api/users/faculty/department` and `PUT /api/users/me` created in Sub-Task 3

---

## Sub-Task 6 — Year-Aware Group Formation UI + Faculty Stack View

**Status:** `[ ] pending`

**Intent**
Enforce group formation rules in the UI for 3rd and 4th year students only. 2nd year students see the existing simple upload form unchanged. Faculty Stack view is visible to: (a) the faculty themselves, and (b) only the students of the year(s) the faculty has targeted in their group/evaluation post. Students of non-targeted years see nothing.

**Expected Outcomes**
- `add-to-vault` page for **3rd/4th year students**: group project section shows member limit (max 4 total including lead); 4th slot fills a "Group is full" badge; "Add Member" button disabled beyond limit
- `add-to-vault` page for **2nd year students**: existing simple form unchanged — no group size enforcement, no limit UI
- Backend 422/400 errors for group size shown as inline errors in the form
- Faculty Stack view (new `stack` tab, faculty only in Dashboard):
  - 3 capacity slot cards, each showing year badge on the group
  - Per group card: group name, code, `grad_year`, project count, student name list per project, `VerifiedBadge` next to each student name
  - Empty slot card: dashed border, "Available slot", Create Group button
- Student Stack view: a **read-only** `My Faculty` tab in student dashboard — shows only the faculty who have created groups targeting the student's `grad_year` (from `evaluation_groups.grad_year`); shows faculty name, group code, how many student slots remain; student can join a group by entering the group code (calls existing claim flow)

**Todo List**
1. `frontend-next/src/components/features/AddToVaultClient.tsx`:
   - Read `user.grad_year` from Zustand store
   - If `grad_year >= 3`: add `MAX_GROUP_MEMBERS = 4` clamping logic and member count badge
   - If `grad_year < 3` (2nd year): render existing form with no changes
   - On API 422 `PROFILE_INCOMPLETE`: show profile-completion banner (from Sub-Task 4)
   - On API 400 group size error: show inline error below the team section
2. `frontend-next/src/components/features/DashboardClient.tsx`:
   - Faculty: add `stack` tab ("My Groups", Users icon)
   - Students (3rd/4th year): add `myfaculty` tab ("My Faculty", GraduationCap icon) — hidden for 2nd year
3. Create `frontend-next/src/components/features/FacultyStackView.tsx` (faculty use):
   - Fetches `GET /api/evaluations/groups/stack`
   - 3 capacity slot cards with `grad_year` pill on each
   - Per group: expandable member list with `VerifiedBadge` next to each name
   - Empty slot: dashed card with Create Group button
4. Create `frontend-next/src/components/features/StudentFacultyView.tsx` (student use, 3rd/4th year only):
   - Fetches `GET /api/evaluations/groups/available?year={user.grad_year}` — new endpoint (add to Sub-Task 3 todo)
   - Shows faculty cards: faculty name + `VerifiedBadge gold`, group name, group code, available slots
   - "Join Group" button: input for group code → calls `POST /api/projects/:id/claim` or a new join endpoint
5. `backend/routes/evaluations.js` — Add `GET /groups/available?year=` endpoint: returns active groups for the requesting student's college + requested year (so students can discover and join groups) — requires auth

**Relevant Context**
- `frontend-next/src/components/features/AddToVaultClient.tsx` — existing team email array logic
- `frontend-next/src/components/features/DashboardClient.tsx` — existing tab switching pattern
- Backend `GET /evaluations/groups/stack` created in Sub-Task 3; `GET /evaluations/groups/available` added here

---

## Sub-Task 7 — Super Admin Panel Frontend (No Public Link)

**Status:** `[ ] pending`

**Intent**
Build the complete Next.js `/admin` frontend wired to the existing 1157-line `admin.js` backend. The panel is protected to `superadmin` role only. **There is zero mention of the admin panel anywhere on the public-facing website** — no Navbar link, no Footer link, no sitemap entry. Superadmin accesses it via direct URL only. All new admin-only features are built exclusively inside this panel.

**Expected Outcomes**
- `/admin` route: renders AdminDashboard for superadmin; redirects students/faculty to `/dashboard`; redirects unauthenticated users to `/` with login modal trigger
- **No link to `/admin` exists anywhere in Navbar, Footer, sitemap, llms.txt, or robots.txt**
- Sidebar layout (not tabs): `Overview | Colleges | Users | Projects | Requests | Verifications | Reports | Export`
- **Overview tab**: KPI cards (total users, projects, colleges, pending requests, verified users, compression stats)
- **Colleges tab**: sortable table with student count, faculty count, project count per college; expand to see user list
- **Users tab**: searchable/filterable table with role, college, verification tick status; delete action; manually grant/revoke verification tick
- **Projects tab**: searchable table with author, college, type, status; delete action; view document
- **Requests tab**: two sub-tabs — College Requests (approve/reject) and Faculty Requests (issue codes, approve/reject)
- **Verifications tab**: list of all verified users (blue + gold ticks); manually grant verification; revoke if needed
- **Reports tab**: bug/harassment reports with status management
- **Export tab**: Excel export for all data types

**Todo List**
1. `frontend-next/src/app/admin/page.tsx` — SSR page; server-side role check: if not `superadmin` redirect; NO link to this page exists anywhere on the public site
2. `frontend-next/src/app/admin/layout.tsx` — Sidebar layout with `AdminSidebar` component; full-height dark panel; sidebar collapses on mobile to icon-only
3. Create `frontend-next/src/components/features/admin/` directory:
   - `AdminOverview.tsx` — KPI stat cards + recent activity feed
   - `AdminColleges.tsx` — sortable/expandable college table
   - `AdminUsers.tsx` — paginated user table with verification tick management; calls `PUT /api/admin/users/:id/verify` (new endpoint — add to backend in Sub-Task 11)
   - `AdminProjects.tsx` — paginated project table with delete; signed doc URL fetch
   - `AdminRequests.tsx` — two sub-tabs; college + faculty request queues; approve/reject
   - `AdminVerifications.tsx` — verified users list; manual grant/revoke
   - `AdminReports.tsx` — reports table from `GET /api/admin/reports`
   - `AdminExport.tsx` — export buttons per data type (wraps existing `/api/admin/export` endpoint)
4. Each component uses `useQuery` from React Query + `lib/api.ts`
5. `frontend-next/middleware.ts` — Add role check: `superadmin` only for `/admin/*`; redirect others to `/dashboard`; never expose admin routes in `publicRoutes`
6. `frontend-next/src/components/layouts/Navbar.tsx` — **Do NOT add any admin link here**
7. `frontend-next/src/app/sitemap.ts` — **Do NOT include `/admin` in sitemap**
8. `frontend-next/public/robots.txt` or `app/robots.ts` — Add `Disallow: /admin` to prevent search engine indexing

**Relevant Context**
- `backend/routes/admin.js` — all 1157 lines; endpoint list in audit summary
- `frontend-next/src/lib/api.ts` — API client with auto token injection
- `frontend-next/src/app/dashboard/page.tsx` — auth guard pattern
- `frontend-next/src/app/sitemap.ts` — existing sitemap (must NOT include `/admin`)

---

## Sub-Task 8 — Project Detail Page

**Status:** `[ ] pending`

**Intent**
Build the missing `/project/[id]` detail page — the backend `GET /api/projects/:id` endpoint exists but no frontend page routes to it. This is a High-priority gap from the audit.

**Expected Outcomes**
- `/project/[id]` renders a full project detail view
- Shows: title, description, core problem, what works, known bugs, tech stack badges, status badge, live link button, group member list (names or "Unregistered"), lead author name, faculty marks (if assigned), document download link
- Marks/rubric section visible if faculty has assigned marks to this project
- "Back to Explore" breadcrumb
- Share button (copies URL to clipboard)
- Project edit/delete buttons visible only to the lead author or superadmin
- SEO metadata (title, description, og:image) generated from project fields

**Todo List**
1. `frontend-next/src/app/project/[id]/page.tsx` — Dynamic SSR page; fetches `GET /api/projects/:id` with server-side token; generates Next.js metadata
2. `frontend-next/src/components/features/ProjectDetailClient.tsx` — Client component for interactive parts (copy link, edit modal toggle)
3. Tech stack badge renderer: map tech names to color-coded pills (reuse/extend existing `ExploreVaultFull` badge logic)
4. Member list section: show each member's name (or "Member unregistered" in muted text if `user_id = null`)
5. Marks section: if `project.marks` present in API response, show score / max_marks + faculty remarks
6. Edit/Delete buttons: show only if `user.id === project.lead_author_id` or `user.role === 'superadmin'`; delete calls `DELETE /api/projects/:id` with confirmation dialog
7. Add "View Details" link/button to project cards in `ExploreVaultFull.tsx` pointing to `/project/[id]`
8. Add "View Details" link to the user's own projects in `DashboardClient.tsx`

**Relevant Context**
- `backend/routes/projects.js` — `GET /:id` handler returns full project with members, marks, tech stack
- `frontend-next/src/components/features/ExploreVaultFull.tsx` — existing project card for reference
- `frontend-next/src/app/page.tsx` — SSG pattern for reference

---

## Sub-Task 9 — Evaluations + Rubric UI (Faculty)

**Status:** `[ ] pending`

**Intent**
Build the missing frontend for the evaluations system (evaluation groups, project marks, rubric editor). The backend has 630 lines of evaluations API — none of it has a Next.js UI. Rubric scheme is preserved exactly as-is (JSON storage in `rubric_data` table).

**Expected Outcomes**
- Faculty dashboard `evaluations` tab (or standalone page `/faculty/evaluations`):
  - Create Evaluation Group form (name, branch, grad_year) → returns group code
  - List of active groups with their codes, project count, delete (archive) action
  - Archived groups view with historical marks
- Group detail view: list of claimed projects with marks-assigned status
- Mark assignment: select max_marks, enter marks, add remarks — calls `POST /api/projects/:id/marks`
- Rubric editor: create rubric template (criteria name + max points), assign to group, score per criterion per project
- All rubric data stored via existing `PUT /api/evaluations/rubric` backend endpoint (preserved as-is)
- Claim project: "Claim Project to Group" button on project detail page (faculty only)

**Todo List**
1. `frontend-next/src/components/features/EvaluationsClient.tsx` — Main faculty evaluations component:
   - Tab: "My Groups" (active) + "Archived"
   - Create Group form (inline, not a modal)
   - Per group: expand/collapse to show claimed projects + marks status
2. `frontend-next/src/components/features/RubricEditor.tsx` — Rubric template creator:
   - Add criterion rows (name + max points)
   - Save template (calls `PUT /api/evaluations/rubric`)
   - Assign template to group via group_map
3. `frontend-next/src/components/features/MarkEntry.tsx` — Per-project mark form:
   - Numeric marks input + max marks display
   - Remarks textarea
   - Submit calls `POST /api/projects/:id/marks`
4. Add `evaluations` tab to `DashboardClient.tsx` (faculty role only)
5. Project detail page (from Sub-Task 8): "Claim to Group" button — faculty only; opens dropdown of their active groups; calls `POST /api/projects/:id/claim`
6. Export marks button on archived groups: calls existing Excel export endpoint

**Relevant Context**
- `backend/routes/evaluations.js` — 630 lines, all endpoints documented in audit
- `backend/db/migrate_v11.js` — rubric_data table schema
- Rubric scheme is JSON-based, preserving existing structure exactly

---

## Sub-Task 10 — Homepage + UI Polish (Best Website Ever)

**Status:** `[ ] pending`

**Intent**
Elevate the visual design and content of every public-facing page to world-class standard. Fix the existing UI tells (over-use of generic gradients, missing animations, weak hero section) while staying within the dark ink-blue design system. No new CSS frameworks — extend Tailwind and CSS variables only.

**Expected Outcomes**
- Homepage hero: bold headline with an animated typewriter or word-swap effect for the tagline, real screenshot or animated mockup of the platform, two strong CTAs ("Explore Projects" + "Register Free")
- Features section: icon-led benefit cards with subtle entry animations (CSS-only, no JS animation library)
- Stats bar: live-fetched platform stats (project count, college count, student count) displayed prominently
- Tech stack showcase: animated scrolling row of tech logos/badges
- Testimonials/social proof section (can be static initially)
- Footer: improved layout with quick links, social links, contact
- Navbar: smooth scroll behavior, active link highlight, sticky on scroll with blur backdrop
- Mobile responsiveness: test and fix every breakpoint
- Performance: replace `<img>` with `next/image` where possible
- Dark mode is the only mode (no toggle) — deepen the visual quality
- Micro-interactions: button hover scale, card lift on hover, smooth tab transitions in dashboard

**Todo List**
1. `frontend-next/src/components/features/HomeClient.tsx`:
   - Add stats bar fetching `GET /api/admin/stats` (public endpoint or add a public stats endpoint)
   - Enhance hero with animated headline (CSS `@keyframes` word-fade)
   - Add a "Platform Preview" section with styled mockup screenshots
   - Add tech showcase scrolling row (CSS-only marquee)
2. `frontend-next/src/app/page.tsx` — Add `generateMetadata` for per-page SEO; update JSON-LD with real stats
3. `frontend-next/src/components/layouts/Navbar.tsx`:
   - Add `sticky top-0 backdrop-blur-sm` classes
   - Active route highlighting using `usePathname`
   - Smooth mobile menu animation
4. `frontend-next/src/app/globals.css`:
   - Add CSS animation keyframes for card hover lift, button press, shimmer loading states
   - Add `--gradient-primary` variable for consistent accent gradients
5. Replace all `<img>` tags with `next/image` (fix ESLint suppressions)
6. `frontend-next/src/app/about/page.tsx` — Add team section, platform story, mission statement
7. `frontend-next/src/app/faq/page.tsx` — Expand FAQ with group rules, faculty registration, rubric, admin questions
8. Create a public `GET /api/stats` endpoint in backend (or make admin stats public for homepage) returning total counts

**Relevant Context**
- `frontend-next/src/app/globals.css` — existing CSS variables and dark theme
- `frontend-next/src/components/features/HomeClient.tsx` — existing hero section
- `frontend-next/src/components/layouts/Navbar.tsx` — existing sticky behavior
- Keep rubric scheme UI descriptions consistent in FAQ

---

## Sub-Task 11 — Remaining Warning Fixes + Infrastructure

**Status:** `[ ] pending`

**Intent**
Resolve the remaining medium/low warnings from the audit, fix the backend environment variable validation, and clean up the AGENT_INSTRUCTIONS documentation.

**Expected Outcomes**
- `authMiddleware.js` no longer queries DB on every request; `college_name` and `branch` added to JWT payload at login time
- Tech filter in Explore Vault is dynamic (fetched from API) not hardcoded
- Multi-filter logic moved server-side for scalability
- Supabase environment variables validated at startup; server returns clear 503 if missing
- `frontend-next/.env.local` port corrected to 5000 (not 8000)
- `AGENT_INSTRUCTIONS.md` updated to reflect current Next.js architecture
- Legacy `frontend/` (Vite SPA) directory documented as deprecated

**Todo List**
1. `backend/routes/auth.js` login handler — Add `college_name` and `branch` to JWT payload: `jwt.sign({ userId, email, role, college_name, branch }, ...)`
2. `backend/middleware/authMiddleware.js` — Remove the extra DB query for `college_name`; read from `req.user.college_name` (now in JWT)
3. `backend/routes/projects.js` — `GET /api/projects` — Add server-side multi-filter: when both `tech` and `status` filters are provided, apply both in the SQL `WHERE` clause instead of returning all and filtering client-side
4. `backend/routes/projects.js` — Add `GET /api/projects/tech-list` endpoint: returns distinct tech stack names from `tech_stacks` table (for dynamic filter)
5. `frontend-next/src/components/features/ExploreVaultFull.tsx` — Replace hardcoded 9-item tech filter with a `useQuery` call to `GET /api/projects/tech-list`
6. `backend/server.js` startup — Add env var check: if `SUPABASE_URL` or `SUPABASE_SERVICE_KEY` missing, log a warning but don't crash; routes that need Supabase return 503 gracefully
7. `frontend-next/.env.local` — Correct `NEXT_PUBLIC_API_URL` from `localhost:8000` to `localhost:5000`
8. `AGENT_INSTRUCTIONS.md` — Rewrite sections 7–9 to reflect Next.js App Router architecture; mark `frontend/` as deprecated

**Relevant Context**
- `backend/middleware/authMiddleware.js` — extra DB query to remove
- `backend/routes/auth.js` — login handler where JWT is signed
- `frontend-next/src/components/features/ExploreVaultFull.tsx` lines ~60–75 (hardcoded tech list)

---

## Sub-Task 12 — Verification Ticks — Backend Endpoints + Admin Management

**Status:** `[ ] pending`

**Intent**
Add the backend endpoints needed to manage verification ticks from the admin panel, and ensure the auto-grant logic at registration is solid. Verification is not a manual process for normal users — it is automatic — but the superadmin needs to be able to override it (grant to users with unusual registration paths, revoke if fraud detected).

**Expected Outcomes**
- `is_verified` and `verification_type` are set correctly at registration (Sub-Task 3 handles this)
- `GET /api/admin/users` response includes `is_verified` and `verification_type` per user
- `PUT /api/admin/users/:id/verify` — superadmin can set `is_verified=true|false` and `verification_type='blue'|'gold'|null` for any user
- `GET /api/admin/verifications` — returns all verified users (paginated) with their type, email, college, role

**Todo List**
1. `backend/routes/admin.js` — `GET /users` query: add `is_verified, verification_type` to SELECT
2. `backend/routes/admin.js` — Add `PUT /users/:id/verify` handler:
   - Body: `{ is_verified: boolean, verification_type: 'blue' | 'gold' | null }`
   - Guard: `requireSuperAdmin`
   - UPDATE users SET is_verified = $1, verification_type = $2 WHERE id = $3
3. `backend/routes/admin.js` — Add `GET /verifications` handler: SELECT users WHERE is_verified = true, paginated, sortable by verification_type
4. Frontend `AdminUsers.tsx` (from Sub-Task 7): add tick icon column; "Grant/Revoke" action button per user row that calls the new endpoint

**Relevant Context**
- `backend/routes/admin.js` — existing pattern for admin user management endpoints
- `is_verified` and `verification_type` columns added in Sub-Task 2 migration

---

## Sub-Task 13 — Automatic File Compression (Images + PDFs)

**Status:** `[ ] pending`

**Intent**
All user-uploaded files (profile photos, project documents — images and PDFs) are automatically compressed server-side before being stored in Supabase. This is transparent to the user — no UI change, same upload experience, smaller storage footprint and faster load times.

**Expected Outcomes**
- Image uploads (JPEG, PNG, WebP): compressed using `sharp` to max 1200px wide, quality 80, converted to WebP for new uploads; original format preserved for existing stored files
- PDF uploads: compressed using `ghostscript` via `child_process.execFile` with screen-quality preset (reduces file size ~50–70%); falls back to original if ghostscript not available on the host
- Profile photo uploads (new endpoint `PUT /api/users/me/photo`): image resized to max 400×400px, circular crop not needed (CSS handles that), saved to Supabase `avatars` bucket
- Compression is applied in the multer pipeline before the Supabase upload — the original buffer is replaced with the compressed buffer in `req.file.buffer`
- Compression errors are non-fatal: if `sharp` or `ghostscript` fails, the original buffer is used as fallback (no upload failure due to compression)
- File size after compression is logged to `console.log` for monitoring

**Todo List**
1. Add `sharp` to `backend/package.json` dependencies: `npm install sharp`
2. `backend/middleware/upload.js` — After multer processes the file, add a `compressFile(req, res, next)` middleware:
   - If `mimetype` starts with `image/`: use `sharp(req.file.buffer).resize({ width: 1200, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer()` → replace `req.file.buffer`; update `req.file.mimetype` to `image/webp`
   - If `mimetype === 'application/pdf'`: attempt ghostscript compression via `child_process.execFile('gs', ['-dBATCH', '-dNOPAUSE', '-sDEVICE=pdfwrite', '-dPDFSETTINGS=/screen', '-sOutputFile=...', '-'])`; if ghostscript not found (ENOENT), skip silently
   - Log original size vs compressed size
3. `backend/routes/projects.js` — Add `compressFile` middleware to the project upload route (after `upload.single('document')`)
4. Add `PUT /api/users/me/photo` route in `backend/routes/users.js`:
   - Uses `upload.single('photo')` + `compressFile` middleware
   - Resizes to max 400px wide, WebP quality 85
   - Uploads to Supabase `avatars` bucket (create if not exists)
   - Updates `users.profile_photo` with the new signed URL
5. `frontend-next/src/components/features/DashboardClient.tsx` — Add profile photo upload button (file input, hidden; triggered by clicking the avatar circle); shows current photo or initials; on select, calls `PUT /api/users/me/photo`

**Relevant Context**
- `backend/middleware/upload.js` — existing multer config (memoryStorage); `compressFile` is inserted as the second middleware after multer
- `backend/routes/projects.js` — existing document upload flow (multer → Supabase)
- `users.profile_photo` column already exists in the DB
- Supabase storage bucket `project-docs` already exists; add `avatars` bucket for photos

---

## Implementation Order

Sub-tasks must follow this dependency chain:

```
ST-1 (bug fixes — foundation for everything)
  → ST-2 (DB schema — faculty profile, year-aware triggers, verification columns)
    → ST-3 (backend APIs — faculty profile, group rules, verification auto-grant, available groups)
      → ST-4 (login modal — personal email, profile-completion prompt)
      → ST-5 (faculty profile page + VerifiedBadge UI component)
      → ST-6 (year-aware group UI + faculty stack + student faculty view)
      → ST-9 (evaluations + rubric UI)
      → ST-12 (verification admin endpoints)
    → ST-13 (file compression — independent of profile features, depends on upload.js)
  → ST-7 (admin panel frontend — no public link, uses existing backend)
  → ST-8 (project detail page — no backend deps)
  → ST-10 (homepage + UI polish — depends on public stats endpoint from ST-11)
  → ST-11 (warnings + infrastructure — JWT fix, dynamic filters, env validation)
```

**Safe parallel groups (after ST-1 and ST-2 complete):**
- **Group A (New Feature Backend):** ST-3 → ST-4, ST-5, ST-6, ST-12 in parallel
- **Group B (Missing Pages):** ST-7, ST-8 (can start after ST-1; no dependency on ST-2/ST-3)
- **Group C (Evaluations):** ST-9 (after ST-3)
- **Group D (Compression):** ST-13 (after ST-1; independent of Groups A/B/C)
- **Group E (Polish):** ST-10, ST-11 (after ST-1; ST-10 waits on ST-11's public stats endpoint)

---

## Design Reference — All New Components

### Faculty Profile Card (with Gold Tick)
```
┌─────────────────────────────────────────────────┐
│  [AV]  Dr. Anjali Verma  ✓gold   [IT Dept][CS]  │
│        Computer Science & Engineering             │
│  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━   │
│  Qualifications:  [PhD CS] [M.Tech AI]            │
│  Specialisations: [Machine Learning]              │
│                   [Computer Vision]               │
│  Office Hours:  Clock Mon/Wed 2PM–4PM            │
│  [LinkedIn ->]                                   │
└─────────────────────────────────────────────────┘
```
Colors: glass card, gold tick (#f59e0b), blue qualification pills, cyan specialisation tags, multiple department pills in slate

### Faculty Stack View (with Year Badges)
```
┌─── Slot 1 (3rd Year) ───────┐  ┌─── Slot 2 (4th Year) ──────┐  ┌─── Slot 3 Empty ──────────┐
│  IT Batch 2025 · IT24X  [3]  │  │  CS Group A · CS25Y9  [4]  │  │  ... Available ...        │
│  3 Projects · 10 students    │  │  2 Projects · 7 students   │  │                           │
│  > Rahul V checkblue         │  │  > Priya S checkblue       │  │  [+ Create New Group]     │
│  > Meena K (personal)        │  │  > Dev R checkblue         │  │                           │
└──────────────────────────────┘  └────────────────────────────┘  └───────────────────────────┘
```

### Group Member Counter (3rd/4th Year Only in Add-to-Vault)
```
Team Members  [2 / 4]            ← badge only visible for 3rd/4th year
  mail alice@college.edu  [x]    checkblue  (verified)
  mail bob@gmail.com      [x]    (personal, unverified)
  [+ Add Member]  <- disabled when 4/4

  Warning Group is full — maximum 4 members reached.
```

### Student Faculty View (My Faculty Tab — 3rd/4th Year Students)
```
  Faculty available for your batch (3rd Year):

  ┌──────────────────────────────────────┐
  │  Dr. R. Sharma  checkgold            │
  │  Dept: CSE | Group: CS25Y9           │
  │  Slots: 2 / 3 filled                 │
  │  [Enter Group Code to Join]          │
  └──────────────────────────────────────┘
```

### Verification Tick Badge (inline SVG)
```
Blue tick  → filled #3b82f6 circle, white checkmark (students with college email)
Gold tick  → filled #f59e0b circle, white checkmark (faculty with dept code)
Size: 14px default, 18px in profile headers
```

---

## Preserved As-Is

The following systems are **not changed** in this plan — only extended:
- Rubric JSON storage schema (`rubric_data` table with `templates`, `group_map`, `project_scores`)
- Evaluation group code generation logic (`{BRANCH}{YEAR}{RANDOM}`)
- Marks assignment flow (`POST /api/projects/:id/marks`)
- Soft-delete archive pattern for groups (`deleted_at`)
- OTP email flow for student registration
- College request + faculty request approval pipeline
- HQ post types and admin_applications (from existing `superadmin-system-plan.md` — that plan remains parallel scope)
- Supabase storage for project documents (compression wraps around it, does not replace it)
- All rate limiting and security middleware
- 2nd year student project upload flow (completely unchanged)
