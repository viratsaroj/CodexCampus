const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { requireAuth } = require('../middleware/authMiddleware');
const { classifyEmail } = require('../utils/emailValidator');
const { normalizeDept } = require('../utils/deptNormalizer');

const router = express.Router();

// Mobile validation (same rule as register)
const MOBILE_REGEX = /^(\+\d{1,3})?[6-9]\d{9}$/;

// GET /api/users/me — fresh profile data
router.get('/me', requireAuth, async (req, res) => {
  try {
    const { rows } = await db.query(
      'SELECT id, full_name, email, mobile, college_name, course, branch, grad_year, role, department_code, profile_photo FROM users WHERE id = $1',
      [req.user.userId]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'User not found' });

    const user = rows[0];

    // ── Self-healing backfill for faculty whose branch was never saved ────────
    // This covers faculty who registered before the bug was fixed.  If branch is
    // NULL but we have a department_code, look it up in faculty_requests and
    // persist it now so every subsequent call returns the correct value.
    if (user.role === 'faculty' && !user.branch && user.department_code) {
      try {
        let dept = null;

        // Attempt 1: faculty_requests row (most authoritative)
        const { rows: frRows } = await db.query(
          `SELECT department FROM faculty_requests WHERE generated_code = $1 LIMIT 1`,
          [user.department_code]
        );
        if (frRows.length > 0 && frRows[0].department) {
          dept = frRows[0].department;
        }

        // Attempt 2: parse directly from the unique_code format COLLEGE-DEPT-XXXX
        // e.g. "LPU-CSE-K4X9" → middle segment "CSE"
        if (!dept) {
          const parts = user.department_code.split('-');
          if (parts.length >= 3) {
            // The middle segment(s) between first and last token form the dept code
            const raw = parts.slice(1, -1).join('-');
            const normalized = normalizeDept(raw);
            if (normalized && normalized !== 'DEPT') dept = normalized;
          }
        }

        // Attempt 3: institutions table (code may have been seeded there directly)
        if (!dept) {
          const { rows: instRows } = await db.query(
            `SELECT name FROM institutions WHERE unique_code = $1 LIMIT 1`,
            [user.department_code]
          );
          if (instRows.length > 0) {
            // institution name won't give us the dept, but at least the code is valid
            // — leave dept null so we don't store junk; college_name may still help
            const instCollegeName = instRows[0].name;
            if (!user.college_name && instCollegeName) {
              await db.query('UPDATE users SET college_name = $1 WHERE id = $2', [instCollegeName, user.id]);
              user.college_name = instCollegeName;
            }
          }
        }

        if (dept) {
          await db.query('UPDATE users SET branch = $1 WHERE id = $2', [dept, user.id]);
          user.branch = dept;
        }
      } catch (backfillErr) {
        // Non-fatal — return the profile without branch rather than erroring
        console.warn('Branch backfill warning:', backfillErr.message);
      }
    }

    // Never expose department_code or password hash to the client
    delete user.department_code;
    res.status(200).json({ user });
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

// PUT /api/users/me — update mobile or email (OTP-verified before calling this)
// Body: { field: 'mobile'|'email', value, otp }
router.put('/me', requireAuth, async (req, res) => {
  const { field, value, otp } = req.body;

  if (!field || !value || !otp) {
    return res.status(400).json({ error: 'field, value and otp are required' });
  }
  if (!['mobile', 'email'].includes(field)) {
    return res.status(400).json({ error: 'Only mobile or email can be updated' });
  }

  // Validate mobile format
  if (field === 'mobile') {
    const normalised = value.replace(/[\s\-()]/g, '');
    if (!MOBILE_REGEX.test(normalised)) {
      return res.status(400).json({
        error: 'Invalid mobile number. Enter a 10-digit number (optionally with country code, e.g. +919876543210).',
      });
    }
  }

  try {
    // Verify OTP against the user's current email
    const { rows: userRows } = await db.query('SELECT email FROM users WHERE id = $1', [req.user.userId]);
    if (userRows.length === 0) return res.status(404).json({ error: 'User not found' });

    const currentEmail = userRows[0].email;
    const { rows: otpRows } = await db.query(
      'SELECT * FROM otps WHERE email = $1 AND otp = $2',
      [currentEmail, otp]
    );
    if (otpRows.length === 0) return res.status(400).json({ error: 'Invalid or expired OTP' });
    if (new Date() > new Date(otpRows[0].expires_at)) {
      return res.status(400).json({ error: 'OTP has expired' });
    }

    // If email change — validate domain then ensure no duplicate
    if (field === 'email') {
      const classification = classifyEmail(value);
      if (classification === 'personal') {
        return res.status(400).json({ error: 'Personal email addresses (Gmail, Yahoo, etc.) are not allowed. Please use your college email.' });
      }
      if (classification === 'disposable') {
        return res.status(400).json({ error: 'Temporary or disposable email addresses are not allowed. Please use your college email.' });
      }
      if (classification === 'unknown') {
        // Check if domain is registered in institutions table
        const domain = value.toLowerCase().split('@')[1];
        const { rows: instRows } = await db.query(
          `SELECT id FROM institutions WHERE domain_regex = $1 OR domain_regex ILIKE $2`,
          [domain, `%${domain}%`]
        );
        if (instRows.length === 0) {
          return res.status(400).json({ error: `Your college domain (@${domain}) is not registered on CodexCampus. Please use your registered college email.` });
        }
      }
      const { rows: dupRows } = await db.query('SELECT id FROM users WHERE email = $1', [value]);
      if (dupRows.length > 0) return res.status(400).json({ error: 'Email already in use by another account' });
    }

    const col = field === 'mobile' ? 'mobile' : 'email';
    await db.query(`UPDATE users SET ${col} = $1 WHERE id = $2`, [value, req.user.userId]);
    await db.query('DELETE FROM otps WHERE email = $1', [currentEmail]);

    res.status(200).json({ message: `${field === 'mobile' ? 'Mobile number' : 'Email'} updated successfully` });
  } catch (err) {
    console.error('Update profile error:', err);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

// GET /api/users/stats — project counts for dashboard metrics panel
router.get('/stats', requireAuth, async (req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT
        COUNT(DISTINCT pm.project_id) FILTER (WHERE pm.user_id = $1) AS handed_over,
        COUNT(DISTINCT sp.project_id) AS saved_count
       FROM project_members pm
       FULL OUTER JOIN saved_projects sp ON sp.user_id = $1
       WHERE pm.user_id = $1 OR sp.user_id = $1`,
      [req.user.userId]
    );
    res.status(200).json({
      handedOver: parseInt(rows[0].handed_over) || 0,
      savedCount: parseInt(rows[0].saved_count) || 0,
    });
  } catch (err) {
    console.error('Stats error:', err);
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

module.exports = router;
