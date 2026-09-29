const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/authMiddleware');

const router = express.Router();

// GET /api/users/me — fresh profile data
router.get('/me', requireAuth, async (req, res) => {
  try {
    const { rows } = await db.query(
      'SELECT id, full_name, email, mobile, college_name, course, branch, grad_year, role, profile_photo FROM users WHERE id = $1',
      [req.user.userId]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'User not found' });
    res.status(200).json({ user: rows[0] });
  } catch (err) {
    console.error('Get profile error:', err);
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

// GET /api/users/saved — get saved projects for logged-in user
router.get('/saved', requireAuth, async (req, res) => {
  try {
    const { rows } = await db.query(`
      SELECT p.id, p.title, p.description, p.status, p.is_group_project, p.created_at,
             u.full_name as author_name, u.college_name,
             array_agg(DISTINCT ts.name) as tech_stacks,
             sp.saved_at
      FROM saved_projects sp
      JOIN projects p ON sp.project_id = p.id
      JOIN users u ON p.lead_author_id = u.id
      LEFT JOIN tech_stacks ts ON p.id = ts.project_id
      WHERE sp.user_id = $1
      GROUP BY p.id, u.full_name, u.college_name, sp.saved_at
      ORDER BY sp.saved_at DESC
    `, [req.user.userId]);
    res.status(200).json({ projects: rows });
  } catch (err) {
    console.error('Get saved error:', err);
    res.status(500).json({ error: 'Failed to fetch saved projects' });
  }
});

// POST /api/users/saved/:projectId — bookmark a project
router.post('/saved/:projectId', requireAuth, async (req, res) => {
  const { projectId } = req.params;
  try {
    await db.query(
      'INSERT INTO saved_projects (user_id, project_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [req.user.userId, projectId]
    );
    res.status(200).json({ message: 'Project saved' });
  } catch (err) {
    console.error('Save project error:', err);
    res.status(500).json({ error: 'Failed to save project' });
  }
});

// DELETE /api/users/saved/:projectId — unbookmark a project
router.delete('/saved/:projectId', requireAuth, async (req, res) => {
  const { projectId } = req.params;
  try {
    await db.query(
      'DELETE FROM saved_projects WHERE user_id = $1 AND project_id = $2',
      [req.user.userId, projectId]
    );
    res.status(200).json({ message: 'Project unsaved' });
  } catch (err) {
    console.error('Unsave project error:', err);
    res.status(500).json({ error: 'Failed to unsave project' });
  }
});

module.exports = router;
