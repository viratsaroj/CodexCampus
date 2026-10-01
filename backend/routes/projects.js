const express = require('express');
const { createClient } = require('@supabase/supabase-js');
const { fileTypeFromBuffer } = require('file-type');
const { randomUUID } = require('crypto');
const db = require('../db');
const { requireAuth } = require('../middleware/authMiddleware');
const upload = require('../middleware/upload');

const router = express.Router();

// Supabase storage client (service role — can read/write private bucket)
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

const BUCKET = 'project-docs';

// Allowed MIME types (second layer of validation — checks actual buffer, not just header)
const ALLOWED_MIME = new Set([
  'application/pdf',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/markdown',
  'text/plain',
]);

// Extension map for building the storage path
const MIME_TO_EXT = {
  'application/pdf': 'pdf',
  'application/vnd.ms-powerpoint': 'ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'text/markdown': 'md',
  'text/plain': 'md',
};

// ─────────────────────────────────────────────────────────────────────────────
// 1. Explore Vault
// ─────────────────────────────────────────────────────────────────────────────
router.get('/', requireAuth, async (req, res) => {
  const { search, tech, status, college, department, gradYear } = req.query;

  try {
    let queryText = `
      SELECT p.id, p.title, p.description, p.status, p.is_group_project,
             p.live_link, p.doc_url, p.created_at,
             u.full_name as author_name, u.college_name, u.branch as author_branch,
             u.grad_year as author_grad_year,
             array_agg(DISTINCT ts.name) as tech_stacks
      FROM projects p
      JOIN users u ON p.lead_author_id = u.id
      LEFT JOIN tech_stacks ts ON p.id = ts.project_id
      WHERE 1=1
    `;
    const queryParams = [];
    let paramIndex = 1;

    if (search) {
      queryText += ` AND (p.title ILIKE $${paramIndex} OR p.description ILIKE $${paramIndex})`;
      queryParams.push(`%${search}%`);
      paramIndex++;
    }
    if (status) {
      queryText += ` AND p.status = $${paramIndex}`;
      queryParams.push(status);
      paramIndex++;
    }
    if (college) {
      queryText += ` AND u.college_name ILIKE $${paramIndex}`;
      queryParams.push(`%${college}%`);
      paramIndex++;
    }
    if (department) {
      queryText += ` AND u.branch ILIKE $${paramIndex}`;
      queryParams.push(`%${department}%`);
      paramIndex++;
    }
    if (gradYear) {
      const yr = parseInt(gradYear, 10);
      if (!isNaN(yr)) {
        queryText += ` AND u.grad_year = $${paramIndex}`;
        queryParams.push(yr);
        paramIndex++;
      }
    }

    queryText += ` GROUP BY p.id, u.full_name, u.college_name, u.branch, u.grad_year ORDER BY p.created_at DESC`;

    const { rows } = await db.query(queryText, queryParams);

    // In-memory filter for tech stack (array_agg filtering in SQL requires complex HAVING)
    let filteredRows = rows;
    if (tech) {
      const targetTech = tech.toLowerCase();
      filteredRows = rows.filter(row =>
        row.tech_stacks && row.tech_stacks.some(t => t && t.toLowerCase() === targetTech)
      );
    }

    res.status(200).json({ projects: filteredRows });
  } catch (err) {
    console.error('Explore Vault Error:', err);
    res.status(500).json({ error: 'Failed to fetch projects' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. Faculty Department Projects  GET /api/projects/department
//    Returns all projects from the faculty's college + department.
//    Supports: search, status, tech, gradYear filters + stats summary.
// ─────────────────────────────────────────────────────────────────────────────
router.get('/department', requireAuth, async (req, res) => {
  if (req.user.role !== 'faculty') {
    return res.status(403).json({ error: 'Only faculty can access department projects' });
  }

  const { search, status, tech, gradYear } = req.query;

  try {
    // Get faculty profile to know their college + department
    const { rows: facultyRows } = await db.query(
      'SELECT college_name, branch, department_code FROM users WHERE id = $1',
      [req.user.userId]
    );
    if (!facultyRows.length) return res.status(404).json({ error: 'Faculty profile not found' });

    const { college_name, branch } = facultyRows[0];
    if (!college_name) return res.status(400).json({ error: 'No college associated with your account' });

    let queryText = `
      SELECT p.id, p.title, p.description, p.core_problem, p.what_works, p.known_bugs,
             p.status, p.is_group_project, p.live_link, p.doc_url, p.created_at,
             u.full_name as author_name, u.email as author_email,
             u.branch as author_branch, u.grad_year as author_grad_year,
             u.college_name,
             array_agg(DISTINCT ts.name) as tech_stacks
      FROM projects p
      JOIN users u ON p.lead_author_id = u.id
      LEFT JOIN tech_stacks ts ON p.id = ts.project_id
      WHERE u.college_name ILIKE $1
    `;
    const params = [`%${college_name}%`];
    let idx = 2;

    // Filter by branch only if faculty has one set
    if (branch) {
      queryText += ` AND u.branch ILIKE $${idx++}`;
      params.push(`%${branch}%`);
    }
    if (search) {
      queryText += ` AND (p.title ILIKE $${idx} OR p.description ILIKE $${idx})`;
      params.push(`%${search}%`);
      idx++;
    }
    if (status) {
      queryText += ` AND p.status = $${idx++}`;
      params.push(status);
    }
    if (gradYear) {
      const yr = parseInt(gradYear, 10);
      if (!isNaN(yr)) { queryText += ` AND u.grad_year = $${idx++}`; params.push(yr); }
    }

    queryText += ` GROUP BY p.id, u.full_name, u.email, u.branch, u.grad_year, u.college_name ORDER BY p.created_at DESC`;

    const { rows } = await db.query(queryText, params);

    // Client-side tech filter (same pattern as explore vault)
    let projects = rows;
    if (tech) {
      const t = tech.toLowerCase();
      projects = rows.filter(r => r.tech_stacks && r.tech_stacks.some(x => x && x.toLowerCase() === t));
    }

    // ── Stats summary ─────────────────────────────────────────────────────────
    const total = projects.length;
    const byStatus = projects.reduce((acc, p) => {
      const s = p.status || 'Unknown';
      acc[s] = (acc[s] || 0) + 1;
      return acc;
    }, {});
    const techCount = {};
    projects.forEach(p => (p.tech_stacks || []).filter(Boolean).forEach(t => {
      techCount[t] = (techCount[t] || 0) + 1;
    }));
    const topTechs = Object.entries(techCount).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, count]) => ({ name, count }));
    const byYear = projects.reduce((acc, p) => {
      const y = p.author_grad_year || 'Unknown';
      acc[y] = (acc[y] || 0) + 1;
      return acc;
    }, {});

    res.status(200).json({
      projects,
      stats: { total, byStatus, topTechs, byYear },
      department: branch || 'All Departments',
      college: college_name,
    });
  } catch (err) {
    console.error('Department projects error:', err);
    res.status(500).json({ error: 'Failed to fetch department projects' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. Get Single Project by ID
//    author_email included only when requester is faculty from same college.
// ─────────────────────────────────────────────────────────────────────────────
router.get('/:id', requireAuth, async (req, res) => {
  const projectId = parseInt(req.params.id, 10);
  if (isNaN(projectId)) return res.status(400).json({ error: 'Invalid project id' });

  try {
    const { rows } = await db.query(
      `SELECT p.id, p.title, p.description, p.core_problem, p.what_works, p.known_bugs,
              p.status, p.is_group_project, p.live_link, p.doc_url, p.created_at,
              u.full_name as author_name, u.email as author_email,
              u.college_name, u.branch as author_branch,
              u.grad_year as author_grad_year,
              array_agg(DISTINCT ts.name) as tech_stacks
       FROM projects p
       JOIN users u ON p.lead_author_id = u.id
       LEFT JOIN tech_stacks ts ON p.id = ts.project_id
       WHERE p.id = $1
       GROUP BY p.id, u.full_name, u.email, u.college_name, u.branch, u.grad_year`,
      [projectId]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Project not found' });

    const project = { ...rows[0] };

    // Expose author_email only to faculty from the same college
    if (req.user.role === 'faculty') {
      const { rows: facRows } = await db.query(
        'SELECT college_name FROM users WHERE id = $1', [req.user.userId]
      );
      const facCollege = (facRows[0]?.college_name || '').toLowerCase().trim();
      const projCollege = (project.college_name || '').toLowerCase().trim();
      if (!facCollege || facCollege !== projCollege) {
        delete project.author_email;
      }
    } else {
      delete project.author_email; // never expose to students
    }

    res.status(200).json({ project });
  } catch (err) {
    console.error('Get project error:', err);
    res.status(500).json({ error: 'Failed to fetch project' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 4. Similar Projects  GET /api/projects/similar?title=...&college=...
//    Used by AddToVault for proactive duplicate detection.
//    Returns up to 5 projects from the same college with similar titles.
// ─────────────────────────────────────────────────────────────────────────────
router.get('/similar', requireAuth, async (req, res) => {
  const { title, college } = req.query;
  if (!title || title.trim().length < 4) return res.status(200).json({ projects: [] });

  // Strip common stop-words and split into meaningful keywords
  const STOP = new Set(['the','a','an','of','in','on','for','using','with','based','system',
    'management','application','app','project','platform','portal','tool','web','online']);
  const keywords = title.trim().toLowerCase()
    .split(/\s+/)
    .map(w => w.replace(/[^a-z0-9]/g, ''))
    .filter(w => w.length > 2 && !STOP.has(w));

  if (keywords.length === 0) return res.status(200).json({ projects: [] });

  // Build OR conditions — any keyword match is enough to surface a candidate
  const conditions = keywords.map((_, i) => `p.title ILIKE $${i + 2}`).join(' OR ');
  const params = [`%${college || ''}%`, ...keywords.map(k => `%${k}%`)];

  try {
    const { rows } = await db.query(
      `SELECT p.id, p.title, p.status, p.created_at,
              u.full_name as author_name, u.branch as author_branch, u.grad_year as author_grad_year
       FROM projects p
       JOIN users u ON p.lead_author_id = u.id
       WHERE u.college_name ILIKE $1 AND (${conditions})
         AND p.lead_author_id != $${params.length + 1}
       ORDER BY p.created_at DESC
       LIMIT 5`,
      [...params, req.user.userId]
    );
    res.status(200).json({ projects: rows });
  } catch (err) {
    console.error('Similar projects error:', err);
    res.status(200).json({ projects: [] }); // fail silently — never block submission
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. My Handovers (Dashboard)
// ─────────────────────────────────────────────────────────────────────────────
router.get('/me', requireAuth, async (req, res) => {
  try {
    const queryText = `
      SELECT p.*, array_agg(DISTINCT ts.name) as tech_stacks
      FROM projects p
      JOIN project_members pm ON p.id = pm.project_id
      LEFT JOIN tech_stacks ts ON p.id = ts.project_id
      WHERE pm.user_id = $1
      GROUP BY p.id
      ORDER BY p.created_at DESC
    `;
    const { rows } = await db.query(queryText, [req.user.userId]);
    res.status(200).json({ projects: rows });
  } catch (err) {
    console.error('My Handovers Error:', err);
    res.status(500).json({ error: 'Failed to fetch your projects' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. Signed URL for a project document
//    GET /api/projects/:id/doc
//    Generates a fresh 60-minute signed URL so the raw storage path is never exposed.
// ─────────────────────────────────────────────────────────────────────────────
router.get('/:id/doc', requireAuth, async (req, res) => {
  const projectId = parseInt(req.params.id, 10);
  if (isNaN(projectId)) return res.status(400).json({ error: 'Invalid project id' });

  try {
    const { rows } = await db.query('SELECT doc_url FROM projects WHERE id = $1', [projectId]);
    if (!rows.length || !rows[0].doc_url) {
      return res.status(404).json({ error: 'No document attached to this project' });
    }

    const storagePath = rows[0].doc_url; // e.g. "project-docs/42/uuid.pdf"

    const { data, error } = await supabase.storage
      .from(BUCKET)
      .createSignedUrl(storagePath, 60 * 60); // 60 minutes

    if (error) {
      console.error('Signed URL error:', error);
      return res.status(500).json({ error: 'Could not generate document link' });
    }

    res.json({ url: data.signedUrl });
  } catch (err) {
    console.error('Doc URL Error:', err);
    res.status(500).json({ error: 'Failed to retrieve document' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 4. Add to Vault  (multipart/form-data — multer parses file + text fields)
// ─────────────────────────────────────────────────────────────────────────────
router.post('/', requireAuth, upload.single('docFile'), async (req, res) => {
  const {
    title, description, coreProblem, whatWorks, knownBugs,
    status, liveLink, isGroupProject, teamEmails, techStacks,
  } = req.body;

  // Arrays arrive as JSON strings from FormData
  let techStacksArr = [];
  let teamEmailsArr = [];
  try {
    techStacksArr = techStacks ? JSON.parse(techStacks) : [];
    teamEmailsArr = teamEmails ? JSON.parse(teamEmails) : [];
  } catch {
    // fallback: comma-separated plain strings (shouldn't happen with new frontend)
    techStacksArr = techStacks ? String(techStacks).split(',').map(t => t.trim()).filter(Boolean) : [];
    teamEmailsArr = teamEmails ? String(teamEmails).split(',').map(e => e.trim()).filter(Boolean) : [];
  }

  const isGroup = isGroupProject === 'true' || isGroupProject === true;
  const leadAuthorId = req.user.userId;
  const client = await db.pool.connect();

  try {
    await client.query('BEGIN');

    // 1. Insert project row (doc_url populated after upload if file present)
    const insertProjectQuery = `
      INSERT INTO projects
      (title, description, core_problem, what_works, known_bugs, status, live_link, is_group_project, lead_author_id)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id
    `;
    const projectValues = [
      title, description, coreProblem, whatWorks, knownBugs,
      status, liveLink || null, isGroup, leadAuthorId,
    ];
    const { rows: projectRows } = await client.query(insertProjectQuery, projectValues);
    const projectId = projectRows[0].id;

    // 2. Lead author → project_members
    await client.query(
      'INSERT INTO project_members (project_id, user_id) VALUES ($1, $2)',
      [projectId, leadAuthorId]
    );

    // 3. Group members
    if (isGroup && Array.isArray(teamEmailsArr) && teamEmailsArr.length > 0) {
      for (const email of teamEmailsArr) {
        const { rows: userRows } = await client.query('SELECT id FROM users WHERE email = $1', [email]);
        if (userRows.length > 0) {
          const memberId = userRows[0].id;
          if (memberId !== leadAuthorId) {
            await client.query(
              'INSERT INTO project_members (project_id, user_id) VALUES ($1, $2)',
              [projectId, memberId]
            );
          }
        }
      }
    }

    // 4. Tech stacks
    if (Array.isArray(techStacksArr) && techStacksArr.length > 0) {
      for (const tech of techStacksArr) {
        if (tech.trim()) {
          await client.query(
            'INSERT INTO tech_stacks (name, project_id) VALUES ($1, $2)',
            [tech.trim(), projectId]
          );
        }
      }
    }

    await client.query('COMMIT');

    // 5. Upload document to Supabase Storage (outside transaction — storage is not transactional)
    let docUrl = null;
    if (req.file) {
      // Validate actual buffer MIME (prevents extension spoofing)
      const detected = await fileTypeFromBuffer(req.file.buffer);
      const mimeToCheck = detected ? detected.mime : req.file.mimetype;

      if (!ALLOWED_MIME.has(mimeToCheck)) {
        // Project already committed — clean it up then reject
        await db.query('DELETE FROM projects WHERE id = $1', [projectId]);
        return res.status(400).json({ error: 'File type not allowed. Only PDF, PPT, PPTX, or Markdown.' });
      }

      const ext = MIME_TO_EXT[mimeToCheck] || 'bin';
      const storagePath = `${projectId}/${randomUUID()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from(BUCKET)
        .upload(storagePath, req.file.buffer, {
          contentType: mimeToCheck,
          upsert: false,
        });

      if (uploadError) {
        console.error('Supabase upload error:', uploadError);
        // Project created but doc failed — still succeed, just without doc_url
      } else {
        docUrl = storagePath;
        await db.query('UPDATE projects SET doc_url = $1 WHERE id = $2', [docUrl, projectId]);
      }
    }

    res.status(201).json({ message: 'Project added to vault successfully', projectId, docUrl });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Add Project Error:', err);
    res.status(500).json({ error: 'Failed to add project' });
  } finally {
    client.release();
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 5. Edit Project  PUT /api/projects/:id
//    Only the lead author can edit. Updates title, description, status,
//    liveLink, and tech stacks.
// ─────────────────────────────────────────────────────────────────────────────
router.put('/:id', requireAuth, async (req, res) => {
  const projectId = parseInt(req.params.id, 10);
  if (isNaN(projectId)) return res.status(400).json({ error: 'Invalid project id' });

  const { title, description, status, liveLink, techStacks } = req.body;

  // Resolve tech stacks — may arrive as JSON string or plain array
  let techStacksArr = [];
  if (techStacks) {
    try {
      techStacksArr = typeof techStacks === 'string' ? JSON.parse(techStacks) : techStacks;
    } catch {
      techStacksArr = String(techStacks).split(',').map(t => t.trim()).filter(Boolean);
    }
  }

  const client = await db.pool.connect();
  try {
    // Verify ownership — only lead author may edit
    const { rows: ownerRows } = await client.query(
      'SELECT lead_author_id FROM projects WHERE id = $1',
      [projectId]
    );
    if (ownerRows.length === 0) return res.status(404).json({ error: 'Project not found' });
    if (ownerRows[0].lead_author_id !== req.user.userId) {
      return res.status(403).json({ error: 'Only the lead author can edit this project' });
    }

    await client.query('BEGIN');

    // Build dynamic SET clause for only provided fields
    const updates = [];
    const values = [];
    let idx = 1;
    if (title !== undefined)       { updates.push(`title = $${idx++}`);       values.push(title); }
    if (description !== undefined) { updates.push(`description = $${idx++}`); values.push(description); }
    if (status !== undefined)      { updates.push(`status = $${idx++}`);      values.push(status); }
    if (liveLink !== undefined)    { updates.push(`live_link = $${idx++}`);   values.push(liveLink || null); }

    if (updates.length > 0) {
      values.push(projectId);
      await client.query(
        `UPDATE projects SET ${updates.join(', ')} WHERE id = $${idx}`,
        values
      );
    }

    // Replace tech stacks if provided
    if (techStacks !== undefined) {
      await client.query('DELETE FROM tech_stacks WHERE project_id = $1', [projectId]);
      for (const tech of techStacksArr) {
        if (tech.trim()) {
          await client.query(
            'INSERT INTO tech_stacks (name, project_id) VALUES ($1, $2)',
            [tech.trim(), projectId]
          );
        }
      }
    }

    await client.query('COMMIT');
    res.status(200).json({ message: 'Project updated successfully' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Edit Project Error:', err);
    res.status(500).json({ error: 'Failed to update project' });
  } finally {
    client.release();
  }
});

module.exports = router;
