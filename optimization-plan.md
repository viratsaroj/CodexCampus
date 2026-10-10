# Optimization Plan

## Overview

Six targeted optimizations across `FacultyDashboard.tsx`, `Dashboard.tsx`, and
`backend/routes/projects.js`. Each sub-task is self-contained and reviewable
independently. No new dependencies are required.

---

## Sub-Task 1 — Debounce search in FacultyDashboard

**Status:** [ ] pending

### Intent
Every keystroke in the FacultyDashboard search box fires `GET /api/projects/department`
immediately because `search` flows directly into `fetchDept`'s `useCallback` deps.
`AdminDashboard.tsx` already contains a `useDebouncedValue` hook — extract it into a
shared utility and wire it into `FacultyDashboard`.

### Expected Outcomes
- Typing in the search box no longer fires a network request per character.
- A request is sent only after 300 ms of inactivity.
- Existing behaviour (results update on Enter or after pause) is preserved.

### Todo List
1. Create `frontend/src/hooks/useDebouncedValue.ts` — move the hook out of
   `AdminDashboard.tsx` into this shared file and export it.
2. Update `AdminDashboard.tsx` to import from the new shared file (remove the
   inline definition).
3. In `FacultyDashboard.tsx`: import `useDebouncedValue`, derive
   `debouncedSearch` from `search`, and replace `search` with `debouncedSearch`
   in `fetchDept`'s `useCallback` dep array.

### Relevant Context
- Existing hook: `AdminDashboard.tsx` lines 15–24
- Target: `FacultyDashboard.tsx` `fetchDept` useCallback line 327, dep array line 347
- Delay to use: 300 ms (consistent with AdminDashboard)

---

## Sub-Task 2 — useMemo for allTechs and projectGradYears in FacultyDashboard

**Status:** [ ] pending

### Intent
`allTechs` (line 370) and `projectGradYears` (line 380) are recalculated on every
render via IIFEs, even when `projects` has not changed. Wrapping them in `useMemo`
makes them recompute only when `projects` updates.

### Expected Outcomes
- Both derived lists are computed at most once per `projects` change.
- No visible behaviour change; filter dropdowns remain identical.

### Todo List
1. Import `useMemo` in `FacultyDashboard.tsx` (already has `useCallback` — add
   `useMemo` to the same import).
2. Convert the `allTechs` IIFE to `useMemo(() => { ... }, [projects])`.
3. Convert the `projectGradYears` expression to `useMemo(() => { ... }, [projects])`.

### Relevant Context
- `allTechs` IIFE: `FacultyDashboard.tsx` lines 370–378
- `projectGradYears`: `FacultyDashboard.tsx` lines 380–383
- `projects` state is the only input to both

---

## Sub-Task 3 — Fix Dashboard.tsx useEffect dep array and deduplicate localStorage parse

**Status:** [ ] pending

### Intent
Two small correctness/efficiency issues in `Dashboard.tsx`:

1. The tab-change `useEffect` (line 494) calls `fetchArchivedGroups` but omits it
   from the dep array, causing React to silently close over a potentially stale
   version of the function. Adding `fetchArchivedGroups` to the dep array is the
   correct fix (it is stable because it is wrapped in `useCallback` with no deps).

2. During the background profile refresh (line 462), `localStorage.getItem('user')`
   is parsed a second time via an immediately-invoked function, even though the
   result is only used to merge with the fresh server data. A simpler merge using
   a direct read (or skipping the merge entirely since the server data is
   authoritative) removes the redundant parse.

### Expected Outcomes
- ESLint `react-hooks/exhaustive-deps` warning is resolved.
- Background profile save is one fewer `JSON.parse` call.
- No visible behaviour change.

### Todo List
1. Add `fetchArchivedGroups` to the dep array of the tab-change `useEffect` at
   line 513.
2. In the `.then()` of the profile fetch (line 459), replace the
   `(() => { try { return JSON.parse(...) } })()` merge with a direct
   `JSON.parse(localStorage.getItem('user') ?? '{}')` (or just write the server
   data directly, since it is the authoritative source).

### Relevant Context
- `fetchArchivedGroups` useCallback: `Dashboard.tsx` lines 482–492
- Tab-change useEffect: `Dashboard.tsx` lines 494–513
- Background profile refresh: `Dashboard.tsx` lines 457–468

---

## Sub-Task 4 — Move tech-stack filter from in-memory to SQL

**Status:** [ ] pending

### Intent
Both `GET /api/projects/` (line 136) and `GET /api/projects/department` (line 282)
fetch all matching rows from the database and then filter by tech stack in Node.js
memory. Replacing this with a correlated SQL EXISTS subquery against the
`tech_stacks` table filters at the database level, reducing the result set before
any data crosses the wire.

