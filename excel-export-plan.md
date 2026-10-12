# Excel Export — Context-Aware Plan

## Overview

The "Export Excel" button in `FacultyDashboard.tsx` must produce two different exports
depending on the currently selected view (derived from the URL `?view=` and `?group=` params):

1. **Full Department export** (`viewMode === 'full'`)
   - Exports ALL department projects currently visible (respects active filters: grad year, status, tech stacks, search).
   - Simple column set — NO rubric criteria columns.
   - Columns: Title · Type · Author/Team Lead · Member Name · Member Email · Branch · Grad Year · Status · Tech Stacks · Live Link · Marks · Max Marks · % Score · Remarks · Submitted On

2. **Evaluation Group export** (`viewMode === 'myGroup'` with `activeGroupId` set)
   - Exports only the projects that belong to the selected evaluation group.
   - Includes rubric criteria columns (one column per criterion, e.g. "Utility of Internship (/10)").
   - Columns: Title · Type · Author/Team Lead · Member Name · Member Email · Branch · Grad Year · Status · Tech Stacks · Live Link · [Rubric Criteria...] · Total Marks · Max Marks · % Score · Remarks · Submitted On

Filters (search, grad year, status, tech stacks) already naturally narrow `projectsToShow`,
so both exports will honour any active filters automatically — no extra work needed.

---

## Sub-Tasks

---

### Sub-Task 1 — Add a "Full Department" export function

**Intent**
Create a new `exportExcelFull()` function (beside the existing `exportExcel()`) that
produces the simplified, no-rubric column set for when the faculty is viewing the full
department.

**Expected Outcomes**
- A standalone `exportExcelFull(projects, college, department)` function exists in
  `FacultyDashboard.tsx`.
- Its column order matches: Title, Type, Author/Team Lead, Member Name, Member Email,
  Branch, Grad Year, Status, Tech Stacks, Live Link, Marks, Max Marks, % Score, Remarks,
  Submitted On.
- Group projects are still expanded one row per member (same pattern as existing functions).
- The filename is: `${college}-${department}-marks-full-${YYYY-MM-DD}.xlsx`

**Todo List**
- [ ] In `FacultyDashboard.tsx`, after the existing `exportExcel()` function, add a new
      `exportExcelFull()` function.
- [ ] Headers: `['Title', 'Type', 'Author / Team Lead', 'Member Name', 'Member Email', 'Branch', 'Grad Year', 'Status', 'Tech Stacks', 'Live Link', 'Marks', 'Max Marks', '% Score', 'Remarks', 'Submitted On']`
- [ ] For each project compute `% Score` using `faculty_marks` / `faculty_max_marks`
      (fall back to empty string if either is null).
- [ ] Expand group projects one row per member (clone the pattern from existing `exportExcel`).
- [ ] Apply column width hints with `ws['!cols']`.
- [ ] Use filename pattern: `${college}-${department}-marks-full-${new Date().toISOString().slice(0,10)}.xlsx`

**Relevant Context**
- File: `frontend/src/pages/FacultyDashboard.tsx`, lines 98–248 (existing export functions)
- Existing `exportCSV()` (lines 207–248) has the same simplified column set and can be used
  as a reference for the non-rubric structure.
- Group member expansion pattern: lines 176–192 of `exportExcel`.

**Status:** [ ] pending

---

### Sub-Task 2 — Wire the export button to call the correct function

**Intent**
Make the single "Export Excel" button call `exportExcelFull()` when the view is "Full
Department", and the existing `exportExcel()` when a specific evaluation group is selected.

**Expected Outcomes**
- Full Department view → `exportExcelFull(projectsToShow, college, department)` is called.
- My Group view (with a group selected) → `exportExcel(projectsToShow, college, department, activeGroupId)` is called (unchanged behaviour).
- Unassigned view → treat the same as Full Department (no rubric context), so call `exportExcelFull`.
- The button label and styling remain identical — no visual change.

**Todo List**
- [ ] In `FacultyDashboard.tsx` at the Export Excel button (line ~1205), change the
      `onClick` to:
      ```
      onClick={() =>
        viewMode === 'myGroup' && activeGroupId != null
          ? exportExcel(projectsToShow, college, department, activeGroupId)
          : exportExcelFull(projectsToShow, college, department)
      }
      ```
- [ ] No other UI changes required.

**Relevant Context**
- File: `frontend/src/pages/FacultyDashboard.tsx`, lines 1204–1213 (Export Excel button)
- Variables in scope: `viewMode`, `activeGroupId`, `projectsToShow`, `college`, `department`

**Status:** [ ] pending

---

## Non-Goals

- No backend changes required — all export logic is frontend-only (SheetJS).
- No changes to the CSV export button.
- No changes to the Dashboard.tsx archived marks export.
- No UI label or visual changes to the export button.
- No changes to how filters work — they already narrow `projectsToShow` correctly.
