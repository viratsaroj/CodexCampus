# Department Dropdown Plan

## Top-Level Overview

Replace every free-text branch/department input with a controlled `<select>` dropdown driven by a single shared constant list. This eliminates normalisation failures at the source (no more `CSE-AIML` → `C`), makes the Explore Vault department filter perfectly consistent with stored values, and ensures the faculty code-request form sends a clean department string to the backend.

The canonical department list lives in `backend/utils/deptNormalizer.js` and is the single source of truth. A matching list is created as a shared frontend constant. The backend normaliser is kept as a safety net.

**Final department list:** IT, CSE, AIML, DS, IOT, MCA, MBA

**Scope:** Four touch-points in the frontend + one tightening of the backend normaliser and explore endpoint.

---

## Sub-Tasks

---

### Sub-Task 1 — Create a shared frontend department constant

**Intent**
A single exported constant `DEPARTMENTS` in `frontend/src/utils/departments.ts` becomes the one place that lists every department option. All dropdowns and filter lists import from here, so adding a new department in the future requires changing exactly one file.

**Expected Outcomes**
- File `frontend/src/utils/departments.ts` exists and exports:
  - `DEPARTMENTS` — `readonly` array of `{ value: string; label: string }` for use in `<select>` / `<option>` elements.
  - `DEPARTMENT_VALUES` — plain string array (derived from `DEPARTMENTS`) for use in the Explore Vault radio-button filter.
- The list contains exactly: IT, CSE, AIML, DS, IOT, MCA, MBA.
- `ExploreVault.tsx`'s hard-coded `DEPARTMENT_OPTIONS` constant is removed and replaced with an import of `DEPARTMENT_VALUES`.

**Todo List**
1. Create `frontend/src/utils/departments.ts` with the `DEPARTMENTS` array and `DEPARTMENT_VALUES` derived array.
2. In `ExploreVault.tsx`, remove the `DEPARTMENT_OPTIONS` array and import `DEPARTMENT_VALUES` instead; update the radio-button map to use those values.

**Relevant Context**
- `backend/utils/deptNormalizer.js` — canonical values to match
- `frontend/src/pages/ExploreVault.tsx:10` — current `DEPARTMENT_OPTIONS` array to remove
- `frontend/src/pages/ExploreVault.tsx:538–543` — radio button render loop to update

**Status:** [ ] pending

---

### Sub-Task 2 — Replace student Branch text-input with a `<select>` in LoginModal

**Intent**
The student registration form at `LoginModal.tsx:656` has a free-text `<input>` for Branch. Replace it with a strict `<select>` dropdown using `DEPARTMENTS`. This prevents all malformed entries at the point of input — students may only pick from the list.

**Expected Outcomes**
- The Branch field in the student signup form is a `<select>` with a placeholder disabled option ("Select Branch") and one `<option>` per department from `DEPARTMENTS`.
- `branch` state is still set via `onChange` — no other logic changes.
- The Course field (text-input on the same row) is left unchanged.
- Visual style matches the surrounding dark-theme `inputClass`.

**Todo List**
1. In `LoginModal.tsx`, add an import for `DEPARTMENTS` from `../utils/departments`.
2. Replace the `<input type="text" placeholder="Branch" .../>` at line 656 with a `<select>` element that maps `DEPARTMENTS` to `<option value={d.value}>{d.label}</option>`.
3. Add a default disabled `<option value="">Select Branch</option>` as the first option.
4. Keep the same `value={branch}` / `onChange={(e) => setBranch(e.target.value)}` binding.
5. Style the `<select>` with `inputClass` (the same Tailwind class used on all other inputs in this form).

**Relevant Context**
- `frontend/src/components/LoginModal.tsx:654–656` — the two-column grid with Course + Branch inputs
- `frontend/src/components/LoginModal.tsx:174` — `branch` state declaration
- `frontend/src/components/LoginModal.tsx:447–451` — `handleRegister` sends `branch` to backend

**Status:** [ ] pending

---

### Sub-Task 3 — Replace faculty Department text-input with a combobox-style select in the Code Request form

**Intent**
The faculty code-request panel at `LoginModal.tsx:804` has a free-text input for Department. Faculty should be able to pick from the standard list quickly, but they may also have an unlisted department (e.g. "Robotics", "Cyber Security"). The UX is: a `<select>` with all known departments plus an "Other — type below" option; when "Other" is selected, a text input appears below for them to type freely.

**Expected Outcomes**
- The Department field is a `<select>` using `DEPARTMENTS` + one extra option `{ value: '__other__', label: 'Other / Not listed — type below' }`.
- When `facReqDept` is `'__other__'`, a plain text `<input>` appears below the select for the custom department name.
- The value sent to the backend (`facReqDept`) is the text-input value when "Other" is chosen, or the selected `value` otherwise — so the backend always receives a clean string, never `'__other__'`.
- A new piece of local state `facReqDeptCustom` holds the free-text value when "Other" is active.
- Warning messages that display `facReqDept` (lines 775, 784) continue to work.

