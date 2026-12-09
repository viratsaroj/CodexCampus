const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/authMiddleware');
const { normalizeCollege } = require('../utils/collegeNormalizer');
const {
  sendCollegeApprovedNotification,
  sendFacultyCodeIssuedEmail,
  sendContributionRequestEmail,
  sendMaintainStatusEmail,
  sendContributionStatusEmail,
} = require('../utils/email');

const router = express.Router();

// ── Guard: all admin routes require superadmin role ───────────────────────────
const requireSuperAdmin = (req, res, next) => {
  if (req.user.role !== 'superadmin') {
    return res.status(403).json({ error: 'Superadmin access only.' });
  }
  next();
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/admin/stats — platform-wide summary numbers
// ─────────────────────────────────────────────────────────────────────────────
router.get('/stats', requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const { rows } = await db.query(`
      SELECT
        (SELECT COUNT(*) FROM users WHERE role = 'student')    AS total_students,
        (SELECT COUNT(*) FROM users WHERE role = 'faculty')    AS total_faculty,
        (SELECT COUNT(*) FROM projects)                        AS total_projects,
        (SELECT COUNT(DISTINCT college_name) FROM users
          WHERE college_name IS NOT NULL)                      AS total_colleges,
        (SELECT COUNT(*) FROM institutions)                    AS registered_domains,
        (SELECT COUNT(*) FROM college_requests
          WHERE status = 'pending')                            AS pending_college_requests,
        (SELECT COUNT(*) FROM faculty_requests
          WHERE status = 'pending')                            AS pending_faculty_requests
    `);

    const { rows: byStatus } = await db.query(`
      SELECT status, COUNT(*) AS count FROM projects
      WHERE status IS NOT NULL GROUP BY status ORDER BY count DESC
    `);

    const { rows: topColleges } = await db.query(`
      SELECT u.college_name, COUNT(p.id) AS project_count,
             COUNT(DISTINCT u.id) AS student_count
      FROM users u
      LEFT JOIN projects p ON p.lead_author_id = u.id
      WHERE u.role = 'student' AND u.college_name IS NOT NULL
      GROUP BY u.college_name ORDER BY project_count DESC LIMIT 10
    `);

    const { rows: recentUsers } = await db.query(`
      SELECT COUNT(*) AS count FROM users
      WHERE created_at > NOW() - INTERVAL '7 days'
    `);

    res.status(200).json({
      summary: rows[0],
      byStatus,
      topColleges,
      recentRegistrations: parseInt(recentUsers[0].count) || 0,
    });
  } catch (err) {
    console.error('Admin stats error:', err);
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/admin/colleges — list all colleges with stats
// ─────────────────────────────────────────────────────────────────────────────
router.get('/colleges', requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const { rows: rawRows } = await db.query(`
      SELECT
        u.college_name,
        COUNT(DISTINCT CASE WHEN u.role = 'student' THEN u.id END) AS student_count,
        COUNT(DISTINCT CASE WHEN u.role = 'faculty' THEN u.id END) AS faculty_count,
        COUNT(DISTINCT p.id) AS project_count,
        MAX(u.created_at) AS last_active
      FROM users u
      LEFT JOIN projects p ON p.lead_author_id = u.id
      WHERE u.college_name IS NOT NULL
      GROUP BY u.college_name
      ORDER BY project_count DESC, student_count DESC
    `);

    // Merge rows that resolve to the same canonical college name
    // (catches any stragglers not yet cleaned up by the migration)
    const merged = new Map(); // canonical_name → aggregated stats
    for (const row of rawRows) {
      const canonical = normalizeCollege(row.college_name);
      if (!merged.has(canonical)) {
        merged.set(canonical, {
          college_name:  canonical,
          student_count: BigInt(row.student_count),
          faculty_count: BigInt(row.faculty_count),
          project_count: BigInt(row.project_count),
          last_active:   row.last_active,
        });
      } else {
        const existing = merged.get(canonical);
        existing.student_count += BigInt(row.student_count);
        existing.faculty_count += BigInt(row.faculty_count);
        existing.project_count += BigInt(row.project_count);
        if (row.last_active > existing.last_active) existing.last_active = row.last_active;
      }
    }

    // Convert BigInts back to numbers for JSON serialisation
    const colleges = Array.from(merged.values()).map(r => ({
      college_name:  r.college_name,
      student_count: Number(r.student_count),
      faculty_count: Number(r.faculty_count),
      project_count: Number(r.project_count),
      last_active:   r.last_active,
    }));

    // Re-sort after merge (same order as the SQL: project_count DESC, student_count DESC)
    colleges.sort((a, b) => b.project_count - a.project_count || b.student_count - a.student_count);

    res.status(200).json({ colleges });
  } catch (err) {
    console.error('Admin colleges error:', err);
    res.status(500).json({ error: 'Failed to fetch colleges' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/admin/users — all users with optional filters
// ─────────────────────────────────────────────────────────────────────────────
router.get('/users', requireAuth, requireSuperAdmin, async (req, res) => {
  const { college, role, search } = req.query;
  const page  = Math.max(1, parseInt(req.query.page)  || 1);
  const limit = Math.min(100, parseInt(req.query.limit) || 40);
  const offset = (page - 1) * limit;

  try {
    let where = `WHERE u.role != 'superadmin'`;
    const params = [];
    let idx = 1;

    if (college) { where += ` AND u.college_name ILIKE $${idx++}`; params.push(`%${college}%`); }
    if (role)    { where += ` AND u.role = $${idx++}`;             params.push(role); }
    if (search)  {
      where += ` AND (u.full_name ILIKE $${idx} OR u.email ILIKE $${idx})`;
      params.push(`%${search}%`); idx++;
    }

    const countQuery = `SELECT COUNT(*) FROM users u ${where}`;
    const dataQuery  = `
      SELECT u.id, u.full_name, u.email, u.role, u.college_name, u.branch,
             u.course, u.grad_year, u.mobile, u.created_at,
             u.is_verified, u.verification_type,
             COUNT(p.id) AS project_count
      FROM users u
      LEFT JOIN projects p ON p.lead_author_id = u.id
      ${where}
      GROUP BY u.id
      ORDER BY u.created_at DESC
      LIMIT $${idx} OFFSET $${idx + 1}
    `;

    const [countRes, dataRes] = await Promise.all([
      db.query(countQuery, params),
      db.query(dataQuery, [...params, limit, offset]),
    ]);

    res.status(200).json({
      users: dataRes.rows,
      total: parseInt(countRes.rows[0].count),
      page,
      limit,
    });
  } catch (err) {
    console.error('Admin users error:', err);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// PUT /api/admin/users/:id/verify — grant or revoke a verification tick
// ─────────────────────────────────────────────────────────────────────────────
router.put('/users/:id/verify', requireAuth, requireSuperAdmin, async (req, res) => {
  const { id } = req.params;
  const { is_verified, verification_type } = req.body;
  if (typeof is_verified !== 'boolean') {
    return res.status(400).json({ error: 'is_verified must be boolean' });
  }
  if (verification_type !== null && !['blue', 'gold'].includes(verification_type)) {
    return res.status(400).json({ error: "verification_type must be 'blue', 'gold', or null" });
  }
  try {
    await db.query(
      'UPDATE users SET is_verified = $1, verification_type = $2 WHERE id = $3',
      [is_verified, verification_type, id]
    );
    res.json({ success: true });
  } catch (err) {
    console.error('Admin verify error:', err);
    res.status(500).json({ error: 'Failed to update verification' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/admin/verifications — list all verified users with optional type filter
// ─────────────────────────────────────────────────────────────────────────────
router.get('/verifications', requireAuth, requireSuperAdmin, async (req, res) => {
  const { page = 1, limit = 50, type } = req.query;
  const offset = (page - 1) * limit;
  let query = `SELECT id, full_name, email, role, college_name, is_verified, verification_type, created_at
               FROM users WHERE is_verified = true`;
  const params = [];
  if (type === 'blue' || type === 'gold') {
    params.push(type);
    query += ` AND verification_type = $${params.length}`;
  }
  query += ` ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
  params.push(limit, offset);
  try {
    const result = await db.query(query, params);
    res.json({ users: result.rows, page: Number(page), limit: Number(limit) });
  } catch (err) {
    console.error('Admin verifications error:', err);
    res.status(500).json({ error: 'Failed to fetch verifications' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/admin/projects — all projects with optional filters
// ─────────────────────────────────────────────────────────────────────────────
router.get('/projects', requireAuth, requireSuperAdmin, async (req, res) => {
  const { college, status, search } = req.query;
  const page  = Math.max(1, parseInt(req.query.page)  || 1);
  const limit = Math.min(100, parseInt(req.query.limit) || 40);
  const offset = (page - 1) * limit;

  try {
    let where = 'WHERE 1=1';
    const params = [];
    let idx = 1;

    if (college) { where += ` AND u.college_name ILIKE $${idx++}`; params.push(`%${college}%`); }
    if (status)  { where += ` AND p.status = $${idx++}`;           params.push(status); }
    if (search)  {
      where += ` AND (p.title ILIKE $${idx} OR p.description ILIKE $${idx})`;
      params.push(`%${search}%`); idx++;
    }

    const countQuery = `
      SELECT COUNT(*) FROM projects p
      JOIN users u ON p.lead_author_id = u.id ${where}
    `;
    const dataQuery = `
      SELECT p.id, p.title, p.description, p.status, p.live_link, p.created_at,
             p.is_hq_post,
             u.full_name AS author_name, u.email AS author_email,
             u.college_name, u.branch AS author_branch,
             array_agg(DISTINCT ts.name) AS tech_stacks,
             (SELECT COUNT(*) FROM reports r
              WHERE r.target_type = 'project' AND r.target_id = p.id AND r.status = 'open') AS open_report_count
      FROM projects p
      JOIN users u ON p.lead_author_id = u.id
      LEFT JOIN tech_stacks ts ON ts.project_id = p.id
      ${where}
      GROUP BY p.id, u.full_name, u.email, u.college_name, u.branch
      ORDER BY p.created_at DESC
      LIMIT $${idx} OFFSET $${idx + 1}
    `;

    const [countRes, dataRes] = await Promise.all([
      db.query(countQuery, params),
      db.query(dataQuery, [...params, limit, offset]),
    ]);

    res.status(200).json({
      projects: dataRes.rows,
      total: parseInt(countRes.rows[0].count),
      page,
      limit,
    });
  } catch (err) {
    console.error('Admin projects error:', err);
    res.status(500).json({ error: 'Failed to fetch projects' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/admin/users/:id — hard-delete user and all their data
// DELETE /api/admin/users/:id/projects — delete only this user's projects
// ─────────────────────────────────────────────────────────────────────────────
router.delete('/users/:id', requireAuth, requireSuperAdmin, async (req, res) => {
  const userId = parseInt(req.params.id, 10);
  if (isNaN(userId)) return res.status(400).json({ error: 'Invalid user id' });

  try {
    // Cascade: project_members, tech_stacks, saved_projects all have ON DELETE CASCADE
    const { rowCount } = await db.query('DELETE FROM users WHERE id = $1', [userId]);
    if (rowCount === 0) return res.status(404).json({ error: 'User not found' });
    res.json({ message: 'User and all associated data deleted successfully.' });
  } catch (err) {
    console.error('Delete user error:', err);
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

router.delete('/users/:id/projects', requireAuth, requireSuperAdmin, async (req, res) => {
  const userId = parseInt(req.params.id, 10);
  if (isNaN(userId)) return res.status(400).json({ error: 'Invalid user id' });

  try {
    const { rowCount } = await db.query(
      'DELETE FROM projects WHERE lead_author_id = $1', [userId]
    );
    res.json({ message: `${rowCount} project(s) deleted. User account kept.` });
  } catch (err) {
    console.error('Delete user projects error:', err);
    res.status(500).json({ error: 'Failed to delete projects' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/admin/projects/:id — delete a single project
// ─────────────────────────────────────────────────────────────────────────────
router.delete('/projects/:id', requireAuth, requireSuperAdmin, async (req, res) => {
  const projectId = parseInt(req.params.id, 10);
  if (isNaN(projectId)) return res.status(400).json({ error: 'Invalid project id' });

  try {
    const { rowCount } = await db.query('DELETE FROM projects WHERE id = $1', [projectId]);
    if (rowCount === 0) return res.status(404).json({ error: 'Project not found' });
    res.json({ message: 'Project deleted successfully.' });
  } catch (err) {
    console.error('Delete project error:', err);
    res.status(500).json({ error: 'Failed to delete project' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET  /api/admin/requests/colleges — list college registration requests
// GET  /api/admin/requests/faculty  — list faculty/department requests
// POST /api/admin/requests/colleges/:id/approve
// POST /api/admin/requests/colleges/:id/reject
// POST /api/admin/requests/faculty/:id/approve
// POST /api/admin/requests/faculty/:id/reject
// ─────────────────────────────────────────────────────────────────────────────
router.get('/requests/colleges', requireAuth, requireSuperAdmin, async (req, res) => {
  const { status } = req.query;
  try {
    let where = 'WHERE 1=1';
    const params = [];
    if (status) { where += ' AND status = $1'; params.push(status); }
    const { rows } = await db.query(
      `SELECT id, student_name, student_email, college_name, domain, message, status, created_at
       FROM college_requests ${where} ORDER BY created_at DESC`,
      params
    );
    res.json({ requests: rows });
  } catch (err) {
    console.error('Admin college requests error:', err);
    res.status(500).json({ error: 'Failed to fetch college requests' });
  }
});

router.get('/requests/faculty', requireAuth, requireSuperAdmin, async (req, res) => {
  const { status } = req.query;
  try {
    let where = 'WHERE 1=1';
    const params = [];
    if (status) { where += ' AND status = $1'; params.push(status); }
    const { rows } = await db.query(
      `SELECT id, faculty_name, faculty_email, college_name, department, domain, message,
              status, generated_code, created_at
       FROM faculty_requests ${where} ORDER BY created_at DESC`,
      params
    );
    res.json({ requests: rows });
  } catch (err) {
    console.error('Admin faculty requests error:', err);
    res.status(500).json({ error: 'Failed to fetch faculty requests' });
  }
});

router.post('/requests/colleges/:id/approve', requireAuth, requireSuperAdmin, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: 'Invalid request id' });
  try {
    const { rows } = await db.query('SELECT * FROM college_requests WHERE id = $1', [id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Request not found' });
    const r = rows[0];
    if (r.status === 'approved') return res.json({ message: 'Already approved.' });

    // Register the domain — normalize the name first so the stored canonical
    // value is clean for all future registrants on this domain.
    await db.query(
      `INSERT INTO institutions (name, domain_regex) VALUES ($1, $2)
       ON CONFLICT DO NOTHING`,
      [normalizeCollege(r.college_name), r.domain]
    );
    await db.query(`UPDATE college_requests SET status = 'approved' WHERE id = $1`, [id]);

    // Email student
    await sendCollegeApprovedNotification({
      studentEmail: r.student_email,
      studentName: r.student_name,
      collegeName: r.college_name,
      domain: r.domain,
    });

    res.json({ message: `Approved. ${r.student_email} has been notified.` });
  } catch (err) {
    console.error('Approve college request error:', err);
    res.status(500).json({ error: 'Failed to approve request' });
  }
});

router.post('/requests/colleges/:id/reject', requireAuth, requireSuperAdmin, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: 'Invalid request id' });
  try {
    const { rowCount } = await db.query(
      `UPDATE college_requests SET status = 'rejected' WHERE id = $1`, [id]
    );
    if (rowCount === 0) return res.status(404).json({ error: 'Request not found' });
    res.json({ message: 'Request rejected.' });
  } catch (err) {
    console.error('Reject college request error:', err);
    res.status(500).json({ error: 'Failed to reject request' });
  }
});

router.post('/requests/faculty/:id/approve', requireAuth, requireSuperAdmin, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: 'Invalid request id' });
  try {
    const { rows } = await db.query('SELECT * FROM faculty_requests WHERE id = $1', [id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Request not found' });
    const r = rows[0];
    if (r.status === 'issued') return res.json({ message: 'Code already issued.' });

    const code = r.generated_code;

    // Register domain + code in institutions
    await db.query(
      `INSERT INTO institutions (name, domain_regex, unique_code)
       VALUES ($1, $2, $3)
       ON CONFLICT (unique_code) DO UPDATE SET domain_regex = EXCLUDED.domain_regex, name = EXCLUDED.name`,
      [r.college_name, r.domain, code]
    );
    await db.query(`UPDATE faculty_requests SET status = 'issued' WHERE id = $1`, [id]);

    // Email faculty their code
    await sendFacultyCodeIssuedEmail({
      facultyEmail: r.faculty_email,
      facultyName: r.faculty_name,
      collegeName: r.college_name,
      department: r.department,
      code,
    });

    res.json({ message: `Code ${code} issued. ${r.faculty_email} has been notified.` });
  } catch (err) {
    console.error('Approve faculty request error:', err);
    res.status(500).json({ error: 'Failed to approve faculty request' });
  }
});

router.post('/requests/faculty/:id/reject', requireAuth, requireSuperAdmin, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: 'Invalid request id' });
  try {
    const { rowCount } = await db.query(
      `UPDATE faculty_requests SET status = 'rejected' WHERE id = $1`, [id]
    );
    if (rowCount === 0) return res.status(404).json({ error: 'Request not found' });
    res.json({ message: 'Request rejected.' });
  } catch (err) {
    console.error('Reject faculty request error:', err);
    res.status(500).json({ error: 'Failed to reject faculty request' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// Contribution Requests
// GET  /api/admin/contributions         — list all, optional filter ?project_id= &status=
// PUT  /api/admin/contributions/:id     — update status
// DELETE /api/admin/contributions/:id   — delete
// ─────────────────────────────────────────────────────────────────────────────
router.get('/contributions', requireAuth, requireSuperAdmin, async (req, res) => {
  const { project_id, status } = req.query;
  const page  = Math.max(1, parseInt(req.query.page)  || 1);
  const limit = Math.min(100, parseInt(req.query.limit) || 40);
  const offset = (page - 1) * limit;

  try {
    const params = [];
    let idx = 1;
    let where = 'WHERE 1=1';
    if (project_id) { where += ` AND cr.project_id = $${idx++}`; params.push(parseInt(project_id, 10)); }
    if (status)     { where += ` AND cr.status = $${idx++}`;     params.push(status); }

    const countQuery = `SELECT COUNT(*) FROM contribution_requests cr ${where}`;
    const dataQuery = `
      SELECT cr.id, cr.project_id, p.title AS project_title,
             cr.full_name, cr.personal_email, cr.college_email,
             cr.mobile, cr.current_year, cr.college_name,
             cr.message, cr.status, cr.created_at
      FROM contribution_requests cr
      JOIN projects p ON p.id = cr.project_id
      ${where}
      ORDER BY cr.created_at DESC
      LIMIT $${idx} OFFSET $${idx + 1}
    `;

    const [countRes, dataRes] = await Promise.all([
      db.query(countQuery, params),
      db.query(dataQuery, [...params, limit, offset]),
    ]);

    res.json({
      contributions: dataRes.rows,
      total: parseInt(countRes.rows[0].count),
      page,
      limit,
    });
  } catch (err) {
    console.error('Admin contributions error:', err);
    res.status(500).json({ error: 'Failed to fetch contributions' });
  }
});

router.put('/contributions/:id', requireAuth, requireSuperAdmin, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
  const { status, adminNote } = req.body;
  const allowed = ['pending', 'reviewed', 'accepted', 'rejected'];
  if (!allowed.includes(status)) return res.status(400).json({ error: 'Invalid status value' });

  try {
    // Fetch the request to get the applicant's email + name for notification
    const { rows } = await db.query(
      `SELECT cr.full_name, cr.personal_email, p.title AS project_title
       FROM contribution_requests cr JOIN projects p ON p.id = cr.project_id
       WHERE cr.id = $1`, [id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Contribution request not found' });

    const { rowCount } = await db.query(
      'UPDATE contribution_requests SET status = $1 WHERE id = $2', [status, id]
    );
    if (rowCount === 0) return res.status(404).json({ error: 'Contribution request not found' });

    // Notify applicant on actionable status changes — best-effort
    if (['reviewed', 'accepted', 'rejected'].includes(status)) {
      sendContributionStatusEmail({
        toEmail: rows[0].personal_email,
        fullName: rows[0].full_name,
        projectTitle: rows[0].project_title,
        status,
        adminNote: adminNote || null,
      }).catch(err => console.error('Contribution status email error (non-fatal):', err));
    }

    res.json({ message: 'Status updated.' });
  } catch (err) {
    console.error('Update contribution error:', err);
    res.status(500).json({ error: 'Failed to update status' });
  }
});

router.delete('/contributions/:id', requireAuth, requireSuperAdmin, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
  try {
    const { rowCount } = await db.query('DELETE FROM contribution_requests WHERE id = $1', [id]);
    if (rowCount === 0) return res.status(404).json({ error: 'Contribution request not found' });
    res.json({ message: 'Deleted.' });
  } catch (err) {
    console.error('Delete contribution error:', err);
    res.status(500).json({ error: 'Failed to delete' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// Maintainer Applications
// GET /api/admin/maintainers          — list, filter ?status= &project_id=
// PUT /api/admin/maintainers/:id      — update status + optional adminNote
// DELETE /api/admin/maintainers/:id   — hard delete
// ─────────────────────────────────────────────────────────────────────────────
router.get('/maintainers', requireAuth, requireSuperAdmin, async (req, res) => {
  const { project_id, status } = req.query;
  const page  = Math.max(1, parseInt(req.query.page)  || 1);
  const limit = Math.min(100, parseInt(req.query.limit) || 40);
  const offset = (page - 1) * limit;

  try {
    const params = [];
    let idx = 1;
    let where = 'WHERE 1=1';
    if (project_id) { where += ` AND mr.project_id = $${idx++}`; params.push(parseInt(project_id, 10)); }
    if (status)     { where += ` AND mr.status = $${idx++}`;     params.push(status); }

    const countQuery = `SELECT COUNT(*) FROM maintain_requests mr ${where}`;
    const dataQuery = `
      SELECT mr.id, mr.project_id, p.title AS project_title,
             mr.full_name, mr.personal_email, mr.college_email,
             mr.mobile, mr.current_year, mr.college_name,
             mr.message, mr.status, mr.created_at
      FROM maintain_requests mr
      JOIN projects p ON p.id = mr.project_id
      ${where}
      ORDER BY mr.created_at DESC
      LIMIT $${idx} OFFSET $${idx + 1}
    `;

    const [countRes, dataRes] = await Promise.all([
      db.query(countQuery, params),
      db.query(dataQuery, [...params, limit, offset]),
    ]);

    res.json({
      maintainers: dataRes.rows,
      total: parseInt(countRes.rows[0].count),
      page,
      limit,
    });
  } catch (err) {
    console.error('Admin maintainers error:', err);
    res.status(500).json({ error: 'Failed to fetch maintainer applications' });
  }
});

router.put('/maintainers/:id', requireAuth, requireSuperAdmin, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
  const { status, adminNote } = req.body;
  const allowed = ['pending', 'reviewed', 'accepted', 'rejected'];
  if (!allowed.includes(status)) return res.status(400).json({ error: 'Invalid status value' });

  try {
    // Fetch applicant details for notification
    const { rows } = await db.query(
      `SELECT mr.full_name, mr.personal_email, p.title AS project_title
       FROM maintain_requests mr JOIN projects p ON p.id = mr.project_id
       WHERE mr.id = $1`, [id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Maintainer application not found' });

    const { rowCount } = await db.query(
      'UPDATE maintain_requests SET status = $1 WHERE id = $2', [status, id]
    );
    if (rowCount === 0) return res.status(404).json({ error: 'Maintainer application not found' });

    // Notify applicant on actionable status changes — best-effort
    if (['reviewed', 'accepted', 'rejected'].includes(status)) {
      sendMaintainStatusEmail({
        toEmail: rows[0].personal_email,
        fullName: rows[0].full_name,
        projectTitle: rows[0].project_title,
        status,
        adminNote: adminNote || null,
      }).catch(err => console.error('Maintain status email error (non-fatal):', err));
    }

    res.json({ message: 'Status updated.' });
  } catch (err) {
    console.error('Update maintainer error:', err);
    res.status(500).json({ error: 'Failed to update status' });
  }
});

router.delete('/maintainers/:id', requireAuth, requireSuperAdmin, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
  try {
    const { rowCount } = await db.query('DELETE FROM maintain_requests WHERE id = $1', [id]);
    if (rowCount === 0) return res.status(404).json({ error: 'Maintainer application not found' });
    res.json({ message: 'Deleted.' });
  } catch (err) {
    console.error('Delete maintainer error:', err);
    res.status(500).json({ error: 'Failed to delete' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// Reports (content moderation — industry-standard structured reports)
// GET /api/admin/reports            — list, filter ?status= &category= &target_type=
// PUT /api/admin/reports/:id/status — update status (open→under_review→resolved→dismissed)
// ─────────────────────────────────────────────────────────────────────────────
router.get('/reports', requireAuth, requireSuperAdmin, async (req, res) => {
  const { status, category, target_type } = req.query;
  const page  = Math.max(1, parseInt(req.query.page)  || 1);
  const limit = Math.min(100, parseInt(req.query.limit) || 40);
  const offset = (page - 1) * limit;

  try {
    const params = [];
    let idx = 1;
    let where = 'WHERE 1=1';
    if (status)      { where += ` AND r.status = $${idx++}`;      params.push(status); }
    if (category)    { where += ` AND r.category = $${idx++}`;    params.push(category); }
    if (target_type) { where += ` AND r.target_type = $${idx++}`; params.push(target_type); }

    const countQuery = `SELECT COUNT(*) FROM reports r ${where}`;
    const dataQuery = `
      SELECT r.id, r.target_type, r.target_id, r.category, r.description,
             r.severity, r.status, r.created_at, r.resolved_at,
             u.full_name AS reporter_name, u.email AS reporter_email,
             CASE
               WHEN r.target_type = 'project' THEN p.title
               WHEN r.target_type = 'user'    THEN tu.full_name
             END AS target_name
      FROM reports r
      LEFT JOIN users u  ON u.id  = r.reporter_id
      LEFT JOIN projects p ON r.target_type = 'project' AND p.id = r.target_id
      LEFT JOIN users tu   ON r.target_type = 'user'    AND tu.id = r.target_id
      ${where}
      ORDER BY
        CASE r.severity WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END,
        r.created_at DESC
      LIMIT $${idx} OFFSET $${idx + 1}
    `;

    const [countRes, dataRes] = await Promise.all([
      db.query(countQuery, params),
      db.query(dataQuery, [...params, limit, offset]),
    ]);

    res.json({
      reports: dataRes.rows,
      total: parseInt(countRes.rows[0].count),
      page,
      limit,
    });
  } catch (err) {
    console.error('Admin reports error:', err);
    res.status(500).json({ error: 'Failed to fetch reports' });
  }
});

router.put('/reports/:id/status', requireAuth, requireSuperAdmin, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
  const { status } = req.body;
  const allowed = ['open', 'under_review', 'resolved', 'dismissed'];
  if (!allowed.includes(status)) return res.status(400).json({ error: 'Invalid status value' });

  try {
    const resolvedAt = (status === 'resolved' || status === 'dismissed') ? new Date() : null;
    const { rowCount } = await db.query(
      `UPDATE reports SET status = $1, resolved_by = $2, resolved_at = $3 WHERE id = $4`,
      [status, req.user.userId, resolvedAt, id]
    );
    if (rowCount === 0) return res.status(404).json({ error: 'Report not found' });
    res.json({ message: 'Report status updated.' });
  } catch (err) {
    console.error('Update report status error:', err);
    res.status(500).json({ error: 'Failed to update report' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// Data Export — CSV download
// GET /api/admin/export?type=users|projects|contributions|all&...filters
//
// Auth token passed as query param ?token= because browser window.open()
// cannot set Authorization headers.
// ─────────────────────────────────────────────────────────────────────────────
const jwt      = require('jsonwebtoken');
const ExcelJS  = require('exceljs');

router.get('/export', async (req, res) => {
  // Accept token from Authorization header (Bearer) or HttpOnly cookie.
  // We deliberately do NOT accept it as a query param — tokens in URLs appear
  // in server logs, browser history, and Referer headers.
  let token = null;
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.split(' ')[1];
  } else if (req.cookies && req.cookies.cc_token) {
    token = req.cookies.cc_token;
  }
  if (!token) return res.status(401).json({ error: 'No token provided' });
  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
  if (decoded.role !== 'superadmin') return res.status(403).json({ error: 'Superadmin only' });

  const { type = 'users', college, role, status, search } = req.query;

  try {
    let csvContent = '';
    const ts = new Date().toISOString().slice(0, 10);

    if (type === 'users' || type === 'all') {
      const params = [];
      let idx = 1;
      let where = `WHERE u.role != 'superadmin'`;
      if (college) { where += ` AND u.college_name ILIKE $${idx++}`; params.push(`%${college}%`); }
      if (role)    { where += ` AND u.role = $${idx++}`;             params.push(role); }
      if (search)  {
        where += ` AND (u.full_name ILIKE $${idx} OR u.email ILIKE $${idx})`;
        params.push(`%${search}%`); idx++;
      }

      const { rows } = await db.query(`
        SELECT u.id, u.full_name, u.email, u.mobile, u.role, u.college_name,
               u.branch, u.course, u.grad_year, u.created_at,
               COUNT(p.id) AS project_count
        FROM users u
        LEFT JOIN projects p ON p.lead_author_id = u.id
        ${where}
        GROUP BY u.id
        ORDER BY u.created_at DESC
      `, params);

      csvContent += 'id,full_name,email,mobile,role,college_name,branch,course,grad_year,project_count,joined_at\n';
      for (const r of rows) {
        csvContent += [
          r.id, esc(r.full_name), esc(r.email), esc(r.mobile || ''),
          r.role, esc(r.college_name || ''), esc(r.branch || ''),
          esc(r.course || ''), r.grad_year || '', r.project_count,
          r.created_at ? r.created_at.toISOString() : '',
        ].join(',') + '\n';
      }
      if (type === 'all') csvContent += '\n';
    }

    if (type === 'projects' || type === 'all') {
      const params = [];
      let idx = 1;
      let where = 'WHERE 1=1';
      if (college) { where += ` AND u.college_name ILIKE $${idx++}`; params.push(`%${college}%`); }
      if (status)  { where += ` AND p.status = $${idx++}`;           params.push(status); }
      if (search)  {
        where += ` AND (p.title ILIKE $${idx} OR p.description ILIKE $${idx})`;
        params.push(`%${search}%`); idx++;
      }

      const { rows } = await db.query(`
        SELECT p.id, p.title, p.description, p.status, p.live_link,
               p.is_hq_post, p.created_at,
               u.full_name AS author_name, u.email AS author_email,
               u.college_name, u.branch AS author_branch,
               array_to_string(array_agg(DISTINCT ts.name), '; ') AS tech_stacks
        FROM projects p
        JOIN users u ON p.lead_author_id = u.id
        LEFT JOIN tech_stacks ts ON ts.project_id = p.id
        ${where}
        GROUP BY p.id, u.full_name, u.email, u.college_name, u.branch
        ORDER BY p.created_at DESC
      `, params);

      csvContent += 'id,title,description,status,live_link,tech_stacks,is_hq_post,author_name,author_email,college_name,author_branch,created_at\n';
      for (const r of rows) {
        csvContent += [
          r.id, esc(r.title), esc(r.description || ''), esc(r.status || ''),
          esc(r.live_link || ''), esc(r.tech_stacks || ''),
          r.is_hq_post ? 'yes' : 'no',
          esc(r.author_name), esc(r.author_email),
          esc(r.college_name || ''), esc(r.author_branch || ''),
          r.created_at ? r.created_at.toISOString() : '',
        ].join(',') + '\n';
      }
      if (type === 'all') csvContent += '\n';
    }

    if (type === 'contributions' || type === 'all') {
      const { rows } = await db.query(`
        SELECT cr.id, p.title AS project_title,
               cr.full_name, cr.personal_email, cr.college_email,
               cr.mobile, cr.current_year, cr.college_name,
               cr.message, cr.status, cr.created_at
        FROM contribution_requests cr
        JOIN projects p ON p.id = cr.project_id
        ORDER BY cr.created_at DESC
      `);

      csvContent += 'id,project_title,full_name,personal_email,college_email,mobile,current_year,college_name,message,status,submitted_at\n';
      for (const r of rows) {
        csvContent += [
          r.id, esc(r.project_title), esc(r.full_name),
          esc(r.personal_email), esc(r.college_email || ''),
          esc(r.mobile), esc(r.current_year), esc(r.college_name || ''),
          esc(r.message || ''), r.status,
          r.created_at ? r.created_at.toISOString() : '',
        ].join(',') + '\n';
      }
    }

    if (type === 'applications') {
      const { post_type: exportPostType, format } = req.query;
      const params = [];
      let where = 'WHERE 1=1';
      if (exportPostType) { where += ` AND aa.post_type = $1`; params.push(exportPostType); }

      const { rows } = await db.query(`
        SELECT aa.id, p.title AS post_title, aa.post_type,
               aa.applicant_name, aa.applicant_email, aa.applicant_mobile,
               aa.current_year, aa.college_name,
               aa.linkedin_url, aa.github_url, aa.resume_link,
               aa.message, aa.status, aa.admin_note, aa.created_at
        FROM admin_applications aa
        LEFT JOIN projects p ON p.id = aa.post_id
        ${where}
        ORDER BY aa.created_at DESC
      `, params);

      if (format === 'xlsx') {
        const wb = new ExcelJS.Workbook();
        const ws = wb.addWorksheet('Applications');
        ws.columns = [
          { header: 'ID',             key: 'id',              width: 8  },
          { header: 'Post Title',     key: 'post_title',      width: 30 },
          { header: 'Post Type',      key: 'post_type',       width: 16 },
          { header: 'Applicant Name', key: 'applicant_name',  width: 24 },
          { header: 'Email',          key: 'applicant_email', width: 30 },
          { header: 'Mobile',         key: 'applicant_mobile',width: 16 },
          { header: 'Year',           key: 'current_year',    width: 8  },
          { header: 'College',        key: 'college_name',    width: 28 },
          { header: 'LinkedIn',       key: 'linkedin_url',    width: 30 },
          { header: 'GitHub',         key: 'github_url',      width: 30 },
          { header: 'Resume',         key: 'resume_link',     width: 30 },
          { header: 'Message',        key: 'message',         width: 40 },
          { header: 'Status',         key: 'status',          width: 14 },
          { header: 'Admin Note',     key: 'admin_note',      width: 30 },
          { header: 'Submitted At',   key: 'created_at',      width: 24 },
        ];
        for (const r of rows) {
          ws.addRow({
            id: r.id, post_title: r.post_title, post_type: r.post_type,
            applicant_name: r.applicant_name, applicant_email: r.applicant_email,
            applicant_mobile: r.applicant_mobile || '',
            current_year: r.current_year || '', college_name: r.college_name || '',
            linkedin_url: r.linkedin_url || '', github_url: r.github_url || '',
            resume_link: r.resume_link || '', message: r.message || '',
            status: r.status, admin_note: r.admin_note || '',
            created_at: r.created_at ? r.created_at.toISOString() : '',
          });
        }
        const xlsxFilename = `codexcampus-applications-${ts}.xlsx`;
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${xlsxFilename}"`);
        await wb.xlsx.write(res);
        return res.end();
      }

      csvContent += 'id,post_title,post_type,applicant_name,applicant_email,mobile,current_year,college_name,linkedin_url,github_url,resume_link,message,status,admin_note,submitted_at\n';
      for (const r of rows) {
        csvContent += [
          r.id, esc(r.post_title), esc(r.post_type),
          esc(r.applicant_name), esc(r.applicant_email), esc(r.applicant_mobile || ''),
          esc(r.current_year || ''), esc(r.college_name || ''),
          esc(r.linkedin_url || ''), esc(r.github_url || ''), esc(r.resume_link || ''),
          esc(r.message || ''), r.status, esc(r.admin_note || ''),
          r.created_at ? r.created_at.toISOString() : '',
        ].join(',') + '\n';
      }
    }

    const filename = `codexcampus-${type}-${ts}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send('\uFEFF' + csvContent); // BOM for Excel UTF-8 compatibility
  } catch (err) {
    console.error('Export error:', err);
    res.status(500).json({ error: 'Export failed' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// Admin Applications (HQ / Hackathon / Problem Statement applicants)
// GET    /api/admin/applications            — list, filter ?post_type= &status= &post_id=
// PUT    /api/admin/applications/:id        — update status + admin_note
// DELETE /api/admin/applications/:id        — hard delete
// ─────────────────────────────────────────────────────────────────────────────
router.get('/applications', requireAuth, requireSuperAdmin, async (req, res) => {
  const { post_type, post_id, status } = req.query;
  const page   = Math.max(1, parseInt(req.query.page)  || 1);
  const limit  = Math.min(100, parseInt(req.query.limit) || 40);
  const offset = (page - 1) * limit;

  try {
    const params = [];
    let idx = 1;
    let where = 'WHERE 1=1';
    if (post_type) { where += ` AND aa.post_type = $${idx++}`; params.push(post_type); }
    if (post_id)   { where += ` AND aa.post_id = $${idx++}`;   params.push(parseInt(post_id, 10)); }
    if (status)    { where += ` AND aa.status = $${idx++}`;    params.push(status); }

    const countQuery = `SELECT COUNT(*) FROM admin_applications aa ${where}`;
    const dataQuery  = `
      SELECT aa.id, aa.post_id, p.title AS post_title, aa.post_type,
             aa.applicant_name, aa.applicant_email, aa.applicant_mobile,
             aa.current_year, aa.college_name,
             aa.linkedin_url, aa.github_url, aa.resume_link,
             aa.message, aa.status, aa.admin_note, aa.created_at, aa.updated_at
      FROM admin_applications aa
      JOIN projects p ON p.id = aa.post_id
      ${where}
      ORDER BY aa.created_at DESC
      LIMIT $${idx} OFFSET $${idx + 1}
    `;

    const [countRes, dataRes] = await Promise.all([
      db.query(countQuery, params),
      db.query(dataQuery, [...params, limit, offset]),
    ]);

    res.json({
      applications: dataRes.rows,
      total: parseInt(countRes.rows[0].count),
      page,
      limit,
    });
  } catch (err) {
    console.error('Admin applications error:', err);
    res.status(500).json({ error: 'Failed to fetch applications' });
  }
});

router.put('/applications/:id', requireAuth, requireSuperAdmin, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
  const { status, adminNote } = req.body;
  const allowed = ['pending', 'reviewed', 'accepted', 'rejected'];
  if (status && !allowed.includes(status)) return res.status(400).json({ error: 'Invalid status value' });

  try {
    const setParts = ['updated_at = NOW()'];
    const params   = [];
    let idx = 1;
    if (status)    { setParts.push(`status = $${idx++}`);     params.push(status); }
    if (adminNote !== undefined) { setParts.push(`admin_note = $${idx++}`); params.push(adminNote || null); }
    params.push(id);
    const { rowCount } = await db.query(
      `UPDATE admin_applications SET ${setParts.join(', ')} WHERE id = $${idx}`,
      params
    );
    if (rowCount === 0) return res.status(404).json({ error: 'Application not found' });
    res.json({ message: 'Updated.' });
  } catch (err) {
    console.error('Update application error:', err);
    res.status(500).json({ error: 'Failed to update application' });
  }
});

router.delete('/applications/:id', requireAuth, requireSuperAdmin, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
  try {
    const { rowCount } = await db.query('DELETE FROM admin_applications WHERE id = $1', [id]);
    if (rowCount === 0) return res.status(404).json({ error: 'Application not found' });
    res.json({ message: 'Deleted.' });
  } catch (err) {
    console.error('Delete application error:', err);
    res.status(500).json({ error: 'Failed to delete' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// Post Acknowledgements (Announcement / Notice "read" tracking)
// GET /api/admin/posts/:id/acknowledgements — count + list of who acknowledged
// ─────────────────────────────────────────────────────────────────────────────
router.get('/posts/:id/acknowledgements', requireAuth, requireSuperAdmin, async (req, res) => {
  const postId = parseInt(req.params.id, 10);
  if (isNaN(postId)) return res.status(400).json({ error: 'Invalid post id' });
  const page   = Math.max(1, parseInt(req.query.page) || 1);
  const limit  = Math.min(100, parseInt(req.query.limit) || 50);
  const offset = (page - 1) * limit;

  try {
    const [countRes, dataRes] = await Promise.all([
      db.query('SELECT COUNT(*) FROM post_acknowledgements WHERE post_id = $1', [postId]),
      db.query(`
        SELECT u.id, u.full_name, u.email, u.college_name, pa.acknowledged_at
        FROM post_acknowledgements pa
        JOIN users u ON u.id = pa.user_id
        WHERE pa.post_id = $1
        ORDER BY pa.acknowledged_at DESC
        LIMIT $2 OFFSET $3
      `, [postId, limit, offset]),
    ]);
    res.json({
      total: parseInt(countRes.rows[0].count),
      acknowledgements: dataRes.rows,
      page,
      limit,
    });
  } catch (err) {
    console.error('Acknowledgements error:', err);
    res.status(500).json({ error: 'Failed to fetch acknowledgements' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// IdeaVault (private superadmin ideas — never exposed to other users)
// GET    /api/admin/ideas            — list, filter ?status= &priority= &category=
// POST   /api/admin/ideas            — create
// PUT    /api/admin/ideas/:id        — update
// DELETE /api/admin/ideas/:id        — delete
// PUT    /api/admin/ideas/:id/publish-request — mark as publish_requested
// ─────────────────────────────────────────────────────────────────────────────
router.get('/ideas', requireAuth, requireSuperAdmin, async (req, res) => {
  const { status, priority, category } = req.query;
  try {
    const params = [];
    let idx = 1;
    let where = 'WHERE 1=1';
    if (status)   { where += ` AND status = $${idx++}`;   params.push(status); }
    if (priority) { where += ` AND priority = $${idx++}`; params.push(priority); }
    if (category) { where += ` AND category ILIKE $${idx++}`; params.push(`%${category}%`); }

    const { rows } = await db.query(
      `SELECT * FROM idea_vault ${where} ORDER BY
         CASE priority WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END,
         created_at DESC`,
      params
    );
    res.json({ ideas: rows });
  } catch (err) {
    console.error('IdeaVault list error:', err);
    res.status(500).json({ error: 'Failed to fetch ideas' });
  }
});

router.post('/ideas', requireAuth, requireSuperAdmin, async (req, res) => {
  const { title, description, category, priority, status, tags, notes, target_release } = req.body;
  if (!title || !title.trim()) return res.status(400).json({ error: 'Title is required.' });
  if (title.trim().length > 300) return res.status(400).json({ error: 'Title must be 300 characters or fewer.' });
  const validPriorities = ['low', 'medium', 'high', 'critical'];
  const validStatuses   = ['idea', 'planned', 'in_progress', 'shipped', 'archived'];
  const safePriority = validPriorities.includes(priority) ? priority : 'medium';
  const safeStatus   = validStatuses.includes(status)     ? status   : 'idea';

  try {
    const { rows } = await db.query(
      `INSERT INTO idea_vault (title, description, category, priority, status, tags, notes, target_release)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [title.trim(), description || null, category || null, safePriority, safeStatus,
       tags || null, notes || null, target_release || null]
    );
    res.status(201).json({ idea: rows[0] });
  } catch (err) {
    console.error('IdeaVault create error:', err);
    res.status(500).json({ error: 'Failed to create idea' });
  }
});

router.put('/ideas/:id', requireAuth, requireSuperAdmin, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
  const { title, description, category, priority, status, tags, notes, target_release } = req.body;
  const validPriorities = ['low', 'medium', 'high', 'critical'];
  const validStatuses   = ['idea', 'planned', 'in_progress', 'shipped', 'archived', 'publish_requested'];

  try {
    const setParts = ['updated_at = NOW()'];
    const params   = [];
    let idx = 1;
    if (title        !== undefined) { setParts.push(`title = $${idx++}`);          params.push(title?.trim() || null); }
    if (description  !== undefined) { setParts.push(`description = $${idx++}`);    params.push(description || null); }
    if (category     !== undefined) { setParts.push(`category = $${idx++}`);       params.push(category || null); }
    if (priority     !== undefined && validPriorities.includes(priority)) {
      setParts.push(`priority = $${idx++}`); params.push(priority);
    }
    if (status !== undefined && validStatuses.includes(status)) {
      setParts.push(`status = $${idx++}`); params.push(status);
    }
    if (tags           !== undefined) { setParts.push(`tags = $${idx++}`);           params.push(tags || null); }
    if (notes          !== undefined) { setParts.push(`notes = $${idx++}`);          params.push(notes || null); }
    if (target_release !== undefined) { setParts.push(`target_release = $${idx++}`); params.push(target_release || null); }

    params.push(id);
    const { rowCount } = await db.query(
      `UPDATE idea_vault SET ${setParts.join(', ')} WHERE id = $${idx}`,
      params
    );
    if (rowCount === 0) return res.status(404).json({ error: 'Idea not found' });
    res.json({ message: 'Updated.' });
  } catch (err) {
    console.error('IdeaVault update error:', err);
    res.status(500).json({ error: 'Failed to update idea' });
  }
});

router.delete('/ideas/:id', requireAuth, requireSuperAdmin, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
  try {
    const { rowCount } = await db.query('DELETE FROM idea_vault WHERE id = $1', [id]);
    if (rowCount === 0) return res.status(404).json({ error: 'Idea not found' });
    res.json({ message: 'Deleted.' });
  } catch (err) {
    console.error('IdeaVault delete error:', err);
    res.status(500).json({ error: 'Failed to delete idea' });
  }
});

// Publish request — requires superadmin password re-confirmation on the frontend
// Backend simply sets status = 'publish_requested'; actual publish is a future manual action
router.put('/ideas/:id/publish-request', requireAuth, requireSuperAdmin, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
  try {
    const { rowCount } = await db.query(
      `UPDATE idea_vault SET status = 'publish_requested', updated_at = NOW() WHERE id = $1`,
      [id]
    );
    if (rowCount === 0) return res.status(404).json({ error: 'Idea not found' });
    res.json({ message: 'Marked as publish requested.' });
  } catch (err) {
    console.error('IdeaVault publish-request error:', err);
    res.status(500).json({ error: 'Failed to mark publish request' });
  }
});

// CSV-safe escape: wraps in quotes and escapes internal quotes
const esc = (val) => {
  const s = String(val == null ? '' : val).replace(/"/g, '""');
  return `"${s}"`;
};

module.exports = router;
