const express = require('express');
const bcrypt = require('bcryptjs');
const { createClient } = require('@supabase/supabase-js');
const { randomUUID } = require('crypto');
const sharp = require('sharp');
const db = require('../db');
const { requireAuth } = require('../middleware/authMiddleware');
const upload = require('../middleware/upload');
const { compressFile } = require('../middleware/upload');
const { classifyEmail } = require('../utils/emailValidator');
const { normalizeDept } = require('../utils/deptNormalizer');

const router = express.Router();

// Supabase storage client (avatars bucket)
const _supabaseUrl = process.env.SUPABASE_URL;
const _supabaseKey = process.env.SUPABASE_SERVICE_KEY;
const supabase = (_supabaseUrl && _supabaseKey)
  ? createClient(_supabaseUrl, _supabaseKey)
  : null;

const AVATARS_BUCKET = 'avatars';

// Mobile validation (same rule as register)
const MOBILE_REGEX = /^(\+\d{1,3})?[6-9]\d{9}$/;

// GET /api/users/me — fresh profile data
router.get('/me', requireAuth, async (req, res) => {
  try {
    const { rows } = await db.query(
      'SELECT id, full_name, email, mobile, college_name, course, branch, grad_year, role, department_code, profile_photo, qualifications, specialisations, faculty_bio, office_hours, linkedin_url, is_verified, verification_type FROM users WHERE id = $1',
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

    // For faculty, attach departments array from faculty_departments table
    if (user.role === 'faculty') {
      try {
        const { rows: deptRows } = await db.query(
          'SELECT department, college_name FROM faculty_departments WHERE faculty_id = $1 ORDER BY id',
          [user.id]
        );
        user.departments = deptRows.map(r => r.department);
      } catch (deptErr) {
        // Non-fatal — if table doesn't exist yet, return empty array
        user.departments = [];
        console.warn('faculty_departments fetch warning:', deptErr.message);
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

// PUT /api/users/me — update mobile/email (OTP-verified) or faculty profile fields
// Body (OTP path):     { field: 'mobile'|'email', value, otp }
// Body (faculty path): { qualifications?, specialisations?, faculty_bio?, office_hours?, linkedin_url?, departments? }
router.put('/me', requireAuth, async (req, res) => {
  const { field, value, otp,
    qualifications, specialisations, faculty_bio, office_hours, linkedin_url, departments } = req.body;

  // ── Faculty profile-fields update (no OTP required) ─────────────────────
  if (!field && req.user.role === 'faculty') {
    const facultyFields = { qualifications, specialisations, faculty_bio, office_hours, linkedin_url };
    const setCols = [];
    const vals = [];

    for (const [col, val] of Object.entries(facultyFields)) {
      if (val !== undefined) {
        vals.push(val === '' ? null : val);
        setCols.push(`${col} = $${vals.length}`);
      }
    }

    try {
      if (setCols.length > 0) {
        vals.push(req.user.userId);
        await db.query(
          `UPDATE users SET ${setCols.join(', ')} WHERE id = $${vals.length}`,
          vals
        );
      }

      // Departments upsert: delete all then re-insert
      if (Array.isArray(departments)) {
        await db.query('DELETE FROM faculty_departments WHERE faculty_id = $1', [req.user.userId]);
        for (const dept of departments) {
          if (dept && dept.trim()) {
            // Fetch college_name from users for the new rows
            await db.query(
              `INSERT INTO faculty_departments (faculty_id, department, college_name)
               SELECT $1, $2, college_name FROM users WHERE id = $1
               ON CONFLICT DO NOTHING`,
              [req.user.userId, dept.trim()]
            );
          }
        }
      }

      return res.status(200).json({ message: 'Faculty profile updated successfully' });
    } catch (err) {
      console.error('Faculty profile update error:', err);
      return res.status(500).json({ error: 'Failed to update faculty profile' });
    }
  }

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
    // Fetch by email+expiry, then bcrypt-compare the hash
    const { rows: otpRows } = await db.query(
      'SELECT * FROM otps WHERE email = $1 AND expires_at > NOW()',
      [currentEmail]
    );
    if (otpRows.length === 0) return res.status(400).json({ error: 'Invalid or expired OTP' });
    const otpMatch = await bcrypt.compare(otp, otpRows[0].otp);
    if (!otpMatch) {
      return res.status(400).json({ error: 'Invalid or expired OTP' });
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

// GET /api/users/faculty/department — list faculty in the same department as the requesting user
// Accessible by both students and faculty (requires login).
// Uses JWT college_name + branch to scope results.
router.get('/faculty/department', requireAuth, async (req, res) => {
  const { college_name, branch } = req.user;

  if (!college_name || !branch) {
    // Fall back to DB lookup if JWT is missing these fields
    try {
      const { rows: meRows } = await db.query(
        'SELECT college_name, branch FROM users WHERE id = $1',
        [req.user.userId]
      );
      if (!meRows.length) return res.status(404).json({ error: 'User not found' });
      req.user.college_name = meRows[0].college_name;
      req.user.branch = meRows[0].branch;
    } catch (err) {
      console.error('Faculty dept lookup error:', err);
      return res.status(500).json({ error: 'Failed to fetch department faculty' });
    }
  }

  const collegeName = req.user.college_name;
  const deptBranch  = req.user.branch;

  if (!collegeName || !deptBranch) {
    return res.status(400).json({ error: 'Your profile is missing college or department information' });
  }

  try {
    // Find faculty whose college_name matches and whose department matches —
    // either via faculty_departments rows (new) or users.branch (backward compat)
    const { rows: facultyRows } = await db.query(
      `SELECT DISTINCT ON (u.id)
              u.id, u.full_name, u.email, u.branch,
              u.qualifications, u.specialisations, u.faculty_bio,
              u.office_hours, u.linkedin_url,
              u.is_verified, u.verification_type
         FROM users u
         LEFT JOIN faculty_departments fd ON fd.faculty_id = u.id
        WHERE u.role = 'faculty'
          AND (
                (fd.college_name = $1 AND fd.department ILIKE $2)
             OR (u.college_name  = $1 AND u.branch      ILIKE $2)
              )
        ORDER BY u.id`,
      [collegeName, deptBranch]
    );

    // For each faculty, also fetch their departments array
    const facultyWithDepts = await Promise.all(
      facultyRows.map(async (f) => {
        const { rows: deptRows } = await db.query(
          'SELECT department FROM faculty_departments WHERE faculty_id = $1 ORDER BY id',
          [f.id]
        );
        return {
          ...f,
          departments: deptRows.map(r => r.department),
        };
      })
    );

    res.status(200).json({ faculty: facultyWithDepts });
  } catch (err) {
    console.error('Faculty dept lookup error:', err);
    res.status(500).json({ error: 'Failed to fetch department faculty' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/users/faculty/department/stats
// Department-level project & student stats for the faculty dashboard.
// Scoped to the requesting user's college_name + branch.
// ─────────────────────────────────────────────────────────────────────────────
router.get('/faculty/department/stats', requireAuth, async (req, res) => {
  let { college_name, branch } = req.user;

  // If JWT is missing these fields, re-fetch from DB
  if (!college_name || !branch) {
    try {
      const { rows: meRows } = await db.query(
        'SELECT college_name, branch FROM users WHERE id = $1',
        [req.user.userId]
      );
      if (!meRows.length) return res.status(404).json({ error: 'User not found' });
      college_name = meRows[0].college_name;
      branch = meRows[0].branch;
    } catch (err) {
      console.error('Dept stats lookup error:', err);
      return res.status(500).json({ error: 'Failed to fetch department stats' });
    }
  }

  if (!college_name || !branch) {
    return res.status(400).json({ error: 'Your profile is missing college or department information' });
  }

  try {
    // Count students in this college+branch
    const { rows: studentRows } = await db.query(
      `SELECT COUNT(*) AS students_registered
       FROM users
       WHERE role = 'student' AND college_name = $1 AND branch ILIKE $2`,
      [college_name, branch]
    );

    // Count total projects from students in this college+branch
    const { rows: projectRows } = await db.query(
      `SELECT COUNT(*) AS total_projects
       FROM projects p
       JOIN users u ON u.id = p.lead_author_id
       WHERE u.college_name = $1 AND u.branch ILIKE $2`,
      [college_name, branch]
    );

    // Count projects by status
    const { rows: statusRows } = await db.query(
      `SELECT p.status, COUNT(*) AS count
       FROM projects p
       JOIN users u ON u.id = p.lead_author_id
       WHERE u.college_name = $1 AND u.branch ILIKE $2
         AND p.status IS NOT NULL
       GROUP BY p.status`,
      [college_name, branch]
    );

    const statusMap = Object.fromEntries(statusRows.map(r => [r.status, parseInt(r.count)]));

    // Top technologies used in this dept (from tech_stacks JSON column)
    const { rows: techRows } = await db.query(
      `SELECT tech, COUNT(*) AS count
       FROM projects p
       JOIN users u ON u.id = p.lead_author_id,
            jsonb_array_elements_text(
              CASE jsonb_typeof(p.tech_stacks::jsonb)
                WHEN 'array' THEN p.tech_stacks::jsonb
                ELSE '[]'::jsonb
              END
            ) AS tech
       WHERE u.college_name = $1 AND u.branch ILIKE $2
         AND p.tech_stacks IS NOT NULL AND p.tech_stacks != 'null'
       GROUP BY tech
       ORDER BY count DESC
       LIMIT 10`,
      [college_name, branch]
    );

    res.status(200).json({
      students_registered: parseInt(studentRows[0].students_registered) || 0,
      total_projects: parseInt(projectRows[0].total_projects) || 0,
      handover_ready: statusMap['Handover Ready'] || 0,
      need_improvement: statusMap['Need Maintainers'] || 0,
      active_fyps: statusMap['Active FYP'] || 0,
      top_technologies: techRows.map(r => ({ tech: r.tech, count: parseInt(r.count) })),
    });
  } catch (err) {
    console.error('Dept stats error:', err);
    res.status(500).json({ error: 'Failed to fetch department stats' });
  }
});

// PUT /api/users/me/photo — upload / replace profile photo
// Accepts multipart/form-data with field "photo" (image/*).
// compressFile converts to WebP 1200px; this route further resizes to 400px for the avatar.
router.put('/me/photo', requireAuth, upload.single('photo'), compressFile, async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No photo file provided' });

  try {
    // Further resize to max 400px for avatar use (compressFile already gave us WebP at 1200px)
    const avatarBuffer = await sharp(req.file.buffer)
      .resize({ width: 400, withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer();

    const userId = req.user.userId;
    const filename = `${userId}_avatar.webp`;

    if (!supabase) {
      console.warn('Supabase not configured — skipping avatar upload');
      return res.status(500).json({ error: 'Storage not configured' });
    }

    // Upsert to avatars bucket (overwrite existing avatar for same user)
    const { error: uploadError } = await supabase.storage
      .from(AVATARS_BUCKET)
      .upload(filename, avatarBuffer, {
        contentType: 'image/webp',
        upsert: true,
      });

    if (uploadError) {
      console.error('Avatar upload error:', uploadError);
      return res.status(500).json({ error: 'Failed to upload photo' });
    }

    // Build a public URL for the avatar
    const { data: urlData } = supabase.storage
      .from(AVATARS_BUCKET)
      .getPublicUrl(filename);

    const photoUrl = urlData?.publicUrl ?? null;

    // Persist the URL in users table
    await db.query('UPDATE users SET profile_photo = $1 WHERE id = $2', [photoUrl, userId]);

    res.status(200).json({ profile_photo: photoUrl });
  } catch (err) {
    console.error('Photo upload error:', err);
    res.status(500).json({ error: 'Failed to process photo' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/users/me — GDPR Article 17 "Right to Erasure"
// Permanently deletes the authenticated user's account and all their data.
// Requires the user to confirm with their current password.
// CASCADE deletes handle: project_members, saved_projects, tech_stacks (via
// projects), otps, group_project_emails — all defined with ON DELETE CASCADE.
// ─────────────────────────────────────────────────────────────────────────────
router.delete('/me', requireAuth, async (req, res) => {
  const { password } = req.body;
  if (!password) {
    return res.status(400).json({ error: 'Password is required to delete your account.' });
  }

  try {
    // Fetch password hash for verification
    const { rows } = await db.query(
      'SELECT id, password_hash FROM users WHERE id = $1',
      [req.user.userId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const isMatch = await bcrypt.compare(password, rows[0].password_hash);
    if (!isMatch) {
      return res.status(403).json({ error: 'Incorrect password. Account not deleted.' });
    }

    // Hard delete — cascades to project_members, saved_projects, otps, etc.
    await db.query('DELETE FROM users WHERE id = $1', [req.user.userId]);

    // Clear the session cookie
    res.clearCookie('cc_token', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    });

    res.status(200).json({ message: 'Your account has been permanently deleted.' });
  } catch (err) {
    console.error('Delete account error:', err.message);
    res.status(500).json({ error: 'Failed to delete account. Please try again.' });
  }
});

module.exports = router;
