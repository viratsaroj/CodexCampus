/**
 * migrate_v13.js — Faculty profile columns, faculty_departments table, and
 *                  enforcement triggers for group/member limits.
 *
 * Changes applied:
 *   1. New columns on `users` table (all guarded with IF NOT EXISTS):
 *      - qualifications TEXT
 *      - specialisations TEXT
 *      - faculty_bio TEXT
 *      - office_hours TEXT
 *      - linkedin_url VARCHAR(300)
 *      - email_type VARCHAR(20) DEFAULT 'institutional'
 *      - is_verified BOOLEAN DEFAULT false
 *      - verification_type VARCHAR(10)
 *        ('blue' = student + institutional email, 'gold' = faculty + dept code)
 *
 *   2. New `faculty_departments` table (PRIMARY KEY guards idempotency).
 *
 *   3. Trigger: max 3 active evaluation_groups per faculty for 3rd/4th year.
 *
 *   4. Trigger: max 4 members per group_project_emails for 3rd/4th year projects.
 *
 * Safe to run multiple times — all DDL uses IF NOT EXISTS / DROP … IF EXISTS.
 * Run with:  node backend/db/migrate_v13.js
 */

require('dotenv').config();
const { pool } = require('./index');

const migrate = async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // ── 1. New columns on users ──────────────────────────────────────────────
    await client.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS qualifications   TEXT;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS specialisations  TEXT;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS faculty_bio      TEXT;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS office_hours     TEXT;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS linkedin_url     VARCHAR(300);
      ALTER TABLE users ADD COLUMN IF NOT EXISTS email_type       VARCHAR(20)  DEFAULT 'institutional';
      ALTER TABLE users ADD COLUMN IF NOT EXISTS is_verified      BOOLEAN      DEFAULT false;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS verification_type VARCHAR(10);
    `);
    console.log('✓  users columns added (or already existed)');

    // ── 2. faculty_departments table ─────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS faculty_departments (
        faculty_id   INTEGER       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        department   VARCHAR(200)  NOT NULL,
        college_name VARCHAR(200)  NOT NULL,
        PRIMARY KEY (faculty_id, department, college_name)
      )
    `);
    console.log('✓  faculty_departments table created (or already existed)');

    // ── 3. Trigger: max 3 active groups per faculty for 3rd/4th year ─────────
    await client.query(`
      CREATE OR REPLACE FUNCTION check_faculty_group_limit()
      RETURNS trigger AS $$
      BEGIN
        IF NEW.grad_year >= 3 THEN
          IF (
            SELECT COUNT(*)
            FROM   evaluation_groups
            WHERE  faculty_id = NEW.faculty_id
              AND  deleted_at IS NULL
              AND  grad_year  >= 3
          ) >= 3 THEN
            RAISE EXCEPTION 'Faculty can handle maximum 3 active groups for 3rd/4th year';
          END IF;
        END IF;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql
    `);

    await client.query(`
      DROP TRIGGER IF EXISTS faculty_group_limit_trigger ON evaluation_groups
    `);
    await client.query(`
      CREATE TRIGGER faculty_group_limit_trigger
      BEFORE INSERT ON evaluation_groups
      FOR EACH ROW EXECUTE FUNCTION check_faculty_group_limit()
    `);
    console.log('✓  faculty_group_limit_trigger created');

    // ── 4. Trigger: max 4 members per group for 3rd/4th year projects ─────────
    await client.query(`
      CREATE OR REPLACE FUNCTION check_group_size_limit()
      RETURNS trigger AS $$
      DECLARE v_year INT;
      BEGIN
        SELECT COALESCE(u.grad_year, 0) INTO v_year
        FROM   projects p
        LEFT   JOIN users u ON u.id = p.lead_author_id
        WHERE  p.id = NEW.project_id;

        IF v_year >= 3 THEN
          IF (
            SELECT COUNT(*)
            FROM   group_project_emails
            WHERE  project_id = NEW.project_id
          ) >= 4 THEN
            RAISE EXCEPTION 'Group cannot have more than 4 members';
          END IF;
        END IF;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql
    `);

    await client.query(`
      DROP TRIGGER IF EXISTS group_size_limit_trigger ON group_project_emails
    `);
    await client.query(`
      CREATE TRIGGER group_size_limit_trigger
      BEFORE INSERT ON group_project_emails
      FOR EACH ROW EXECUTE FUNCTION check_group_size_limit()
    `);
    console.log('✓  group_size_limit_trigger created');

    await client.query('COMMIT');
    console.log('\n✅ migrate_v13 completed — faculty profile columns, faculty_departments, and triggers applied.');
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
