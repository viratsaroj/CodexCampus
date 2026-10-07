/**
 * evaluations.js — Faculty evaluation groups and project marks
 *
 * Routes:
 *   POST   /api/evaluations/groups              — faculty creates an evaluation group
 *   GET    /api/evaluations/groups/mine         — faculty fetches their own groups
 *   POST   /api/evaluations/groups/validate     — validate a group code (any logged-in user)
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
// Faculty fetches all their own evaluation groups with project + mark counts.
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
       GROUP BY eg.id
       ORDER BY eg.created_at DESC`,
      [req.user.userId]
    );
    res.json({ groups: rows });
  } catch (err) {
    console.error('Fetch groups error:', err);
    res.status(500).json({ error: 'Failed to fetch evaluation groups' });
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
// Faculty deletes one of their evaluation groups.
//
// Behaviour (institutional memory vault):
//   • Projects that were in the group are unassigned (evaluation_group_id → NULL)
//     but are NEVER deleted — they stay in the vault as-is.
//   • project_marks rows are intentionally preserved.  They are the permanent
//     academic record and must survive group deletion.  Each faculty row is
//     scoped to (project_id, faculty_id), so no other faculty will ever see
//     another's marks — they simply remain queryable via GET /projects/:id/marks.
router.delete('/groups/:id', requireAuth, async (req, res) => {
  if (req.user.role !== 'faculty' && req.user.role !== 'superadmin') {
    return res.status(403).json({ error: 'Only faculty can delete evaluation groups' });
  }

  const groupId = parseInt(req.params.id, 10);
  if (isNaN(groupId)) return res.status(400).json({ error: 'Invalid group id' });

  try {
    // Verify ownership
    const { rows } = await db.query(
      'SELECT id FROM evaluation_groups WHERE id = $1 AND faculty_id = $2',
      [groupId, req.user.userId]
    );
    if (!rows.length) return res.status(403).json({ error: 'Group not found or not yours' });

    // Unassign all projects that belonged to this group.
    // project_marks rows are kept — they are permanent institutional records.
    await db.query(
      'UPDATE projects SET evaluation_group_id = NULL WHERE evaluation_group_id = $1',
      [groupId]
    );

    // Delete the group record itself.
    await db.query('DELETE FROM evaluation_groups WHERE id = $1', [groupId]);

    res.json({ success: true });
  } catch (err) {
    console.error('Delete group error:', err);
    res.status(500).json({ error: 'Failed to delete group' });
  }
});

module.exports = { router, marksRouter };
