/**
 * One-time migration: creates the faculty_requests table and its indexes.
 * Run with: node db/migrate_faculty_requests.js
 */
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
const { pool } = require('./index');

const run = async () => {
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS faculty_requests (
        id SERIAL PRIMARY KEY,
        faculty_name  VARCHAR(255) NOT NULL,
        faculty_email VARCHAR(255) NOT NULL,
        college_name  VARCHAR(255) NOT NULL,
        department    VARCHAR(255) NOT NULL,
        domain        VARCHAR(255) NOT NULL,
        message       TEXT,
        status        VARCHAR(20) DEFAULT 'pending',
        issue_token   VARCHAR(100) UNIQUE NOT NULL,
        generated_code VARCHAR(100),
        created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_faculty_requests_token ON faculty_requests(issue_token);
      CREATE INDEX IF NOT EXISTS idx_faculty_requests_email ON faculty_requests(faculty_email);
    `);
    console.log('✅ faculty_requests table and indexes created (or already exist).');
  } catch (err) {
    console.error('❌ Migration failed:', err);
    process.exit(1);
  } finally {
    client.release();
    pool.end();
  }
};

run();
