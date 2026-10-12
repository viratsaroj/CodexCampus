/**
 * migrate_v11.js — Rubric data persistence
 *
 * Creates the rubric_data table so faculty rubric templates, group→template
 * mapping, and per-project criterion scores are stored in the database rather
 * than only in browser localStorage.
 *
 * This makes rubric-based Excel exports work from any browser / device.
 *
 * Safe to run multiple times — uses CREATE TABLE IF NOT EXISTS.
 *
 * Run with:  node backend/db/migrate_v11.js
 */

require('dotenv').config();
const { pool } = require('./index');

const migrate = async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(`
      CREATE TABLE IF NOT EXISTS rubric_data (
        faculty_id     INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        templates      TEXT    NOT NULL DEFAULT '[]',
        group_map      TEXT    NOT NULL DEFAULT '{}',
        project_scores TEXT    NOT NULL DEFAULT '{}',
        updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    console.log('✓  rubric_data table created (or already exists)');

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_rubric_data_faculty_id ON rubric_data(faculty_id);
    `);
    console.log('✓  index on rubric_data.faculty_id');

    await client.query('COMMIT');
    console.log('\n✅ migrate_v11 completed — rubric_data table ready.');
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