### Expected Outcomes
- When a `tech` query parameter is provided, only matching rows are returned by
  the DB — no in-memory array scan in Node.
- Response payload is smaller when a tech filter is active.
- Existing behaviour (case-insensitive, normalized match) is preserved.

### Todo List
1. In `router.get('/')` (projects.js line 95), remove the post-query in-memory
   tech filter (lines 136–143). Instead, when `tech` is present, append:
   ```
   AND EXISTS (
     SELECT 1 FROM tech_stacks ts2
     WHERE ts2.project_id = p.id
       AND LOWER(ts2.name) = LOWER($N)
   )
   ```
   passing `normalizeTech(tech)` as the bound parameter.
2. Apply the same change to `router.get('/department')` (lines 282–286).
3. Remove the now-dead `filteredRows` / `projects = rows.filter(...)` blocks.
4. Add a migration note (or add to `migrate_v9.js`) for
   `CREATE INDEX IF NOT EXISTS idx_tech_stacks_name ON tech_stacks(LOWER(name))` —
   this makes the EXISTS subquery fast.

### Relevant Context
- Explore endpoint in-memory filter: `projects.js` lines 136–143
- Department endpoint in-memory filter: `projects.js` lines 282–286
- `normalizeTech` is already imported from `../utils/techNormalizer`
- `migrate_v9.js` is the correct place for the new index

---

## Sub-Task 5 — Bulk INSERT for tech stacks on PUT /:id

**Status:** [ ] pending

### Intent
`PUT /api/projects/:id` deletes and re-inserts tech stacks one-by-one inside a
transaction loop (lines 875–884), creating N sequential round-trips to the DB for N
technologies. Replacing these with a single parameterized bulk `INSERT ... VALUES`
reduces that to one round-trip regardless of how many techs are saved.

### Expected Outcomes
- Saving a project with 5 tech stacks uses 1 INSERT instead of 5.
- Transaction is shorter-lived; lock contention is reduced.
- No behaviour change visible to the user.

### Todo List
1. After the `DELETE FROM tech_stacks WHERE project_id = $1` (line 874), build a
   parameterized bulk insert:
   ```js
   const normalised = techStacksArr.map(t => normalizeTech(t)).filter(Boolean);
   if (normalised.length > 0) {
     const placeholders = normalised.map((_, i) => `($${i * 2 + 1}, $${i * 2 + 2})`).join(', ');
     const values = normalised.flatMap(name => [name, projectId]);
     await client.query(`INSERT INTO tech_stacks (name, project_id) VALUES ${placeholders}`, values);
   }
   ```
2. Remove the old `for` loop (lines 875–884).
3. Apply the same bulk-insert pattern to the POST `/` handler (lines 751–761) for
   consistency (same loop issue on project creation).

### Relevant Context
- PUT handler tech loop: `projects.js` lines 873–884
- POST handler tech loop: `projects.js` lines 751–761
- `normalizeTech` already used in both places

---

## Sub-Task 6 — Eliminate extra faculty college query in GET /api/projects/:id

**Status:** [ ] pending

### Intent
When the requester is faculty or superadmin, `GET /api/projects/:id` fires a second
`SELECT college_name FROM users WHERE id = $1` (line 498) to determine if the
faculty's college matches the project's college. This information is already
available: `req.user` (from the JWT) could carry `college_name`, or the main
project query could join the requesting user's college in a CTE. The simplest fix
is to carry `college_name` through the auth middleware into `req.user` so no extra
query is needed.

### Expected Outcomes
- The extra `SELECT` on every single-project view by faculty is eliminated.
- The `college_name` check remains correct — it uses the same data source (the
  `users` table), just already-fetched by auth middleware.

### Todo List
1. In `backend/middleware/authMiddleware.js`, augment the JWT payload extraction to
   also fetch and attach `college_name` to `req.user` when the role is
   `faculty` or `superadmin` (a single query at auth time, used for all
   subsequent route handlers).
2. In `router.get('/:id', ...)`, replace the inner `db.query('SELECT college_name
   FROM users WHERE id = $1', ...)` block (lines 498–504) with a direct read of
   `req.user.college_name`.
3. Verify that no other route currently expects the old `req.user` shape so the
   change is non-breaking.

### Relevant Context
- Extra query: `projects.js` lines 497–505
- Auth middleware: `backend/middleware/authMiddleware.js`
- `req.user` shape currently: `{ userId, role, email }` (add `college_name`)
