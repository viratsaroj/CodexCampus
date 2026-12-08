const express = require('express');
const { createClient } = require('@supabase/supabase-js');
const { fileTypeFromBuffer } = require('file-type');
const { randomUUID } = require('crypto');
const db = require('../db');
const { requireAuth } = require('../middleware/authMiddleware');
const upload = require('../middleware/upload');
const { compressFile } = require('../middleware/upload');
const { normalizeTech } = require('../utils/techNormalizer');
const { normalizeDept } = require('../utils/deptNormalizer');
const { sendContributionRequestEmail, sendMaintainRequestEmail } = require('../utils/email');

const router = express.Router();

// Supabase storage client (service role — can read/write private bucket)
// Lazily validated: if the env vars are missing the module still loads and
// all non-storage routes (GET /, GET /me, etc.) work normally.  Only file
// upload/download endpoints fail with a clear 503 instead of crashing the
// entire module at startup and returning 500 for every route.
const _supabaseUrl = process.env.SUPABASE_URL;
const _supabaseKey = process.env.SUPABASE_SERVICE_KEY;
const supabase = (_supabaseUrl && _supabaseKey)
  ? createClient(_supabaseUrl, _supabaseKey)
  : null;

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
// 1. Explore Vault  GET /api/projects/
// ─────────────────────────────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────────────
// Tech-list  GET /api/projects/tech-list  (public — no auth required)
// Returns distinct tech stack names for filter UI.
// ─────────────────────────────────────────────────────────────────────────────
router.get('/tech-list', async (req, res) => {
  try {
    const { rows } = await db.query(
      'SELECT DISTINCT name FROM tech_stacks WHERE name IS NOT NULL AND name != \'\' ORDER BY name ASC'
    );
    res.status(200).json({ techs: rows.map((r) => r.name) });
  } catch (err) {
    console.error('Tech-list error:', err);
    res.status(500).json({ error: 'Failed to fetch tech list' });
  }
});

