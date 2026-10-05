/**
 * migrate_v4.js — CodexCampus schema migration
 *
 * Adds:
 *  1. evaluation_groups  — faculty creates a named group with a short shareable code
 *  2. project_marks      — confidential marks assigned by faculty (faculty-only visible)
 *  3. evaluation_group_id column on projects — optional link to a group
 *
 * Safe to run multiple times — uses IF NOT EXISTS / ADD COLUMN IF NOT EXISTS.
 *
 * Run with:  node backend/db/migrate_v4.js
 */

require('dotenv').config();
const { pool } = require('./index');

const migrate = async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // ── 1. evaluation_groups ──────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS evaluation_groups (
        id           SERIAL       PRIMARY KEY,
        faculty_id   INTEGER      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        college_name VARCHAR(255) NOT NULL,
        branch       VARCHAR(100) NOT NULL,
        grad_year    INTEGER      NOT NULL,
        name         VARCHAR(100) NOT NULL,
        code         VARCHAR(20)  NOT NULL UNIQUE,
        created_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_eval_groups_faculty  ON evaluation_groups(faculty_id);
      CREATE INDEX IF NOT EXISTS idx_eval_groups_code     ON evaluation_groups(code);
    `);
    console.log('✓  evaluation_groups table created');

    // ── 2. project_marks ──────────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS project_marks (
        id           SERIAL         PRIMARY KEY,
        project_id   INTEGER        NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        faculty_id   INTEGER        NOT NULL REFERENCES users(id)    ON DELETE CASCADE,
        marks        NUMERIC(5, 2)  NOT NULL,
        max_marks    NUMERIC(5, 2)  NOT NULL DEFAULT 100,
        remarks      TEXT,
        created_at   TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at   TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(project_id, faculty_id)
      );
      CREATE INDEX IF NOT EXISTS idx_project_marks_project ON project_marks(project_id);
      CREATE INDEX IF NOT EXISTS idx_project_marks_faculty ON project_marks(faculty_id);
    `);
    console.log('✓  project_marks table created');

    // ── 3. evaluation_group_id column on projects ─────────────────────────────
    await client.query(`
      ALTER TABLE projects
        ADD COLUMN IF NOT EXISTS evaluation_group_id INTEGER
          REFERENCES evaluation_groups(id) ON DELETE SET NULL;
      CREATE INDEX IF NOT EXISTS idx_projects_eval_group ON projects(evaluation_group_id);
    `);
    console.log('✓  evaluation_group_id column added to projects');

    await client.query('COMMIT');
    console.log('\n✅ migrate_v4 completed successfully.');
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
