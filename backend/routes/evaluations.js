/**
 * evaluations.js — Faculty evaluation groups and project marks
 *
 * Routes:
 *   POST   /api/evaluations/groups              — faculty creates an evaluation group
 *   GET    /api/evaluations/groups/mine         — faculty fetches their own active groups
 *   GET    /api/evaluations/groups/archived     — faculty fetches soft-deleted groups with marks history
 *   POST   /api/evaluations/groups/validate     — validate a group code (any logged-in user)
 *   DELETE /api/evaluations/groups/:id          — soft-deletes a group (marks & metadata preserved)
 *   POST   /api/projects/:id/marks              — faculty assigns / updates a mark  (mounted via server.js on /api/projects)
 *   GET    /api/projects/:id/marks              — faculty fetches a mark            (mounted via server.js on /api/projects)
 *   POST   /api/projects/:id/claim              — faculty claims an unassigned project into their group
 *
 * NOTE: The last three routes are exported as `marksRouter` and mounted on /api/projects
 *       in server.js so that the path stays consistent with the rest of projects.js.
 */

const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/authMiddleware');
const { normalizeDept } = require('../utils/deptNormalizer');

// ── helper: generate a short alphanumeric code ────────────────────────────────
const generateCode = (branch, gradYear) => {
  // e.g. "IT" + last 2 digits of year + 3 random chars → "IT29X4K"
  const branchPart = (branch || 'XX').replace(/[^A-Za-z0-9]/g, '').slice(0, 4).toUpperCase();
  const yearPart   = String(gradYear || '').slice(-2);
  const rand       = Math.random().toString(36).slice(2, 5).toUpperCase();
  return `${branchPart}${yearPart}${rand}`;
};

// ─────────────────────────────────────────────────────────────────────────────
// Router A — mounted at /api/evaluations
// ─────────────────────────────────────────────────────────────────────────────
const router = express.Router();

// ── POST /api/evaluations/groups ──────────────────────────────────────────────
// Faculty creates an evaluation group.
router.post('/groups', requireAuth, async (req, res) => {
  if (req.user.role !== 'faculty' && req.user.role !== 'superadmin') {
    return res.status(403).json({ error: 'Only faculty can create evaluation groups' });
  }

  const { name, grad_year } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Group name is required' });
  }
  const gradYear = parseInt(grad_year, 10);
  if (isNaN(gradYear) || gradYear < 2000 || gradYear > 2100) {
    return res.status(400).json({ error: 'Valid graduation year is required' });
  }

  try {
    // Fetch faculty profile
    const { rows: faculty } = await db.query(
      'SELECT college_name, branch FROM users WHERE id = $1',
      [req.user.userId]
    );
    if (!faculty.length) return res.status(404).json({ error: 'Faculty profile not found' });

    const { college_name, branch } = faculty[0];
    if (!branch) return res.status(400).json({ error: 'Faculty profile is missing department/branch' });

    // ── Year-aware group cap check ────────────────────────────────────────
    // 3rd/4th year groups (grad_year >= current year + 1 i.e. they are in yr 3+):
    // The cap is based on grad_year value >= 3 as a relative year indicator.
    // Per plan: grad_year >= 3 means 3rd/4th year context.
    if (gradYear >= 3) {
      const { rows: capRows } = await db.query(
        `SELECT COUNT(*) FROM evaluation_groups
          WHERE faculty_id = $1 AND deleted_at IS NULL AND grad_year >= 3`,
        [req.user.userId]
      );
      if (parseInt(capRows[0].count, 10) >= 3) {
        return res.status(429).json({ error: 'Max 3 active groups for 3rd/4th year reached' });
      }
    }

    const normalizedBranch = normalizeDept(branch);

    // Generate a unique code — retry up to 5 times on collision
    let code;
    for (let attempt = 0; attempt < 5; attempt++) {
      const candidate = generateCode(normalizedBranch, gradYear);
      const { rows: existing } = await db.query(
        'SELECT id FROM evaluation_groups WHERE code = $1',
        [candidate]
      );
      if (!existing.length) { code = candidate; break; }
    }
    if (!code) return res.status(500).json({ error: 'Could not generate a unique code. Please try again.' });

    const { rows } = await db.query(
      `INSERT INTO evaluation_groups (faculty_id, college_name, branch, grad_year, name, code)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, name, code, branch, grad_year, created_at`,
      [req.user.userId, college_name, normalizedBranch, gradYear, name.trim(), code]
    );

    res.status(201).json({ group: rows[0] });
  } catch (err) {
    console.error('Create evaluation group error:', err);
    res.status(500).json({ error: 'Failed to create evaluation group' });
  }
});

