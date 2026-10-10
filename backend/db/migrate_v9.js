/**
 * migrate_v9.js — Performance indexes
 *
 * Adds indexes on the columns most frequently hit by the hot query paths:
 *  - GET /api/projects/department  (users.branch, users.college_name, users.email,
 *                                   projects.lead_author_id, projects.created_at,
 *                                   tech_stacks.project_id, project_marks.project_id)
 *  - GET /api/users/saved          (saved_projects.user_id)
 *  - GET /api/evaluations/groups   (evaluation_groups.faculty_id)
 *  - GET /api/projects/me          (project_members.user_id)
 *
 * All statements use CREATE INDEX IF NOT EXISTS — safe to run multiple times.
 *
 * Run with:  node backend/db/migrate_v9.js
 */

require('dotenv').config();
const { pool } = require('./index');

const migrate = async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // ── users table ───────────────────────────────────────────────────────────
    // department query filters by branch (exact match after normalization)
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_users_branch
        ON users(branch);
    `);
    console.log('✓  idx_users_branch');

    // department query filters by college_name (ILIKE — prefix index helps partially)
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_users_college_name
        ON users(college_name);
    `);
    console.log('✓  idx_users_college_name');

    // domain-based faculty scoping: u.email ILIKE '%@domain'
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_users_email
        ON users(email);
    `);
    console.log('✓  idx_users_email');

    // ── projects table ────────────────────────────────────────────────────────
    // JOIN projects p ON p.lead_author_id = u.id
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_projects_lead_author_id
        ON projects(lead_author_id);
    `);
    console.log('✓  idx_projects_lead_author_id');

    // ORDER BY p.created_at DESC on every project list query
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_projects_created_at
        ON projects(created_at DESC);
    `);
    console.log('✓  idx_projects_created_at');

    // evaluation_group_id used for group project filtering
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_projects_eval_group_id
        ON projects(evaluation_group_id)
        WHERE evaluation_group_id IS NOT NULL;
    `);
    console.log('✓  idx_projects_eval_group_id');

    // ── tech_stacks table ─────────────────────────────────────────────────────
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_tech_stacks_project_id
        ON tech_stacks(project_id);
    `);
    console.log('✓  idx_tech_stacks_project_id');

    // Supports the EXISTS subquery  LOWER(ts2.name) = LOWER($N)  in tech-filter path
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_tech_stacks_name
        ON tech_stacks(LOWER(name));
    `);
    console.log('✓  idx_tech_stacks_name');

    // ── project_marks table ───────────────────────────────────────────────────
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_project_marks_project_id
        ON project_marks(project_id);
    `);
    console.log('✓  idx_project_marks_project_id');

    // ── saved_projects table ──────────────────────────────────────────────────
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_saved_projects_user_id
        ON saved_projects(user_id);
    `);
    console.log('✓  idx_saved_projects_user_id');

    // ── evaluation_groups table ───────────────────────────────────────────────
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_evaluation_groups_faculty_id
        ON evaluation_groups(faculty_id);
    `);
    console.log('✓  idx_evaluation_groups_faculty_id');

    // ── project_members table ─────────────────────────────────────────────────
    // GET /api/projects/me — WHERE pm.user_id = $1
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_project_members_user_id
        ON project_members(user_id);
    `);
    console.log('✓  idx_project_members_user_id');

    await client.query('COMMIT');
    console.log('\n✅ migrate_v9 completed successfully — performance indexes applied.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Migration failed — rolled back:', err);
    process.exit(1);
  } finally {
    client.release();
    pool.end();
  }
};

migrate();
