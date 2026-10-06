/**
 * migrate_v5.js — CodexCampus schema migration
 *
 * Adds:
 *  1. group_project_emails — stores ALL submitted team member emails for group
 *     projects, including those who have not (yet) registered on the platform.
 *     This allows faculty to see every declared team member regardless of
 *     registration status.
 *
 * Safe to run multiple times — uses IF NOT EXISTS.
 *
 * Run with:  node backend/db/migrate_v5.js
 */

require('dotenv').config();
const { pool } = require('./index');

const migrate = async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // ── group_project_emails ──────────────────────────────────────────────────
    // Stores every team-member email submitted at project creation time.
    // user_id is nullable — NULL means the email is not yet registered.
    await client.query(`
      CREATE TABLE IF NOT EXISTS group_project_emails (
        id         SERIAL    PRIMARY KEY,
        project_id INTEGER   NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        email      VARCHAR(255) NOT NULL,
        user_id    INTEGER   REFERENCES users(id) ON DELETE SET NULL,
        UNIQUE(project_id, email)
      );
      CREATE INDEX IF NOT EXISTS idx_group_emails_project ON group_project_emails(project_id);
      CREATE INDEX IF NOT EXISTS idx_group_emails_user    ON group_project_emails(user_id);
    `);
    console.log('✓  group_project_emails table created');

    await client.query('COMMIT');
    console.log('\n✅ migrate_v5 completed successfully.');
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