// ── GET /api/evaluations/groups/mine ─────────────────────────────────────────
// Faculty fetches all their own ACTIVE (non-deleted) evaluation groups.
router.get('/groups/mine', requireAuth, async (req, res) => {
  if (req.user.role !== 'faculty' && req.user.role !== 'superadmin') {
    return res.status(403).json({ error: 'Only faculty can view evaluation groups' });
  }

  try {
    const { rows } = await db.query(
      `SELECT eg.id, eg.name, eg.code, eg.branch, eg.grad_year, eg.created_at,
              COUNT(DISTINCT p.id)::int  AS project_count,
              COUNT(DISTINCT pm.id)::int AS marked_count
       FROM evaluation_groups eg
       LEFT JOIN projects p  ON p.evaluation_group_id = eg.id
       LEFT JOIN project_marks pm ON pm.project_id = p.id AND pm.faculty_id = $1
       WHERE eg.faculty_id = $1
         AND eg.deleted_at IS NULL
       GROUP BY eg.id
       ORDER BY eg.created_at DESC`,
      [req.user.userId]
    );
    // Faculty group list rarely changes — cache for 10 s to absorb rapid refetches.
    res.set('Cache-Control', 'private, max-age=10');
    res.json({ groups: rows });
  } catch (err) {
    console.error('Fetch groups error:', err);
    res.status(500).json({ error: 'Failed to fetch evaluation groups' });
  }
});

// ── GET /api/evaluations/groups/archived ─────────────────────────────────────
// Faculty fetches soft-deleted groups along with every project mark they gave,
// so they can review or re-export results even after deleting the group.
router.get('/groups/archived', requireAuth, async (req, res) => {
  if (req.user.role !== 'faculty' && req.user.role !== 'superadmin') {
    return res.status(403).json({ error: 'Only faculty can view archived groups' });
  }

  try {
    // 1. Fetch the soft-deleted group rows
    const { rows: groupRows } = await db.query(
      `SELECT id, name, code, branch, grad_year, created_at, deleted_at
       FROM evaluation_groups
       WHERE faculty_id = $1
         AND deleted_at IS NOT NULL
       ORDER BY deleted_at DESC`,
      [req.user.userId]
    );

    if (!groupRows.length) {
      return res.json({ groups: [] });
    }

    const groupIds = groupRows.map(g => g.id);

    // 2. Fetch all project_marks this faculty gave to projects that
    //    were in any of these archived groups at the time they were deleted.
    //    Because evaluation_group_id was NULLed on delete we track via
    //    the snapshot stored on the project row at mark-save time.
    //    We join projects through project_marks (faculty_id scopes to self)
    //    and filter by the projects whose last known group was one of ours.
    //    NOTE: projects.evaluation_group_id is NULL after group deletion,
    //    so we rely on project_marks having been created while the project
    //    was assigned — we surface ALL marks the faculty ever gave
    //    and group them by the archived group the project belonged to via
    //    a separate snapshot query.
    //
    //    Practical approach: store a snapshot of group_id on project_marks.
    //    Since that column doesn't exist yet we fall back to fetching all
    //    marks by this faculty and attaching group context via the archived
    //    group's branch + grad_year matching the project author.
    const { rows: markRows } = await db.query(
      `SELECT
         pm.project_id,
         pm.marks,
         pm.max_marks,
         pm.remarks,
         pm.updated_at,
         p.title,
         p.is_group_project,
         p.evaluation_group_id AS current_group_id,
         u.full_name  AS author_name,
         u.email      AS author_email,
         u.branch     AS author_branch,
         u.grad_year  AS author_grad_year,
         array_agg(DISTINCT ts.name) FILTER (WHERE ts.name IS NOT NULL) AS tech_stacks
       FROM project_marks pm
       JOIN projects p ON p.id = pm.project_id
       JOIN users u    ON u.id = p.lead_author_id
       LEFT JOIN tech_stacks ts ON ts.project_id = p.id
       WHERE pm.faculty_id = $1
       GROUP BY pm.project_id, pm.marks, pm.max_marks, pm.remarks, pm.updated_at,
                p.title, p.is_group_project, p.evaluation_group_id,
                u.full_name, u.email, u.branch, u.grad_year`,
      [req.user.userId]
    );

    // 3. Attach marks to groups: a mark belongs to an archived group when
    //    the project's author_branch + author_grad_year match the group,
    //    AND the project is currently unassigned (group was deleted)
    //    OR still assigned to that same group id.
    const groups = groupRows.map(g => {
      const groupMarks = markRows.filter(m =>
        (m.current_group_id === g.id || m.current_group_id === null) &&
        m.author_branch  === g.branch &&
        m.author_grad_year === g.grad_year
      );
      return {
        id:           g.id,
        name:         g.name,
        code:         g.code,
        branch:       g.branch,
        grad_year:    g.grad_year,
        created_at:   g.created_at,
        deleted_at:   g.deleted_at,
        marked_count: groupMarks.length,
        marks:        groupMarks,
      };
    });

    res.json({ groups });
  } catch (err) {
    console.error('Fetch archived groups error:', err);
    res.status(500).json({ error: 'Failed to fetch archived groups' });
  }
});

