/**
 * migrate_v6.js — CodexCampus schema migration
 *
 * Adds:
 *  1. maintain_requests — stores applications from users who want to
 *     maintain a "Need Maintainers" HQ project.
 *     Separate from contribution_requests so each flow has its own admin tab.
 *
 * Safe to run multiple times — uses IF NOT EXISTS.
 *
 * Run with:  node backend/db/migrate_v6.js
 */

require('dotenv').config();
const { pool } = require('./index');

const migrate = async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(`
      CREATE TABLE IF NOT EXISTS maintain_requests (
        id             SERIAL        PRIMARY KEY,
        project_id     INTEGER       NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        full_name      VARCHAR(255)  NOT NULL,
        personal_email VARCHAR(255)  NOT NULL,
        college_email  VARCHAR(255),
        mobile         VARCHAR(30)   NOT NULL,
        current_year   VARCHAR(20)   NOT NULL,
        college_name   VARCHAR(255),
        message        TEXT,
        status         VARCHAR(20)   NOT NULL DEFAULT 'pending',
        created_at     TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_maintain_requests_project
        ON maintain_requests(project_id);

      CREATE INDEX IF NOT EXISTS idx_maintain_requests_email
        ON maintain_requests(personal_email);

      CREATE INDEX IF NOT EXISTS idx_maintain_requests_status
        ON maintain_requests(status);
    `);
    console.log('✓  maintain_requests table created');

    await client.query('COMMIT');
    console.log('\n✅ migrate_v6 completed successfully.');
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