router.get('/', requireAuth, async (req, res) => {
  const { search, tech, status, college, department, gradYear } = req.query;

  try {
    // college_name is embedded in the JWT — no extra DB round-trip needed.
    const userCollege = req.user.college_name || null;

    const userRole = req.user.role; // from JWT — 'student' | 'faculty' | 'superadmin'

    let queryText = `
      SELECT p.id, p.title, p.description, p.status, p.is_group_project,
             p.live_link, p.doc_url, p.created_at,
             p.is_hq_post, p.hq_visibility, p.is_problem_stmt,
             p.skills_required, p.roles_needed, p.stipend_amount, p.duration,
             p.hq_audience, p.post_type, p.expires_at,
             u.full_name as author_name, u.college_name, u.branch as author_branch,
             u.grad_year as author_grad_year,
             array_agg(DISTINCT ts.name) as tech_stacks
      FROM projects p
      JOIN users u ON p.lead_author_id = u.id
      LEFT JOIN tech_stacks ts ON p.id = ts.project_id
      WHERE (
        -- Regular student projects: scoped to the viewer's own college.
        -- Superadmin sees all colleges.
        (
          p.post_type = 'project'
          AND ($3::text = 'superadmin' OR ($1::text IS NOT NULL AND u.college_name = $1::text))
        )
        OR (
          -- Superadmin-authored posts: apply visibility + audience rules.
          p.post_type != 'project'
          AND (p.expires_at IS NULL OR p.expires_at > NOW())
          AND (
            -- Visibility check: public OR selected-college match OR owner viewing
            p.hq_visibility = 'public'
            OR (p.hq_visibility = 'private' AND p.lead_author_id = $2::integer)
            OR (p.hq_visibility = 'selected' AND EXISTS (
              SELECT 1 FROM hq_post_colleges hc
              WHERE hc.project_id = p.id AND hc.college_name = $1::text
            ))
          )
          AND (
            -- Audience check: superadmin sees everything
            $3::text = 'superadmin'
            OR p.hq_audience = 'both'
            OR (p.hq_audience = 'students' AND $3::text = 'student')
            OR (p.hq_audience = 'faculty'  AND $3::text IN ('faculty', 'superadmin'))
          )
          -- IdeaVault posts are never returned in the explore feed
          AND p.post_type != 'idea_vault'
        )
      )
    `;
    const queryParams = [userCollege, req.user.userId, userRole];
    let paramIndex = 4;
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
      queryText += ` AND u.branch = $${paramIndex}`;
      queryParams.push(normalizeDept(department));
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

    if (tech) {
      queryText += ` AND EXISTS (
        SELECT 1 FROM tech_stacks ts2
        WHERE ts2.project_id = p.id
          AND LOWER(ts2.name) = LOWER($${paramIndex})
      )`;
      queryParams.push(normalizeTech(tech));
      paramIndex++;
    }

    // Filter by post_type if provided
    if (req.query.postType) {
      queryText += ` AND p.post_type = $${paramIndex}`;
      queryParams.push(req.query.postType);
      paramIndex++;
    }

    // Superadmin posts pinned first, then by date
    queryText += ` GROUP BY p.id, u.full_name, u.college_name, u.branch, u.grad_year ORDER BY (p.post_type != 'project') DESC, p.is_hq_post DESC, p.created_at DESC`;

    const { rows } = await db.query(queryText, queryParams);

    // Cache for 30 s in the browser — avoids duplicate fetches within a session.
    // 'private' so CDNs don't cache per-user college-scoped data.
    res.set('Cache-Control', 'private, max-age=30');
    res.status(200).json({ projects: rows });
  } catch (err) {
    console.error('Explore Vault Error:', err);
    res.status(500).json({ error: 'Failed to fetch projects' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. Faculty Department Projects  GET /api/projects/department
//    Matches students by email domain (from institutions table) — immune to
//    college_name spelling differences between faculty and student accounts.
// ─────────────────────────────────────────────────────────────────────────────
router.get('/department', requireAuth, async (req, res) => {
  if (req.user.role !== 'faculty' && req.user.role !== 'superadmin') {
    return res.status(403).json({ error: 'Only faculty can access department projects' });
  }

  const { search, status, tech, gradYear } = req.query;

  try {
    const isSuperAdmin = req.user.role === 'superadmin';

    // Get the caller's profile (faculty needs college/branch; superadmin uses query params)
    const { rows: facultyRows } = await db.query(
      'SELECT college_name, branch, department_code FROM users WHERE id = $1',
      [req.user.userId]
    );
    if (!facultyRows.length) return res.status(404).json({ error: 'Profile not found' });

    const { college_name, branch: facultyBranch, department_code } = facultyRows[0];

    // Faculty must have at least a college_name so we can scope the query.
    // If the profile is incomplete return a helpful error instead of silently
    // returning all projects from every college.
    if (!isSuperAdmin && !college_name && !department_code) {
      return res.status(400).json({
        error: 'Your faculty profile is missing college information. Please contact your administrator.',
      });
    }

    // Superadmin can pass ?college=X&branch=Y to filter; without them sees everything
    const filterCollege = isSuperAdmin ? (search ? null : req.query.college || null) : null;
    const filterBranch  = isSuperAdmin ? (req.query.branch || null) : facultyBranch;

    // Look up domain from institutions table (faculty only)
    let domainFilter = null;
    if (!isSuperAdmin && department_code) {
      const { rows: instRows } = await db.query(
        'SELECT domain_regex FROM institutions WHERE unique_code = $1',
        [department_code]
      );
      if (instRows.length > 0) domainFilter = instRows[0].domain_regex;
    }

    // Build WHERE clause
    // Join evaluation_groups to find the faculty who owns each project's group.
    // project_marks are looked up for that group-owner faculty first; if the project
    // has no group (unassigned) we fall back to the current faculty's own marks.
    let queryText = `
      SELECT p.id, p.title, p.description, p.core_problem, p.what_works, p.known_bugs,
             p.status, p.is_group_project, p.live_link, p.doc_url, p.created_at,
             p.evaluation_group_id,
             u.full_name as author_name, u.email as author_email,
             u.branch as author_branch, u.grad_year as author_grad_year,
             u.college_name,
             array_agg(DISTINCT ts.name) as tech_stacks,
             pm.marks        as faculty_marks,
             pm.max_marks    as faculty_max_marks,
             pm.remarks      as faculty_remarks
      FROM projects p
      JOIN users u ON p.lead_author_id = u.id
      LEFT JOIN tech_stacks ts ON p.id = ts.project_id
      LEFT JOIN evaluation_groups eg ON eg.id = p.evaluation_group_id
      LEFT JOIN project_marks pm
             ON pm.project_id = p.id
            AND pm.faculty_id = COALESCE(eg.faculty_id, ${req.user.userId})
      WHERE 1=1
    `;
    const params = [];
    let idx = 1;

    if (!isSuperAdmin) {
      // Faculty: scope to own college via domain or college_name
      if (domainFilter) {
        queryText += ` AND u.email ILIKE $${idx++}`;
        params.push(`%@${domainFilter}`);
      } else {
        queryText += ` AND u.college_name ILIKE $${idx++}`;
        params.push(`%${college_name || ''}%`);
      }
    } else if (filterCollege) {
      queryText += ` AND u.college_name ILIKE $${idx++}`;
      params.push(`%${filterCollege}%`);
    }

    // Branch filter — normalise both sides
    const branch = isSuperAdmin ? filterBranch : facultyBranch;
    if (branch) {
      queryText += ` AND u.branch = $${idx++}`;
      params.push(normalizeDept(branch));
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
    if (tech) {
      queryText += ` AND EXISTS (
        SELECT 1 FROM tech_stacks ts2
        WHERE ts2.project_id = p.id
          AND LOWER(ts2.name) = LOWER($${idx++})
      )`;
      params.push(normalizeTech(tech));
    }

    queryText += ` GROUP BY p.id, u.full_name, u.email, u.branch, u.grad_year, u.college_name, pm.marks, pm.max_marks, pm.remarks, eg.faculty_id ORDER BY p.created_at DESC`;

    // ── Build student-count query (uses same scope variables — fully independent) ─
    let studentCountQuery = `SELECT COUNT(*) AS count FROM users WHERE role = 'student'`;
    const scParams = [];
    let scIdx = 1;
    if (!isSuperAdmin) {
      if (domainFilter) {
        studentCountQuery += ` AND email ILIKE $${scIdx++}`;
        scParams.push(`%@${domainFilter}`);
      } else if (college_name) {
        studentCountQuery += ` AND college_name ILIKE $${scIdx++}`;
        scParams.push(`%${college_name}%`);
      }
      if (facultyBranch) {
        studentCountQuery += ` AND branch = $${scIdx++}`;
        scParams.push(normalizeDept(facultyBranch));
      }
    } else {
      if (filterCollege) {
        studentCountQuery += ` AND college_name ILIKE $${scIdx++}`;
        scParams.push(`%${filterCollege}%`);
      }
      if (filterBranch) {
        studentCountQuery += ` AND branch = $${scIdx++}`;
        scParams.push(normalizeDept(filterBranch));
      }
    }

    // ── Fire both queries in parallel — they are fully independent ────────────
    const [{ rows }, { rows: scRows }] = await Promise.all([
      db.query(queryText, params),
      db.query(studentCountQuery, scParams),
    ]);
    const studentCount = parseInt(scRows[0]?.count ?? '0', 10);

    // Enrich group projects with member list.
    // Prefer group_project_emails (stores ALL declared emails including unregistered).
    // Fall back to project_members for projects submitted before migrate_v5.
    const groupProjectIds = rows.filter(p => p.is_group_project).map(p => p.id);
    if (groupProjectIds.length > 0) {
      let emailRows = [];
      let fallbackRows = [];

      // 1. Declared emails (registered → full_name; unregistered → null)
      // Guard: group_project_emails table may not exist yet (migration pending)
      try {
        const { rows: gpeRows } = await db.query(
          `SELECT gpe.project_id,
                  gpe.email,
                  gpe.user_id,
                  u.full_name,
                  p.lead_author_id
           FROM group_project_emails gpe
           JOIN projects p ON p.id = gpe.project_id
           LEFT JOIN users u ON u.id = gpe.user_id
           WHERE gpe.project_id = ANY($1::int[])`,
          [groupProjectIds]
        );
        emailRows = gpeRows;
      } catch (tableErr) {
        // Table doesn't exist yet — fall through to project_members fallback
        console.warn('group_project_emails table not found, using project_members fallback:', tableErr.message);
      }

      // 2. Registered-member fallback for older projects (no row in group_project_emails)
      const coveredIds = new Set(emailRows.map(r => r.project_id));
      const uncoveredIds = groupProjectIds.filter(id => !coveredIds.has(id));
      if (uncoveredIds.length > 0) {
        try {
          const { rows: fbRows } = await db.query(
            `SELECT pm.project_id,
                    u.full_name, u.email,
                    p.lead_author_id,
                    pm.user_id
             FROM project_members pm
             JOIN projects p ON p.id = pm.project_id
             JOIN users u ON u.id = pm.user_id
             WHERE pm.project_id = ANY($1::int[])`,
            [uncoveredIds]
          );
          fallbackRows = fbRows;
        } catch (fbErr) {
          console.warn('project_members fallback query failed:', fbErr.message);
        }
      }

      // Build map: project_id → member list
      const membersByProject = {};
      const allRows = [...emailRows, ...fallbackRows];
      for (const r of allRows) {
        if (!membersByProject[r.project_id]) membersByProject[r.project_id] = [];
        const displayName = r.full_name || null; // null → frontend shows pre-@ of email
        membersByProject[r.project_id].push({
          user_id: r.user_id || null,
          full_name: displayName,
          email: r.email,
          is_lead: r.user_id != null && r.user_id === r.lead_author_id,
        });
      }
      rows.forEach(p => {
        p.group_members = p.is_group_project ? (membersByProject[p.id] || []) : [];
      });
    }

    // ── Stats summary ─────────────────────────────────────────────────────────
    const total = rows.length;
    const byStatus = rows.reduce((acc, p) => {
      const s = p.status || 'Unknown';
      acc[s] = (acc[s] || 0) + 1;
      return acc;
    }, {});
    const techCount = {};
    rows.forEach(p => (p.tech_stacks || []).filter(Boolean).forEach(t => {
      const canonical = normalizeTech(t);
      techCount[canonical] = (techCount[canonical] || 0) + 1;
    }));
    const topTechs = Object.entries(techCount).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, count]) => ({ name, count }));
    const byYear = rows.reduce((acc, p) => {
      const y = p.author_grad_year || 'Unknown';
      acc[y] = (acc[y] || 0) + 1;
      return acc;
    }, {});

    // Cache for 15 s — faculty view refreshes quickly after marking/claiming.
    res.set('Cache-Control', 'private, max-age=15');
    res.status(200).json({
      projects: rows,
      stats: { total, byStatus, topTechs, byYear, studentCount },
      department: branch || 'All Departments',
      college: isSuperAdmin ? (filterCollege || 'All Colleges') : college_name,
    });
  } catch (err) {
    console.error('Department projects error:', err);
    res.status(500).json({ error: 'Failed to fetch department projects' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. My Handed Over Projects  GET /api/projects/me
//    ⚠️  MUST be declared BEFORE /:id — Express matches top-to-bottom.
//    If /:id comes first, Express treats "me" as an id, parseInt('me') = NaN → 400.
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
// 4. Similar Projects  GET /api/projects/similar
//    ⚠️  MUST be declared BEFORE /:id — same reason as /me above.
//    Used by AddToVault for proactive duplicate detection.
// ─────────────────────────────────────────────────────────────────────────────
router.get('/similar', requireAuth, async (req, res) => {
  const { title, college } = req.query;
  if (!title || title.trim().length < 4) return res.status(200).json({ projects: [] });

  const STOP = new Set(['the','a','an','of','in','on','for','using','with','based','system',
    'management','application','app','project','platform','portal','tool','web','online']);
  const keywords = title.trim().toLowerCase()
    .split(/\s+/)
    .map(w => w.replace(/[^a-z0-9]/g, ''))
    .filter(w => w.length > 2 && !STOP.has(w));

  if (keywords.length === 0) return res.status(200).json({ projects: [] });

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
// 5. Get Single Project by ID  GET /api/projects/:id
//    author_email included only when requester is faculty from the same college.
//    lead_author_id is included so frontend can show edit/delete only to owner.
// ─────────────────────────────────────────────────────────────────────────────
router.get('/:id', requireAuth, async (req, res) => {
  const projectId = parseInt(req.params.id, 10);
  if (isNaN(projectId)) return res.status(400).json({ error: 'Invalid project id' });

  try {
    const { rows } = await db.query(
      `SELECT p.id, p.title, p.description, p.core_problem, p.what_works, p.known_bugs,
              p.status, p.is_group_project, p.live_link, p.doc_url, p.created_at,
              p.lead_author_id, p.evaluation_group_id, p.is_hq_post,
              p.post_type, p.expires_at, p.hq_audience, p.hq_visibility,
              p.skills_required, p.roles_needed, p.stipend_amount, p.duration,
              p.is_problem_stmt,
              u.full_name as author_name, u.email as author_email,
              u.college_name, u.branch as author_branch,
              u.grad_year as author_grad_year,
              array_agg(DISTINCT ts.name) as tech_stacks,
              eg.faculty_id AS group_faculty_id
       FROM projects p
       JOIN users u ON p.lead_author_id = u.id
       LEFT JOIN tech_stacks ts ON p.id = ts.project_id
       LEFT JOIN evaluation_groups eg ON eg.id = p.evaluation_group_id
       WHERE p.id = $1
       GROUP BY p.id, u.full_name, u.email, u.college_name, u.branch, u.grad_year, eg.faculty_id`,
      [projectId]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Project not found' });

    const project = { ...rows[0] };

    // ── Group members ─────────────────────────────────────────────────────────
    if (project.is_group_project) {
      let members = [];
      try {
        const { rows: gpeRows } = await db.query(
          `SELECT gpe.email, gpe.user_id, u.full_name, u.is_verified, u.verification_type
           FROM group_project_emails gpe
           LEFT JOIN users u ON u.id = gpe.user_id
           WHERE gpe.project_id = $1`,
          [projectId]
        );
        if (gpeRows.length > 0) {
          members = gpeRows;
        } else {
          // Fallback: project_members (older projects)
          const { rows: pmRows } = await db.query(
            `SELECT u.email, pm.user_id, u.full_name, u.is_verified, u.verification_type
             FROM project_members pm
             JOIN users u ON u.id = pm.user_id
             WHERE pm.project_id = $1`,
            [projectId]
          );
          members = pmRows;
        }
      } catch (memberErr) {
        console.warn('Member fetch error (non-fatal):', memberErr.message);
      }
      project.group_members = members;
    } else {
      project.group_members = [];
    }

    // ── Marks (from group-assigned faculty or any faculty for this project) ───
    if (project.evaluation_group_id && project.group_faculty_id) {
      try {
        const { rows: markRows } = await db.query(
          `SELECT pm.marks, pm.max_marks, pm.remarks, u.full_name AS faculty_name
           FROM project_marks pm
           JOIN users u ON u.id = pm.faculty_id
           WHERE pm.project_id = $1 AND pm.faculty_id = $2`,
          [projectId, project.group_faculty_id]
        );
        if (markRows.length > 0) {
          project.marks = markRows[0].marks;
          project.max_marks = markRows[0].max_marks;
          project.faculty_remarks = markRows[0].remarks;
          project.marks_faculty_name = markRows[0].faculty_name;
        }
      } catch (markErr) {
        console.warn('Marks fetch error (non-fatal):', markErr.message);
      }
    }

    // ── College visibility guard ──────────────────────────────────────────────
    // Student projects (post_type = 'project') are only visible to users from
    // the same college. Superadmin bypasses this. HQ/admin post types (hq_post,
    // announcement, notice, etc.) are cross-college by design and skip this check.
    if (project.post_type === 'project' && req.user.role !== 'superadmin') {
      const viewerCollege = (req.user.college_name || '').toLowerCase().trim();
      const projCollege   = (project.college_name  || '').toLowerCase().trim();
      if (!viewerCollege || viewerCollege !== projCollege) {
        return res.status(403).json({ error: 'You can only view projects from your own college' });
      }
    }

    // Attach acknowledgement status for announcement/notice posts
    if (project.post_type === 'announcement' || project.post_type === 'notice') {
      const { rows: ackRows } = await db.query(
        'SELECT 1 FROM post_acknowledgements WHERE post_id = $1 AND user_id = $2',
        [projectId, req.user.userId]
      );
      project.acknowledged = ackRows.length > 0;
    }

    // Expose author_email only to faculty/superadmin from the same college.
    // college_name is already on req.user — attached by authMiddleware; no extra query needed.
    if (req.user.role === 'faculty' || req.user.role === 'superadmin') {
      const facCollege = (req.user.college_name || '').toLowerCase().trim();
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
// 6. Signed URL for a project document  GET /api/projects/:id/doc
// ─────────────────────────────────────────────────────────────────────────────
router.get('/:id/doc', requireAuth, async (req, res) => {
  const projectId = parseInt(req.params.id, 10);
  if (isNaN(projectId)) return res.status(400).json({ error: 'Invalid project id' });

  try {
    const { rows } = await db.query(
      `SELECT p.doc_url, p.post_type, u.college_name
       FROM projects p
       JOIN users u ON p.lead_author_id = u.id
       WHERE p.id = $1`,
      [projectId]
    );
    if (!rows.length || !rows[0].doc_url) {
      return res.status(404).json({ error: 'No document attached to this project' });
    }

    // College guard — same logic as GET /:id
    if (rows[0].post_type === 'project' && req.user.role !== 'superadmin') {
      const viewerCollege = (req.user.college_name || '').toLowerCase().trim();
      const projCollege   = (rows[0].college_name  || '').toLowerCase().trim();
      if (!viewerCollege || viewerCollege !== projCollege) {
        return res.status(403).json({ error: 'You can only view projects from your own college' });
      }
    }

    const storagePath = rows[0].doc_url;

    if (!supabase) {
      return res.status(503).json({ error: 'Document storage is not configured on this server' });
    }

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
// 7. Add to Vault  POST /api/projects/
// ─────────────────────────────────────────────────────────────────────────────
// ── URL safety check — only allow http/https links ───────────────────────────
const isSafeUrl = (url) => {
  if (!url) return true; // optional field
  try {
    const u = new URL(url);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch { return false; }
};

// Valid post types non-superadmin can submit
const STUDENT_POST_TYPES = new Set(['project']);
// Valid post types only superadmin can create
const ADMIN_POST_TYPES   = new Set(['hq_post', 'announcement', 'notice', 'problem_statement', 'hackathon']);

router.post('/', requireAuth, upload.single('docFile'), compressFile, async (req, res) => {
  const {
    title, description, coreProblem, whatWorks, knownBugs,
    status, liveLink, isGroupProject, teamEmails, techStacks,
    // HQ-post-only fields (only accepted when sender is superadmin)
    isHqPost, hqVisibility, isProblemStmt,
    skillsRequired, rolesNeeded, stipendAmount, duration,
    hqAudience,    // 'both' | 'students' | 'faculty'
    hqColleges,    // JSON array of college names for 'selected' visibility
    evaluationGroupCode, // optional — student's faculty group code
    // New post-type system
    postType,      // 'project' | 'hq_post' | 'announcement' | 'notice' | 'problem_statement' | 'hackathon'
    expiresAt,     // optional ISO date string — only for announcement/notice/hackathon
    urgencyLevel,  // optional for 'notice' — 'info' | 'warning' | 'critical'
    deadline,      // optional for 'hackathon'
  } = req.body;

  // Determine effective post type
  const isSuperAdmin = req.user.role === 'superadmin';
  const hqPostFlag   = isHqPost === 'true' || isHqPost === true;

  // Legacy isHqPost flag maps to 'hq_post' type
  let effectivePostType = postType || (hqPostFlag ? 'hq_post' : 'project');

  // Superadmin-only types: reject if non-superadmin attempts
  if (ADMIN_POST_TYPES.has(effectivePostType) && !isSuperAdmin) {
    return res.status(403).json({ error: 'Only superadmin can create this post type.' });
  }
  // Non-superadmin: force to 'project'
  if (!isSuperAdmin && !STUDENT_POST_TYPES.has(effectivePostType)) {
    effectivePostType = 'project';
  }

  // Input length limits
  if (!title || !title.trim()) return res.status(400).json({ error: 'Title is required.' });
  if (title.trim().length > 200) return res.status(400).json({ error: 'Title must be 200 characters or fewer.' });
  if (description && description.length > 3000) return res.status(400).json({ error: 'Description must be 3000 characters or fewer.' });
  if (liveLink && !isSafeUrl(liveLink.trim())) return res.status(400).json({ error: 'Live link must be a valid http/https URL.' });

  // Hackathon: registration link (liveLink) required
  if (effectivePostType === 'hackathon' && (!liveLink || !liveLink.trim())) {
    return res.status(400).json({ error: 'Registration link is required for hackathon posts.' });
  }
  // Validate expiresAt if provided
  let expiresAtValue = null;
  if (expiresAt && expiresAt.trim()) {
    const d = new Date(expiresAt.trim());
    if (isNaN(d.getTime())) return res.status(400).json({ error: 'Invalid expiry date format.' });
    if (d <= new Date()) return res.status(400).json({ error: 'Expiry date must be in the future.' });
    expiresAtValue = d.toISOString();
  }

  // Arrays arrive as JSON strings from FormData
  let techStacksArr = [];
  let teamEmailsArr = [];
  let hqCollegesArr = [];
  try {
    techStacksArr = techStacks ? JSON.parse(techStacks) : [];
    teamEmailsArr = teamEmails ? JSON.parse(teamEmails) : [];
    hqCollegesArr = hqColleges ? JSON.parse(hqColleges) : [];
  } catch {
    techStacksArr = techStacks ? String(techStacks).split(',').map(t => t.trim()).filter(Boolean) : [];
    teamEmailsArr = teamEmails ? String(teamEmails).split(',').map(e => e.trim()).filter(Boolean) : [];
    hqCollegesArr = [];
  }

  const isGroup = isGroupProject === 'true' || isGroupProject === true;
  // For all superadmin post types, honour visibility/audience settings
  const isAdminPost = isSuperAdmin && ADMIN_POST_TYPES.has(effectivePostType);
  const hqPost    = isSuperAdmin && (hqPostFlag || effectivePostType === 'hq_post');
  const visibility = isAdminPost ? (hqVisibility || 'public') : 'public';
  const problemStmt = (effectivePostType === 'problem_statement') ||
                      (hqPost && (isProblemStmt === 'true' || isProblemStmt === true));
  const audience   = isAdminPost && ['both', 'students', 'faculty'].includes(hqAudience) ? hqAudience : 'both';
  const leadAuthorId = req.user.userId;

  // ── Year-aware group size + profile completeness check ───────────────────
  // Only applies to 3rd/4th year students submitting a group project.
  if (isGroup && !isAdminPost) {
    // Fetch grad_year, college_name, branch for the submitting user
    const { rows: authorRows } = await db.query(
      'SELECT grad_year, college_name, branch FROM users WHERE id = $1',
      [leadAuthorId]
    );
    if (authorRows.length > 0) {
      const authorGradYear = Number(authorRows[0].grad_year);
      if (authorGradYear >= 3) {
        // Max 4 total members (lead + 3 team emails)
        if (teamEmailsArr.length > 3) {
          return res.status(400).json({ error: 'Group cannot have more than 4 members' });
        }
        // Profile completeness: college_name and branch must be filled
        const { college_name: authorCollege, branch: authorBranch } = authorRows[0];
        if (!authorCollege || !authorBranch || authorCollege.trim() === '' || authorBranch.trim() === '') {
          return res.status(422).json({
            error: 'PROFILE_INCOMPLETE',
            message: 'Please complete your profile before submitting a group project',
          });
        }
      }
    }
  }

  // Resolve optional evaluation group code → group id
  // The code must belong to an active group whose branch AND grad_year exactly
  // match the submitting student's profile.  If the code is valid but belongs to
  // a different batch/branch the project still submits successfully — it just
  // won't be linked to that group (evaluation_group_id stays NULL).  The faculty
  // can claim it later once the correct group exists.
  let resolvedGroupId = null;
  if (evaluationGroupCode && evaluationGroupCode.trim()) {
    const codeUpper = evaluationGroupCode.trim().toUpperCase();
    const { rows: groupRows } = await db.query(
      `SELECT id, branch, grad_year
       FROM evaluation_groups
       WHERE code = $1 AND deleted_at IS NULL`,
      [codeUpper]
    );
    if (groupRows.length) {
      const grp = groupRows[0];
      // Fetch the submitting student's branch + grad_year for comparison
      const { rows: studentRows } = await db.query(
        'SELECT branch, grad_year FROM users WHERE id = $1',
        [leadAuthorId]
      );
      if (studentRows.length) {
        const student = studentRows[0];
        const { normalizeDept: nd } = require('../utils/deptNormalizer');
        if (
          nd(student.branch || '') === nd(grp.branch || '') &&
          Number(student.grad_year) === Number(grp.grad_year)
        ) {
          resolvedGroupId = grp.id; // ✅ batch + branch match — link to group
        }
        // else: mismatch — project submits unlinked; faculty can claim it later
      }
    }
    // If code not found — silently ignore, project submits without group assignment
  }

  const client = await db.pool.connect();

  try {
    await client.query('BEGIN');

    const insertProjectQuery = `
      INSERT INTO projects
      (title, description, core_problem, what_works, known_bugs, status, live_link,
       is_group_project, lead_author_id,
       is_hq_post, hq_visibility, is_problem_stmt, hq_audience,
       skills_required, roles_needed, stipend_amount, duration,
       evaluation_group_id, post_type, expires_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20) RETURNING id
    `;
    const projectValues = [
      title, description, coreProblem || null, whatWorks || null, knownBugs || null,
      status || 'Handover Ready', liveLink || null, isGroup, leadAuthorId,
      hqPost, visibility, problemStmt, audience,
      skillsRequired || null, rolesNeeded || null, stipendAmount || null, duration || null,
      resolvedGroupId,
      effectivePostType, expiresAtValue,
    ];
    const { rows: projectRows } = await client.query(insertProjectQuery, projectValues);
    const projectId = projectRows[0].id;

    // Lead author → project_members
    await client.query(
      'INSERT INTO project_members (project_id, user_id) VALUES ($1, $2)',
      [projectId, leadAuthorId]
    );

    // Group members
    if (isGroup && Array.isArray(teamEmailsArr) && teamEmailsArr.length > 0) {
      for (const email of teamEmailsArr) {
        const { rows: userRows } = await client.query('SELECT id FROM users WHERE email = $1', [email]);
        const registeredId = userRows.length > 0 ? userRows[0].id : null;

        // Add to project_members if registered and not already the lead
        if (registeredId && registeredId !== leadAuthorId) {
          await client.query(
            'INSERT INTO project_members (project_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
            [projectId, registeredId]
          );
        }

        // Always persist the declared email (for faculty visibility of unregistered members)
        // Guard: group_project_emails table may not exist yet (migration pending)
        try {
          await client.query(
            'INSERT INTO group_project_emails (project_id, email, user_id) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
            [projectId, email, registeredId]
          );
        } catch (e) {
          if (!e.message.includes('group_project_emails')) throw e;
          console.warn('group_project_emails table not found, skipping email tracking');
        }
      }

      // Also store the lead author's email so the full declared list is complete
      const { rows: leadRows } = await client.query('SELECT email FROM users WHERE id = $1', [leadAuthorId]);
      if (leadRows.length > 0) {
        try {
          await client.query(
            'INSERT INTO group_project_emails (project_id, email, user_id) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
            [projectId, leadRows[0].email, leadAuthorId]
          );
        } catch (e) {
          if (!e.message.includes('group_project_emails')) throw e;
        }
      }
    }

    // Tech stacks — normalise then bulk-insert in a single round-trip
    if (Array.isArray(techStacksArr) && techStacksArr.length > 0) {
      const normalisedTechs = [...new Set(techStacksArr.map(t => normalizeTech(t)).filter(Boolean))];
      if (normalisedTechs.length > 0) {
        const placeholders = normalisedTechs.map((_, i) => `($${i * 2 + 1}, $${i * 2 + 2})`).join(', ');
        const values = normalisedTechs.flatMap(name => [name, projectId]);
        await client.query(`INSERT INTO tech_stacks (name, project_id) VALUES ${placeholders}`, values);
      }
    }

    // Admin post: store per-college visibility rows
    if (isAdminPost && visibility === 'selected' && Array.isArray(hqCollegesArr) && hqCollegesArr.length > 0) {
      for (const collegeName of hqCollegesArr) {
        if (collegeName && collegeName.trim()) {
          await client.query(
            'INSERT INTO hq_post_colleges (project_id, college_name) VALUES ($1, $2) ON CONFLICT DO NOTHING',
            [projectId, collegeName.trim()]
          );
        }
      }
    }

    await client.query('COMMIT');

    // Upload document to Supabase Storage (outside transaction — storage is not transactional)
    let docUrl = null;
    if (req.file) {
      const detected = await fileTypeFromBuffer(req.file.buffer);
      const mimeToCheck = detected ? detected.mime : req.file.mimetype;

      if (!ALLOWED_MIME.has(mimeToCheck)) {
        await db.query('DELETE FROM projects WHERE id = $1', [projectId]);
        return res.status(400).json({ error: 'File type not allowed. Only PDF, PPT, PPTX, or Markdown.' });
      }

      const ext = MIME_TO_EXT[mimeToCheck] || 'bin';
      const storagePath = `${projectId}/${randomUUID()}.${ext}`;

      if (!supabase) {
        console.warn('Supabase not configured — skipping doc upload');
      } else {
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
// 8. Edit Project  PUT /api/projects/:id
//    Only the lead author can edit.
// ─────────────────────────────────────────────────────────────────────────────
router.put('/:id', requireAuth, async (req, res) => {
  const projectId = parseInt(req.params.id, 10);
  if (isNaN(projectId)) return res.status(400).json({ error: 'Invalid project id' });

  const { title, description, status, liveLink, techStacks } = req.body;

  // Input length limits
  if (title !== undefined && title.length > 200)
    return res.status(400).json({ error: 'Title must be 200 characters or fewer.' });
  if (description !== undefined && description.length > 3000)
    return res.status(400).json({ error: 'Description must be 3000 characters or fewer.' });
  if (liveLink !== undefined && liveLink && !isSafeUrl(liveLink))
    return res.status(400).json({ error: 'Invalid live link URL.' });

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
    const { rows: ownerRows } = await client.query(
      'SELECT lead_author_id FROM projects WHERE id = $1',
      [projectId]
    );
    if (ownerRows.length === 0) return res.status(404).json({ error: 'Project not found' });
    if (ownerRows[0].lead_author_id !== req.user.userId) {
      return res.status(403).json({ error: 'Only the lead author can edit this project' });
    }

    await client.query('BEGIN');

    const updates = [];
    const values = [];
    let idx = 1;
    if (title !== undefined)       { updates.push(`title = $${idx++}`);       values.push(title); }
    if (description !== undefined) { updates.push(`description = $${idx++}`); values.push(description); }
    if (status !== undefined)      { updates.push(`status = $${idx++}`);      values.push(status); }
    if (liveLink !== undefined)    { updates.push(`live_link = $${idx++}`);   values.push(liveLink?.trim() || null); }

    if (updates.length > 0) {
      values.push(projectId);
      await client.query(
        `UPDATE projects SET ${updates.join(', ')} WHERE id = $${idx}`,
        values
      );
    }

    if (techStacks !== undefined) {
      await client.query('DELETE FROM tech_stacks WHERE project_id = $1', [projectId]);
      const normalisedTechs = [...new Set(techStacksArr.map(t => normalizeTech(t)).filter(Boolean))];
      if (normalisedTechs.length > 0) {
        const placeholders = normalisedTechs.map((_, i) => `($${i * 2 + 1}, $${i * 2 + 2})`).join(', ');
        const values = normalisedTechs.flatMap(name => [name, projectId]);
        await client.query(`INSERT INTO tech_stacks (name, project_id) VALUES ${placeholders}`, values);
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

// ─────────────────────────────────────────────────────────────────────────────
// 9. Delete Project  DELETE /api/projects/:id
//    Only the lead author can delete. Cleans up all related rows and
//    the Supabase Storage document if one was attached.
// ─────────────────────────────────────────────────────────────────────────────
router.delete('/:id', requireAuth, async (req, res) => {
  if (req.user.role !== 'superadmin') {
    return res.status(403).json({ error: 'Only superadmin can delete projects' });
  }

  const projectId = parseInt(req.params.id, 10);
  if (isNaN(projectId)) return res.status(400).json({ error: 'Invalid project id' });

  const client = await db.pool.connect();
  try {
    const { rows: ownerRows } = await client.query(
      'SELECT doc_url FROM projects WHERE id = $1',
      [projectId]
    );
    if (ownerRows.length === 0) return res.status(404).json({ error: 'Project not found' });

    const docUrl = ownerRows[0].doc_url;

    await client.query('BEGIN');
    await client.query('DELETE FROM saved_projects WHERE project_id = $1', [projectId]);
    await client.query('DELETE FROM tech_stacks WHERE project_id = $1', [projectId]);
    await client.query('DELETE FROM project_members WHERE project_id = $1', [projectId]);
    await client.query('DELETE FROM projects WHERE id = $1', [projectId]);
    await client.query('COMMIT');

    // Delete storage file best-effort — do not fail the response if this errors
    if (docUrl && supabase) {
      supabase.storage.from(BUCKET).remove([docUrl]).catch(err =>
        console.error('Storage delete error (non-fatal):', err)
      );
    }

    res.status(200).json({ message: 'Project deleted successfully' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Delete Project Error:', err);
    res.status(500).json({ error: 'Failed to delete project' });
  } finally {
    client.release();
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/projects/:id/report — any logged-in user can file a content report
// ─────────────────────────────────────────────────────────────────────────────
router.post('/:id/report', requireAuth, async (req, res) => {
  const projectId = parseInt(req.params.id, 10);
  if (isNaN(projectId)) return res.status(400).json({ error: 'Invalid project id' });

  const { category, description, severity } = req.body;
  const allowedCategories = ['suspicious_file', 'spam', 'inappropriate', 'copyright', 'other'];
  const allowedSeverities = ['low', 'medium', 'high'];

  if (!category || !allowedCategories.includes(category)) {
    return res.status(400).json({ error: 'Invalid category. Use: ' + allowedCategories.join(', ') });
  }

  try {
    // Prevent duplicate open reports from same user on same project
    const { rows: existing } = await db.query(
      `SELECT id FROM reports WHERE reporter_id = $1 AND target_type = 'project' AND target_id = $2 AND status = 'open'`,
      [req.user.userId, projectId]
    );
    if (existing.length > 0) {
      return res.status(409).json({ error: 'You already have an open report for this project.' });
    }

    await db.query(
      `INSERT INTO reports (reporter_id, target_type, target_id, category, description, severity)
       VALUES ($1, 'project', $2, $3, $4, $5)`,
      [req.user.userId, projectId, category, description || null,
       allowedSeverities.includes(severity) ? severity : 'medium']
    );
    res.status(201).json({ message: 'Report submitted. Our team will review it.' });
  } catch (err) {
    console.error('Submit report error:', err);
    res.status(500).json({ error: 'Failed to submit report' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/projects/:id/contribute — submit a contribution request
// ─────────────────────────────────────────────────────────────────────────────
router.post('/:id/contribute', requireAuth, async (req, res) => {
  const projectId = parseInt(req.params.id, 10);
  if (isNaN(projectId)) return res.status(400).json({ error: 'Invalid project id' });

  const { fullName, personalEmail, collegeEmail, mobile, currentYear, collegeName, message } = req.body;

  if (!fullName || !personalEmail || !mobile || !currentYear) {
    return res.status(400).json({ error: 'Full name, personal email, mobile and year of study are required.' });
  }

  const yearOptions = ['1st', '2nd', '3rd', '4th', 'Final', 'Alumni'];
  if (!yearOptions.includes(currentYear)) {
    return res.status(400).json({ error: 'Invalid year. Use: ' + yearOptions.join(', ') });
  }

  try {
    const { rows: projRows } = await db.query(
      'SELECT id, title, is_hq_post, is_problem_stmt, status FROM projects WHERE id = $1',
      [projectId]
    );
    if (projRows.length === 0) return res.status(404).json({ error: 'Project not found' });
    const proj = projRows[0];
    // Allow: HQ problem-statement posts OR HQ "Need Maintainers" posts
    const acceptingContributions =
      proj.is_hq_post && (proj.is_problem_stmt || proj.status === 'Need Maintainers');
    if (!acceptingContributions) {
      return res.status(400).json({ error: 'This project is not accepting contribution requests.' });
    }

    // Prevent duplicate from same email
    const { rows: dup } = await db.query(
      'SELECT id FROM contribution_requests WHERE project_id = $1 AND personal_email = $2',
      [projectId, personalEmail.toLowerCase().trim()]
    );
    if (dup.length > 0) {
      return res.status(409).json({ error: 'You have already submitted a contribution request for this project.' });
    }

    await db.query(
      `INSERT INTO contribution_requests
       (project_id, full_name, personal_email, college_email, mobile, current_year, college_name, message)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        projectId, fullName.trim(),
        personalEmail.toLowerCase().trim(),
        collegeEmail ? collegeEmail.toLowerCase().trim() : null,
        mobile.trim(), currentYear,
        collegeName ? collegeName.trim() : null,
        message ? message.trim() : null,
      ]
    );

    // Email notification to admin — best-effort, does not fail the response
    sendContributionRequestEmail({
      projectTitle: proj.title,
      projectId,
      fullName: fullName.trim(),
      personalEmail: personalEmail.toLowerCase().trim(),
      collegeEmail: collegeEmail || null,
      mobile: mobile.trim(),
      currentYear,
      collegeName: collegeName || null,
      message: message || null,
    }).catch(err => console.error('Contribution email error (non-fatal):', err));

    res.status(201).json({ message: 'Contribution request submitted! We will get back to you soon.' });
  } catch (err) {
    console.error('Contribute error:', err);
    res.status(500).json({ error: 'Failed to submit contribution request' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/projects/:id/maintain  — submit a maintainer application
// Accepts applications only for HQ projects with status 'Need Maintainers'
// ─────────────────────────────────────────────────────────────────────────────
router.post('/:id/maintain', requireAuth, async (req, res) => {
  const projectId = parseInt(req.params.id, 10);
  if (isNaN(projectId)) return res.status(400).json({ error: 'Invalid project id' });

  const { fullName, personalEmail, collegeEmail, mobile, currentYear, collegeName, message } = req.body;

  if (!fullName || !personalEmail || !mobile || !currentYear) {
    return res.status(400).json({ error: 'Full name, personal email, mobile and year of study are required.' });
  }

  const yearOptions = ['1st', '2nd', '3rd', '4th', 'Final', 'Alumni'];
  if (!yearOptions.includes(currentYear)) {
    return res.status(400).json({ error: 'Invalid year. Use: ' + yearOptions.join(', ') });
  }

  try {
    const { rows: projRows } = await db.query(
      'SELECT id, title, is_hq_post, status FROM projects WHERE id = $1',
      [projectId]
    );
    if (projRows.length === 0) return res.status(404).json({ error: 'Project not found' });
    const proj = projRows[0];

    if (!proj.is_hq_post || proj.status !== 'Need Maintainers') {
      return res.status(400).json({ error: 'This project is not accepting maintainer applications.' });
    }

    // Prevent duplicate application from same email
    const { rows: dup } = await db.query(
      'SELECT id FROM maintain_requests WHERE project_id = $1 AND personal_email = $2',
      [projectId, personalEmail.toLowerCase().trim()]
    );
    if (dup.length > 0) {
      return res.status(409).json({ error: 'You have already submitted a maintainer application for this project.' });
    }

    await db.query(
      `INSERT INTO maintain_requests
       (project_id, full_name, personal_email, college_email, mobile, current_year, college_name, message)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        projectId, fullName.trim(),
        personalEmail.toLowerCase().trim(),
        collegeEmail ? collegeEmail.toLowerCase().trim() : null,
        mobile.trim(), currentYear,
        collegeName ? collegeName.trim() : null,
        message ? message.trim() : null,
      ]
    );

    // Email notification to admin — best-effort
    sendMaintainRequestEmail({
      projectTitle: proj.title,
      projectId,
      fullName: fullName.trim(),
      personalEmail: personalEmail.toLowerCase().trim(),
      collegeEmail: collegeEmail || null,
      mobile: mobile.trim(),
      currentYear,
      collegeName: collegeName || null,
      message: message || null,
    }).catch(err => console.error('Maintain request email error (non-fatal):', err));

    res.status(201).json({ message: 'Maintainer application submitted! We will review it and get back to you soon.' });
  } catch (err) {
    console.error('Maintain error:', err);
    res.status(500).json({ error: 'Failed to submit maintainer application' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// Apply to a superadmin post  POST /api/projects/:id/apply
// Accepts HQ / hackathon / problem_statement post types.
// Silent submission — no email sent. Duplicate check per email+post.
// ─────────────────────────────────────────────────────────────────────────────
router.post('/:id/apply', requireAuth, async (req, res) => {
  const projectId = parseInt(req.params.id, 10);
  if (isNaN(projectId)) return res.status(400).json({ error: 'Invalid project id' });

  const {
    applicantName, applicantEmail, applicantMobile,
    currentYear, collegeName,
    linkedinUrl, githubUrl, resumeLink,
    message,
  } = req.body;

  // Validation
  if (!applicantName || !applicantName.trim()) return res.status(400).json({ error: 'Name is required.' });
  if (!applicantEmail || !applicantEmail.trim()) return res.status(400).json({ error: 'Email is required.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(applicantEmail.trim())) {
    return res.status(400).json({ error: 'Invalid email address.' });
  }

  const APPLY_TYPES = new Set(['hq_post', 'problem_statement', 'hackathon']);

  try {
    const { rows: projRows } = await db.query(
      'SELECT id, post_type FROM projects WHERE id = $1',
      [projectId]
    );
    if (projRows.length === 0) return res.status(404).json({ error: 'Post not found' });
    const { post_type } = projRows[0];

    if (!APPLY_TYPES.has(post_type)) {
      return res.status(400).json({ error: 'This post does not accept applications.' });
    }

    // Duplicate check
    const { rows: dupRows } = await db.query(
      'SELECT id FROM admin_applications WHERE post_id = $1 AND applicant_email = $2',
      [projectId, applicantEmail.trim().toLowerCase()]
    );
    if (dupRows.length > 0) {
      return res.status(409).json({ error: 'You have already applied to this post.' });
    }

    // URL safety for linkedin/github/resume
    const safeLinkedin = linkedinUrl && isSafeUrl(linkedinUrl.trim()) ? linkedinUrl.trim() : null;
    const safeGithub   = githubUrl   && isSafeUrl(githubUrl.trim())   ? githubUrl.trim()   : null;
    const safeResume   = resumeLink  && isSafeUrl(resumeLink.trim())  ? resumeLink.trim()  : null;

    await db.query(
      `INSERT INTO admin_applications
         (post_id, post_type, applicant_name, applicant_email, applicant_mobile,
          current_year, college_name, linkedin_url, github_url, resume_link, message)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        projectId, post_type,
        applicantName.trim(), applicantEmail.trim().toLowerCase(),
        applicantMobile ? applicantMobile.trim() : null,
        currentYear || null, collegeName || null,
        safeLinkedin, safeGithub, safeResume,
        message ? message.trim() : null,
      ]
    );

    res.status(201).json({ message: 'Application submitted successfully.' });
  } catch (err) {
    console.error('Apply error:', err);
    res.status(500).json({ error: 'Failed to submit application' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// Acknowledge a post  POST /api/projects/:id/acknowledge
// Idempotent — re-acknowledging is a no-op (ON CONFLICT DO NOTHING).
// Only valid for announcement / notice post types.
// ─────────────────────────────────────────────────────────────────────────────
router.post('/:id/acknowledge', requireAuth, async (req, res) => {
  const projectId = parseInt(req.params.id, 10);
  if (isNaN(projectId)) return res.status(400).json({ error: 'Invalid project id' });

  try {
    const { rows: projRows } = await db.query(
      'SELECT post_type FROM projects WHERE id = $1',
      [projectId]
    );
    if (projRows.length === 0) return res.status(404).json({ error: 'Post not found' });
    const { post_type } = projRows[0];
    if (post_type !== 'announcement' && post_type !== 'notice') {
      return res.status(400).json({ error: 'This post type does not support acknowledgement.' });
    }

    await db.query(
      'INSERT INTO post_acknowledgements (post_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [projectId, req.user.userId]
    );

    res.json({ acknowledged: true });
  } catch (err) {
    console.error('Acknowledge error:', err);
    res.status(500).json({ error: 'Failed to acknowledge post' });
  }
});

module.exports = router;