// ── POST /api/evaluations/groups/validate ────────────────────────────────────
// Any logged-in user can validate a code before submitting their project.
// Returns minimal info — no faculty name, no marks.
router.post('/groups/validate', requireAuth, async (req, res) => {
  const { code } = req.body;
  if (!code || !code.trim()) {
    return res.status(400).json({ valid: false, error: 'Code is required' });
  }

  try {
    const { rows } = await db.query(
      `SELECT id, name, branch, grad_year
       FROM evaluation_groups
       WHERE code = $1`,
      [code.trim().toUpperCase()]
    );

    if (!rows.length) {
      return res.json({ valid: false });
    }

    const group = rows[0];
    res.json({
      valid:     true,
      groupId:   group.id,
      groupName: group.name,
      branch:    group.branch,
      grad_year: group.grad_year,
    });
  } catch (err) {
    console.error('Validate group code error:', err);
    res.status(500).json({ valid: false, error: 'Validation failed' });
  }
});

// ── GET /api/evaluations/groups/stack ────────────────────────────────────────
// Faculty: full slot view — all active groups with their projects and members.
router.get('/groups/stack', requireAuth, async (req, res) => {
  if (req.user.role !== 'faculty' && req.user.role !== 'superadmin') {
    return res.status(403).json({ error: 'Only faculty can view group stack' });
  }

  try {
    // 1. Fetch all active groups for this faculty
    const { rows: groups } = await db.query(
      `SELECT id, name, code, grad_year
         FROM evaluation_groups
        WHERE faculty_id = $1 AND deleted_at IS NULL
        ORDER BY created_at DESC`,
      [req.user.userId]
    );

    // Count slots used for 3rd/4th year (grad_year >= 3)
    const slotsUsed = groups.filter(g => g.grad_year >= 3).length;

    // 2. For each group, fetch projects and their members
    const enrichedGroups = await Promise.all(
      groups.map(async (group) => {
        const { rows: projects } = await db.query(
          `SELECT id, title FROM projects WHERE evaluation_group_id = $1`,
          [group.id]
        );

        const enrichedProjects = await Promise.all(
          projects.map(async (project) => {
            const { rows: members } = await db.query(
              `SELECT gpe.email, u.full_name, (gpe.user_id IS NOT NULL) AS is_registered
                 FROM group_project_emails gpe
                 LEFT JOIN users u ON u.id = gpe.user_id
                WHERE gpe.project_id = $1`,
              [project.id]
            );
            return {
              id:      project.id,
              title:   project.title,
              members,
            };
          })
        );

        return {
          id:            group.id,
          name:          group.name,
          code:          group.code,
          grad_year:     group.grad_year,
          project_count: enrichedProjects.length,
          projects:      enrichedProjects,
        };
      })
    );

    res.json({
      slots_total: 3,
      slots_used:  slotsUsed,
      groups:      enrichedGroups,
    });
  } catch (err) {
    console.error('Get groups stack error:', err);
    res.status(500).json({ error: 'Failed to fetch group stack' });
  }
});

