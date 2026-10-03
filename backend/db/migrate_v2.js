/**
 * migrate_v2.js — CodexCampus schema migration
 *
 * Adds:
 *  1. HQ post columns on projects table
 *  2. hq_post_colleges join table (per-college visibility)
 *  3. contribution_requests table
 *  4. reports table (content moderation — industry-standard structured reports)
 *
 * Safe to run multiple times — all statements use IF NOT EXISTS / ADD COLUMN IF NOT EXISTS.
 *
 * Run with:  node backend/db/migrate_v2.js
 */

require('dotenv').config();
const { pool } = require('./index');

const migrate = async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // ── 1. HQ post columns on projects ────────────────────────────────────────
    await client.query(`
      ALTER TABLE projects ADD COLUMN IF NOT EXISTS is_hq_post       BOOLEAN      DEFAULT false;
      ALTER TABLE projects ADD COLUMN IF NOT EXISTS hq_visibility    VARCHAR(20)  DEFAULT 'public';
      ALTER TABLE projects ADD COLUMN IF NOT EXISTS is_problem_stmt  BOOLEAN      DEFAULT false;
      ALTER TABLE projects ADD COLUMN IF NOT EXISTS skills_required  TEXT;
      ALTER TABLE projects ADD COLUMN IF NOT EXISTS roles_needed     TEXT;
      ALTER TABLE projects ADD COLUMN IF NOT EXISTS stipend_amount   VARCHAR(100);
      ALTER TABLE projects ADD COLUMN IF NOT EXISTS duration         VARCHAR(100);
    `);
    console.log('✓  HQ post columns added to projects');

    // ── 2. hq_post_colleges — per-college visibility join table ───────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS hq_post_colleges (
        project_id   INTEGER      NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        college_name VARCHAR(255) NOT NULL,
        PRIMARY KEY  (project_id, college_name)
      );
      CREATE INDEX IF NOT EXISTS idx_hq_post_colleges_project ON hq_post_colleges(project_id);
    `);
    console.log('✓  hq_post_colleges table created');

    // ── 3. contribution_requests ───────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS contribution_requests (
        id             SERIAL       PRIMARY KEY,
        project_id     INTEGER      NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        full_name      VARCHAR(255) NOT NULL,
        personal_email VARCHAR(255) NOT NULL,
        college_email  VARCHAR(255),
        mobile         VARCHAR(20)  NOT NULL,
        current_year   VARCHAR(20)  NOT NULL,
        college_name   VARCHAR(255),
        message        TEXT,
        status         VARCHAR(20)  NOT NULL DEFAULT 'pending',
        created_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_contrib_project ON contribution_requests(project_id);
      CREATE INDEX IF NOT EXISTS idx_contrib_status  ON contribution_requests(status);
    `);
    console.log('✓  contribution_requests table created');

    // ── 4. reports — structured content moderation ────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS reports (
        id           SERIAL      PRIMARY KEY,
        reporter_id  INTEGER     REFERENCES users(id) ON DELETE SET NULL,
        target_type  VARCHAR(20) NOT NULL,
        target_id    INTEGER     NOT NULL,
        category     VARCHAR(50) NOT NULL,
        description  TEXT,
        severity     VARCHAR(10) NOT NULL DEFAULT 'medium',
        status       VARCHAR(20) NOT NULL DEFAULT 'open',
        resolved_by  INTEGER     REFERENCES users(id) ON DELETE SET NULL,
        resolved_at  TIMESTAMP,
        created_at   TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_reports_target   ON reports(target_type, target_id);
      CREATE INDEX IF NOT EXISTS idx_reports_status   ON reports(status);
      CREATE INDEX IF NOT EXISTS idx_reports_reporter ON reports(reporter_id);
    `);
    console.log('✓  reports table created');

    await client.query('COMMIT');
    console.log('\n✅ migrate_v2 completed successfully.');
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