**Todo List**
1. Add `facReqDeptCustom` / `setFacReqDeptCustom` state (string, default `''`).
2. Replace the `<input type="text" placeholder="Department ...".../>` at line 804 with a `<select>` mapping `DEPARTMENTS` plus the `__other__` sentinel option.
3. Bind `value` of the select to a new local display state `facReqDeptSelect` (default `''`); keep `facReqDept` as the final value to submit.
4. In the select `onChange`: if value is `'__other__'`, set `facReqDeptSelect` to `'__other__'` and clear `facReqDept`; otherwise set both `facReqDeptSelect` and `facReqDept` to the chosen value.
5. Render a text `<input>` below the select only when `facReqDeptSelect === '__other__'`; bind it to `facReqDeptCustom` and also keep `facReqDept` in sync via its `onChange`.
6. On form reset (when the panel closes), clear `facReqDeptSelect` and `facReqDeptCustom` alongside `facReqDept`.

**Relevant Context**
- `frontend/src/components/LoginModal.tsx:804` — the Department text input to replace
- `frontend/src/components/LoginModal.tsx:739–740` — the back-button handler that resets faculty req form state
- Lines 775, 784 — display `facReqDept` in warning banners; will work correctly since `facReqDept` always holds the final string

**Status:** [ ] pending

---

### Sub-Task 4 — Update the backend normaliser: add new canonical values and fix the fallback splitter

**Intent**
Even with dropdowns in place, the backend normaliser must be robust for existing data and any future API calls. Two fixes:
1. Remap all variant aliases (CSE-AIML, CSE-DS, CSE-IOT, AI/ML, etc.) to the 7 new canonical values: IT, CSE, AIML, DS, IOT, MCA, MBA.
2. Fix the fallback splitter regex from `/\s+/` to `/[\s\-\/\.]+/` so `unknown-branch` produces `UB` instead of `U`.

**Expected Outcomes**
- `normalizeDept('CSE-AIML')` → `'AIML'`
- `normalizeDept('cse-ds')` → `'DS'`
- `normalizeDept('AI/ML')` → `'AIML'`
- `normalizeDept('CS')` → `'CSE'`
- `normalizeDept('some-unknown')` → `'SU'` (two tokens → two initials)
- All existing known aliases still resolve correctly (ECE/EE/ME/CE kept for old DB rows).

**Todo List**
1. In `backend/utils/deptNormalizer.js`, rewrite `DEPT_ALIASES` so all variants of each department funnel to the 7 canonical values:
   - All CSE-AIML, AI/ML, AIML variants → `'AIML'`
   - All CSE-DS, Data Science, DS variants → `'DS'`
   - All CSE-IOT, IoT, Internet of Things variants → `'IOT'`
   - All CS, Computer Science variants → `'CSE'`
   - All IT, Information Technology variants → `'IT'`
   - MCA variants → `'MCA'`, MBA variants → `'MBA'`
   - Keep ECE/EE/EEE/ME/CE aliases pointing to their own abbreviations (for old stored rows) but do NOT add them to the frontend constant.
2. Change the fallback `split(/\s+/)` on line 72 to `split(/[\s\-\/\.]+/)`.

**Relevant Context**
- `backend/utils/deptNormalizer.js:4–65` — `DEPT_ALIASES` map
- `backend/utils/deptNormalizer.js:68–75` — `normalizeDept` fallback function
- `backend/routes/auth.js:192` — calls `normalizeDept(branch)` on register
- `backend/routes/projects.js:235` — calls `normalizeDept(branch)` on faculty department query

**Status:** [ ] pending

---

### Sub-Task 5 — Fix the Explore Vault backend filter to use exact match after normalisation

**Intent**
`GET /api/projects` currently filters by `u.branch ILIKE '%<value>%'` (line 116 of `projects.js`). With a dropdown, the filter value is always a clean canonical string. Switch to an exact `=` match after calling `normalizeDept` on the incoming param so `?department=CSE` does not accidentally match `?department=AIML` rows.

**Expected Outcomes**
- `GET /api/projects?department=CSE` returns only projects whose author has `branch = 'CSE'`.
- `GET /api/projects?department=AIML` returns only `branch = 'AIML'` rows.
- The ILIKE wildcard is replaced with `u.branch = $N` using a normalised value.
- If `department` is empty/absent the filter is still skipped.

**Todo List**
1. In `backend/routes/projects.js`, check if `normalizeDept` is already imported; if not, add `const { normalizeDept } = require('../utils/deptNormalizer');` at the top.
2. In the `GET /api/projects` handler, change the department filter block:
   - Old: `` `u.branch ILIKE $${paramIndex}` `` with `%${department}%`
   - New: `` `u.branch = $${paramIndex}` `` with `normalizeDept(department)`

**Relevant Context**
- `backend/routes/projects.js:115–119` — current ILIKE department filter
- `backend/routes/projects.js:235` — faculty endpoint already uses exact match with `normalizeDept` — follow the same pattern
- `backend/utils/deptNormalizer.js` — `normalizeDept` export

**Status:** [ ] pending

---

## Implementation Order

Sub-Tasks 1 → 2+3 (same file, same pass) → 4+5 (same backend pass)

Sub-Tasks 2 and 3 should be done in a single agent pass as they are both in `LoginModal.tsx`.
Sub-Tasks 4 and 5 should be done in a single agent pass as they are both backend files.