// ── GET /api/evaluations/groups/available ─────────────────────────────────────
// Student: find active groups filtered by year + faculty college_name.
// Query param: year (number)
router.get('/groups/available', requireAuth, async (req, res) => {
  const year = parseInt(req.query.year, 10);
  if (isNaN(year)) {
    return res.status(400).json({ error: 'year query parameter is required and must be a number' });
  }

  // Get student's college_name from JWT or DB
  let studentCollege = req.user.college_name;
  if (!studentCollege) {
    try {
      const { rows: meRows } = await db.query(
        'SELECT college_name FROM users WHERE id = $1',
        [req.user.userId]
      );
      studentCollege = meRows.length ? meRows[0].college_name : null;
    } catch (err) {
      console.error('groups/available college lookup error:', err);
      return res.status(500).json({ error: 'Failed to fetch available groups' });
    }
  }

  if (!studentCollege) {
    return res.status(400).json({ error: 'Your profile is missing college information' });
  }

  try {
    const { rows } = await db.query(
      `SELECT eg.id, eg.name, eg.code, eg.grad_year,
              u.full_name        AS faculty_name,
              u.is_verified      AS faculty_verified,
              u.verification_type AS faculty_verification_type,
              COUNT(DISTINCT p.id)::int AS project_count
         FROM evaluation_groups eg
         JOIN users u ON u.id = eg.faculty_id
         LEFT JOIN projects p ON p.evaluation_group_id = eg.id
        WHERE eg.deleted_at IS NULL
          AND eg.grad_year = $1
          AND u.college_name = $2
        GROUP BY eg.id, u.full_name, u.is_verified, u.verification_type
        ORDER BY eg.created_at DESC`,
      [year, studentCollege]
    );

    res.json({ groups: rows });
  } catch (err) {
    console.error('Get available groups error:', err);
    res.status(500).json({ error: 'Failed to fetch available groups' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// Router B — mounted at /api/projects  (marks + claim endpoints)
// ─────────────────────────────────────────────────────────────────────────────
const marksRouter = express.Router();

// ── POST /api/projects/:id/marks ──────────────────────────────────────────────
// Faculty assigns or updates a mark. Uses UPSERT — safe to call multiple times.
marksRouter.post('/:id/marks', requireAuth, async (req, res) => {
  if (req.user.role !== 'faculty' && req.user.role !== 'superadmin') {
    return res.status(403).json({ error: 'Only faculty can assign marks' });
  }

  const projectId = parseInt(req.params.id, 10);
  if (isNaN(projectId)) return res.status(400).json({ error: 'Invalid project id' });

  const marks    = parseFloat(req.body.marks);
  const maxMarks = parseFloat(req.body.max_marks ?? req.body.maxMarks ?? 100);
  const remarks  = req.body.remarks ? String(req.body.remarks).slice(0, 500) : null;

  if (isNaN(marks) || marks < 0) {
    return res.status(400).json({ error: 'marks must be a non-negative number' });
  }
  if (isNaN(maxMarks) || maxMarks <= 0) {
    return res.status(400).json({ error: 'max_marks must be a positive number' });
  }
  if (marks > maxMarks) {
    return res.status(400).json({ error: 'marks cannot exceed max_marks' });
  }

  try {
    // Fetch project row — needed for both the HQ-post guard and the faculty group check
    const { rows: projRows } = await db.query(
      `SELECT p.evaluation_group_id, p.is_hq_post, eg.faculty_id
       FROM projects p
       LEFT JOIN evaluation_groups eg ON eg.id = p.evaluation_group_id
       WHERE p.id = $1`,
      [projectId]
    );
    if (!projRows.length) return res.status(404).json({ error: 'Project not found' });

    const proj = projRows[0];

    // Block marks on superadmin HQ posts — no one may evaluate them
    if (proj.is_hq_post) {
      return res.status(403).json({ error: 'Marks cannot be assigned to HQ posts' });
    }

    // Faculty: verify the project belongs to one of their own evaluation groups
    if (req.user.role === 'faculty') {
      if (!proj.evaluation_group_id || proj.faculty_id !== req.user.userId) {
        return res.status(403).json({
          error: 'You can only assign marks to projects in your evaluation group',
        });
      }
    }

    // UPSERT
    const { rows } = await db.query(
      `INSERT INTO project_marks (project_id, faculty_id, marks, max_marks, remarks, updated_at)
       VALUES ($1, $2, $3, $4, $5, NOW())
       ON CONFLICT (project_id, faculty_id) DO UPDATE
         SET marks      = EXCLUDED.marks,
             max_marks  = EXCLUDED.max_marks,
             remarks    = EXCLUDED.remarks,
             updated_at = NOW()
       RETURNING id, marks, max_marks, remarks, updated_at`,
      [projectId, req.user.userId, marks, maxMarks, remarks]
    );

    res.json({ mark: rows[0] });
  } catch (err) {
    console.error('Assign marks error:', err);
    res.status(500).json({ error: 'Failed to save marks' });
  }
});

// ── GET /api/projects/:id/marks ───────────────────────────────────────────────
// Faculty fetches the mark they assigned to a specific project.
marksRouter.get('/:id/marks', requireAuth, async (req, res) => {
  if (req.user.role !== 'faculty' && req.user.role !== 'superadmin') {
    return res.status(403).json({ error: 'Unauthorized' });
  }

  const projectId = parseInt(req.params.id, 10);
  if (isNaN(projectId)) return res.status(400).json({ error: 'Invalid project id' });

  try {
    const { rows } = await db.query(
      `SELECT pm.id, pm.marks, pm.max_marks, pm.remarks, pm.updated_at,
              u.full_name AS faculty_name
       FROM project_marks pm
       JOIN users u ON u.id = pm.faculty_id
       WHERE pm.project_id = $1 AND pm.faculty_id = $2`,
      [projectId, req.user.userId]
    );

    if (!rows.length) return res.json({ mark: null });
    res.json({ mark: rows[0] });
  } catch (err) {
    console.error('Fetch marks error:', err);
    res.status(500).json({ error: 'Failed to fetch marks' });
  }
});

// ── POST /api/projects/:id/claim ──────────────────────────────────────────────
// Faculty claims an unassigned project into their group.
marksRouter.post('/:id/claim', requireAuth, async (req, res) => {
  if (req.user.role !== 'faculty') {
    return res.status(403).json({ error: 'Only faculty can claim projects' });
  }

  const projectId = parseInt(req.params.id, 10);
  if (isNaN(projectId)) return res.status(400).json({ error: 'Invalid project id' });

  const { group_id } = req.body;
  const groupId = parseInt(group_id, 10);
  if (isNaN(groupId)) return res.status(400).json({ error: 'group_id is required' });

  try {
    // Verify faculty owns this group
    const { rows: groupRows } = await db.query(
      'SELECT id, college_name, branch, grad_year FROM evaluation_groups WHERE id = $1 AND faculty_id = $2',
      [groupId, req.user.userId]
    );
    if (!groupRows.length) {
      return res.status(403).json({ error: 'You do not own this evaluation group' });
    }
    const group = groupRows[0];

    // Verify project is unassigned and from the same college+branch+batch
    const { rows: projRows } = await db.query(
      `SELECT p.id, p.evaluation_group_id, u.college_name, u.branch, u.grad_year
       FROM projects p
       JOIN users u ON u.id = p.lead_author_id
       WHERE p.id = $1`,
      [projectId]
    );
    if (!projRows.length) return res.status(404).json({ error: 'Project not found' });

    const proj = projRows[0];
    if (proj.evaluation_group_id !== null) {
      return res.status(409).json({ error: 'Project is already assigned to an evaluation group' });
    }

    const { normalizeDept: nd } = require('../utils/deptNormalizer');
    const projBranch = nd(proj.branch || '');
    const grpBranch  = nd(group.branch || '');

    // College is already guaranteed — only projects from the faculty's own
    // college/domain appear in the department view, so a cross-college claim
    // is impossible. college_name string comparison is intentionally skipped
    // because canonical normalization may differ between faculty and student
    // registration paths.
    if (projBranch !== grpBranch || proj.grad_year !== group.grad_year) {
      return res.status(400).json({
        error: 'Project does not belong to the same department and batch as your group',
      });
    }

    // Assign
    await db.query(
      'UPDATE projects SET evaluation_group_id = $1 WHERE id = $2',
      [groupId, projectId]
    );

    res.json({ success: true, message: 'Project claimed into your evaluation group' });
  } catch (err) {
    console.error('Claim project error:', err);
    res.status(500).json({ error: 'Failed to claim project' });
  }
});

// ── DELETE /api/evaluations/groups/:id ───────────────────────────────────────
// Faculty soft-deletes one of their evaluation groups.
//
// Behaviour (institutional memory vault):
//   • The evaluation_groups row is NOT removed — deleted_at is stamped instead.
//     This preserves the group's name, code, branch and grad_year metadata so
//     the faculty can later view and export marks history via GET /groups/archived.
//   • Projects that were in the group are unassigned (evaluation_group_id → NULL)
//     but are NEVER deleted — they stay in the vault as-is.
//   • project_marks rows are intentionally preserved.  They are the permanent
//     academic record. Each row is scoped to (project_id, faculty_id).
router.delete('/groups/:id', requireAuth, async (req, res) => {
  if (req.user.role !== 'faculty' && req.user.role !== 'superadmin') {
    return res.status(403).json({ error: 'Only faculty can delete evaluation groups' });
  }

  const groupId = parseInt(req.params.id, 10);
  if (isNaN(groupId)) return res.status(400).json({ error: 'Invalid group id' });

  try {
    // Verify ownership (only active groups can be deleted)
    const { rows } = await db.query(
      'SELECT id FROM evaluation_groups WHERE id = $1 AND faculty_id = $2 AND deleted_at IS NULL',
      [groupId, req.user.userId]
    );
    if (!rows.length) return res.status(403).json({ error: 'Group not found or not yours' });

    // Unassign all projects that belonged to this group.
    // project_marks rows are kept — they are permanent institutional records.
    await db.query(
      'UPDATE projects SET evaluation_group_id = NULL WHERE evaluation_group_id = $1',
      [groupId]
    );

    // Soft-delete: stamp deleted_at instead of removing the row.
    await db.query(
      'UPDATE evaluation_groups SET deleted_at = NOW() WHERE id = $1',
      [groupId]
    );

    res.json({ success: true });
  } catch (err) {
    console.error('Delete group error:', err);
    res.status(500).json({ error: 'Failed to delete group' });
  }
});

// ── GET /api/evaluations/rubric-data/department ──────────────────────────────
// Returns merged rubric data from ALL faculty in the same department/college.
// This lets any faculty member export rubric criteria scores entered by a
// colleague in the same department — solving the "blank rubric columns" bug
// when a faculty who didn't create the group tries to export.
//
// Merge rules (last-write-wins per key, newest updated_at wins):
//   templates    — union by template id; newer record wins on conflict
//   group_map    — union; newer record wins on conflict
//   project_scores — union by project id; newer record wins on conflict
router.get('/rubric-data/department', requireAuth, async (req, res) => {
  if (req.user.role !== 'faculty' && req.user.role !== 'superadmin') {
    return res.status(403).json({ error: 'Forbidden' });
  }
  try {
    // Find all faculty in the same department (same department_code or college+branch)
    const { rows: meRows } = await db.query(
      'SELECT college_name, branch, department_code FROM users WHERE id = $1',
      [req.user.userId]
    );
    if (!meRows.length) return res.status(404).json({ error: 'Profile not found' });
    const { college_name, branch, department_code } = meRows[0];

    let deptFacultyIds;
    if (department_code) {
      const { rows } = await db.query(
        `SELECT id FROM users WHERE role = 'faculty' AND department_code = $1`,
        [department_code]
      );
      deptFacultyIds = rows.map(r => r.id);
    } else if (college_name && branch) {
      const { rows } = await db.query(
        `SELECT id FROM users WHERE role = 'faculty' AND college_name ILIKE $1 AND branch = $2`,
        [`%${college_name}%`, branch]
      );
      deptFacultyIds = rows.map(r => r.id);
    } else {
      deptFacultyIds = [req.user.userId];
    }

    if (!deptFacultyIds.length) deptFacultyIds = [req.user.userId];

    // Fetch rubric_data for all dept faculty, ordered newest first so newer data wins
    const { rows: rdRows } = await db.query(
      `SELECT templates, group_map, project_scores, updated_at
       FROM rubric_data
       WHERE faculty_id = ANY($1)
       ORDER BY updated_at DESC`,
      [deptFacultyIds]
    );

    if (!rdRows.length) {
      return res.json({ templates: '[]', group_map: '{}', project_scores: '{}' });
    }

    // Merge all rows: newest row wins per key
    const mergedTemplatesMap = new Map(); // id -> template obj
    const mergedGroupMap = {};
    const mergedScores = {};

    // Process oldest first so newest overwrites (rows are newest-first from ORDER BY)
    for (const row of [...rdRows].reverse()) {
      try {
        const tmplArr = JSON.parse(row.templates || '[]');
        for (const t of tmplArr) {
          if (t && t.id) mergedTemplatesMap.set(t.id, t);
        }
      } catch { /* skip malformed */ }

      try {
        const gmap = JSON.parse(row.group_map || '{}');
        Object.assign(mergedGroupMap, gmap);
      } catch { /* skip malformed */ }

      try {
        const scores = JSON.parse(row.project_scores || '{}');
        Object.assign(mergedScores, scores);
      } catch { /* skip malformed */ }
    }

    res.json({
      templates:      JSON.stringify([...mergedTemplatesMap.values()]),
      group_map:      JSON.stringify(mergedGroupMap),
      project_scores: JSON.stringify(mergedScores),
    });
  } catch (err) {
    console.error('Get dept rubric data error:', err);
    res.status(500).json({ error: 'Failed to fetch department rubric data' });
  }
});

// ── GET /api/evaluations/rubric-data ─────────────────────────────────────────
// Faculty fetches their saved rubric templates, group→template map and
// per-project criterion scores from the database.
// Returns JSON strings matching the three localStorage keys used by rubricStorage.ts.
router.get('/rubric-data', requireAuth, async (req, res) => {
  if (req.user.role !== 'faculty' && req.user.role !== 'superadmin') {
    return res.status(403).json({ error: 'Forbidden' });
  }
  try {
    const { rows } = await db.query(
      'SELECT templates, group_map, project_scores FROM rubric_data WHERE faculty_id = $1',
      [req.user.userId]
    );
    if (!rows.length) {
      return res.json({ templates: '[]', group_map: '{}', project_scores: '{}' });
    }
    res.json(rows[0]);
  } catch (err) {
    console.error('Get rubric data error:', err);
    res.status(500).json({ error: 'Failed to fetch rubric data' });
  }
});

// ── PUT /api/evaluations/rubric-data ─────────────────────────────────────────
// Faculty upserts rubric templates, group→template map and project scores.
// Accepts any subset of the three keys — only sent keys are updated.
router.put('/rubric-data', requireAuth, async (req, res) => {
  if (req.user.role !== 'faculty' && req.user.role !== 'superadmin') {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const { templates, group_map, project_scores } = req.body;

  // Build dynamic SET clause from whichever keys were provided
  const setCols = [];
  const vals    = [req.user.userId]; // $1 is always faculty_id

  if (templates      !== undefined) { vals.push(String(templates));       setCols.push(`templates = $${vals.length}`);       }
  if (group_map      !== undefined) { vals.push(String(group_map));       setCols.push(`group_map = $${vals.length}`);       }
  if (project_scores !== undefined) { vals.push(String(project_scores));  setCols.push(`project_scores = $${vals.length}`); }

  if (setCols.length === 0) return res.json({ ok: true });

  // Always update the timestamp
  setCols.push('updated_at = NOW()');

  // Build INSERT column list and value placeholders (excluding updated_at sentinel)
  const insertCols = setCols
    .filter(s => !s.startsWith('updated_at'))
    .map(s => s.split(' = ')[0]);
  const insertPlaceholders = vals.slice(1).map((_, i) => `$${i + 2}`);

  try {
    await db.query(
      `INSERT INTO rubric_data (faculty_id, ${insertCols.join(', ')}, updated_at)
       VALUES ($1, ${insertPlaceholders.join(', ')}, NOW())
       ON CONFLICT (faculty_id) DO UPDATE SET ${setCols.join(', ')}`,
      vals
    );
    res.json({ ok: true });
  } catch (err) {
    console.error('Put rubric data error:', err);
    res.status(500).json({ error: 'Failed to save rubric data' });
  }
});

module.exports = { router, marksRouter };
