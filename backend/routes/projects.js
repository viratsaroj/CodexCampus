const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/authMiddleware');

const router = express.Router();

// 1. Explore Vault (Public/Protected depending on requirement, PRD says vault requires login)
router.get('/', requireAuth, async (req, res) => {
  const { search, tech, status, college, department, gradYear } = req.query;

  try {
    // Base query using parameterized inputs to prevent SQLi
    let queryText = `
      SELECT p.id, p.title, p.description, p.status, p.is_group_project, p.created_at,
             u.full_name as author_name, u.college_name, u.branch as author_branch, u.grad_year as author_grad_year,
             array_agg(DISTINCT ts.name) as tech_stacks
      FROM projects p
      JOIN users u ON p.lead_author_id = u.id
      LEFT JOIN tech_stacks ts ON p.id = ts.project_id
      WHERE 1=1
    `;
    const queryParams = [];
    let paramIndex = 1;

    // Filters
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
    
    // In-memory filter for tech stack (since array_agg filtering in SQL requires complex HAVING clauses)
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

// 2. My Handovers (Dashboard)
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

// 3. Add to Vault
router.post('/', requireAuth, async (req, res) => {
  const { 
    title, description, coreProblem, whatWorks, knownBugs, 
    status, liveLink, isGroupProject, teamEmails, techStacks 
  } = req.body;

  const leadAuthorId = req.user.userId;
  
  // Use a transaction since we insert into multiple tables (projects, members, tech_stacks)
  const client = await db.pool.connect();

  try {
    await client.query('BEGIN');

    // 1. Insert Project
    const insertProjectQuery = `
      INSERT INTO projects 
      (title, description, core_problem, what_works, known_bugs, status, live_link, is_group_project, lead_author_id)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id
    `;
    const projectValues = [
      title, description, coreProblem, whatWorks, knownBugs, 
      status, liveLink, isGroupProject, leadAuthorId
    ];
    const { rows: projectRows } = await client.query(insertProjectQuery, projectValues);
    const projectId = projectRows[0].id;

    // 2. Insert Lead Author into Project Members
    await client.query(
      'INSERT INTO project_members (project_id, user_id) VALUES ($1, $2)',
      [projectId, leadAuthorId]
    );

    // 3. Handle Group Members
    if (isGroupProject && Array.isArray(teamEmails) && teamEmails.length > 0) {
      for (const email of teamEmails) {
        // Find user by email
        const { rows: userRows } = await client.query('SELECT id FROM users WHERE email = $1', [email]);
        if (userRows.length > 0) {
          const memberId = userRows[0].id;
          // Avoid duplicate insert if they somehow added the lead author's email
          if (memberId !== leadAuthorId) {
            await client.query(
              'INSERT INTO project_members (project_id, user_id) VALUES ($1, $2)',
              [projectId, memberId]
            );
          }
        }
      }
    }

    // 4. Handle Tech Stacks
    if (Array.isArray(techStacks) && techStacks.length > 0) {
      for (const tech of techStacks) {
        if (tech.trim()) {
          await client.query(
            'INSERT INTO tech_stacks (name, project_id) VALUES ($1, $2)',
            [tech.trim(), projectId]
          );
        }
      }
    }

    await client.query('COMMIT');
    res.status(201).json({ message: 'Project added to vault successfully', projectId });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Add Project Error:', err);
    res.status(500).json({ error: 'Failed to add project' });
  } finally {
    client.release();
  }
});

module.exports = router;
