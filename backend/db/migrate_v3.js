/**
 * migrate_v3.js — CodexCampus schema migration
 *
 * Adds:
 *  1. hq_audience column on projects table
 *     Values: 'both' | 'students' | 'faculty'
 *     Controls who within a college can see a CodexCampusHQ post.
 *     Defaults to 'both' so all existing rows are unaffected.
 *
 * Safe to run multiple times — uses ADD COLUMN IF NOT EXISTS.
 *
 * Run with:  node backend/db/migrate_v3.js
 */

require('dotenv').config();
const { pool } = require('./index');

const migrate = async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(`
      ALTER TABLE projects
        ADD COLUMN IF NOT EXISTS hq_audience VARCHAR(20) NOT NULL DEFAULT 'both';
    `);
    console.log("✓  hq_audience column added to projects (values: 'both' | 'students' | 'faculty')");

    await client.query('COMMIT');
    console.log('\n✅ migrate_v3 completed successfully.');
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
