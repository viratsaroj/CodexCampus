/**
 * migrate_v7.js — CodexCampus schema migration
 *
 * Adds:
 *  1. deleted_at column on evaluation_groups — enables soft-delete so that
 *     group metadata (name, code, branch, grad_year) is preserved after
 *     deletion, allowing faculty to view and download marks history from
 *     groups they previously deleted.
 *
 * Behaviour after this migration:
 *  - Active groups:   deleted_at IS NULL
 *  - Archived groups: deleted_at IS NOT NULL
 *  - GET /api/evaluations/groups/mine    returns only active groups
 *  - GET /api/evaluations/groups/archived returns only soft-deleted groups
 *    with their project marks so faculty can export them
 *
 * Safe to run multiple times — uses ADD COLUMN IF NOT EXISTS.
 *
 * Run with:  node backend/db/migrate_v7.js
 */

require('dotenv').config();
const { pool } = require('./index');

const migrate = async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Add deleted_at to evaluation_groups (null = active, timestamp = archived)
    await client.query(`
      ALTER TABLE evaluation_groups
        ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP DEFAULT NULL;

      CREATE INDEX IF NOT EXISTS idx_eval_groups_deleted_at
        ON evaluation_groups(deleted_at);
    `);
    console.log('✓  deleted_at column added to evaluation_groups');

    await client.query('COMMIT');
    console.log('\n✅ migrate_v7 completed successfully.');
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
