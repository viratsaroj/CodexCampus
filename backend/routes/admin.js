const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/authMiddleware');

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

    // Projects by status
    const { rows: byStatus } = await db.query(`
      SELECT status, COUNT(*) AS count FROM projects
      WHERE status IS NOT NULL GROUP BY status ORDER BY count DESC
    `);

    // Top colleges by project count
    const { rows: topColleges } = await db.query(`
      SELECT u.college_name, COUNT(p.id) AS project_count,
             COUNT(DISTINCT u.id) AS student_count
      FROM users u
      LEFT JOIN projects p ON p.lead_author_id = u.id
      WHERE u.role = 'student' AND u.college_name IS NOT NULL
      GROUP BY u.college_name ORDER BY project_count DESC LIMIT 10
    `);

    // Recent registrations (last 7 days)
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
// GET /api/admin/colleges — list all colleges with their stats
// ─────────────────────────────────────────────────────────────────────────────
router.get('/colleges', requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const { rows } = await db.query(`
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
    res.status(200).json({ colleges: rows });
  } catch (err) {
    console.error('Admin colleges error:', err);
    res.status(500).json({ error: 'Failed to fetch colleges' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/admin/users — all users with optional filters
// Query params: college, role, search, page (default 1), limit (default 40)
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
// GET /api/admin/projects — all projects with optional filters
// Query params: college, status, search, page, limit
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
             u.full_name AS author_name, u.email AS author_email,
             u.college_name, u.branch AS author_branch,
             array_agg(DISTINCT ts.name) AS tech_stacks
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

module.exports = router;
