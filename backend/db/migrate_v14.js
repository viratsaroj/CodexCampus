/**
 * migrate_v14.js — Cookie-consent tracking + legal audit columns on users.
 *
 * Changes applied:
 *   1. New columns on `users` table (all guarded with ADD COLUMN IF NOT EXISTS):
 *      - cookie_consent     BOOLEAN      DEFAULT NULL
 *          NULL = signed up before this feature existed (treat as unknown).
 *      - cookie_consent_at  TIMESTAMPTZ  DEFAULT NULL
 *      - terms_accepted_at  TIMESTAMPTZ  DEFAULT NULL
 *      - terms_version      VARCHAR(20)  DEFAULT NULL
 *
 *   2. Guard re-run: re-applies migrate_v13 columns so this file is safe
 *      to run on a DB that somehow missed v13.
 *
 *   3. Recreates the two enforcement triggers from v13 (idempotent via
 *      CREATE OR REPLACE FUNCTION + DROP TRIGGER IF EXISTS).
 *
 * Safe to run multiple times — all DDL uses IF NOT EXISTS / DROP … IF EXISTS.
 * Run with:  node backend/db/migrate_v14.js
 */

require('dotenv').config();
const { pool } = require('./index');

const migrate = async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // ── 0. Migrations tracking table ────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS _migrations (
        key    VARCHAR(100) PRIMARY KEY,
        ran_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
      )
    `);

    // ── 1. Cookie-consent + legal audit columns ──────────────────────────────
    await client.query(`
      ALTER TABLE users
        ADD COLUMN IF NOT EXISTS cookie_consent     BOOLEAN      DEFAULT NULL,
        ADD COLUMN IF NOT EXISTS cookie_consent_at  TIMESTAMPTZ  DEFAULT NULL,
        ADD COLUMN IF NOT EXISTS terms_accepted_at  TIMESTAMPTZ  DEFAULT NULL,
        ADD COLUMN IF NOT EXISTS terms_version      VARCHAR(20)  DEFAULT NULL
    `);
    console.log('✓  cookie_consent / legal audit columns added (or already existed)');

    // ── 2. Guard: v13 columns (re-run safe) ──────────────────────────────────
    await client.query(`
      ALTER TABLE users
        ADD COLUMN IF NOT EXISTS qualifications    TEXT,
        ADD COLUMN IF NOT EXISTS specialisations   TEXT,
        ADD COLUMN IF NOT EXISTS faculty_bio       TEXT,
        ADD COLUMN IF NOT EXISTS office_hours      TEXT,
        ADD COLUMN IF NOT EXISTS linkedin_url      VARCHAR(300),
        ADD COLUMN IF NOT EXISTS email_type        VARCHAR(20)  DEFAULT 'institutional',
        ADD COLUMN IF NOT EXISTS is_verified       BOOLEAN      DEFAULT false,
        ADD COLUMN IF NOT EXISTS verification_type VARCHAR(10)
    `);
    console.log('✓  v13 guard columns confirmed (or already existed)');

    // ── 3. faculty_departments table ─────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS faculty_departments (
        faculty_id   INTEGER       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        department   VARCHAR(200)  NOT NULL,
        college_name VARCHAR(200)  NOT NULL,
        PRIMARY KEY (faculty_id, department, college_name)
      )
    `);
    console.log('✓  faculty_departments table confirmed (or already existed)');

    // ── 4. Triggers (idempotent) ─────────────────────────────────────────────
    await client.query(`
      CREATE OR REPLACE FUNCTION check_faculty_group_limit()
      RETURNS trigger AS $$
      BEGIN
        IF NEW.grad_year >= 3 THEN
          IF (SELECT COUNT(*) FROM evaluation_groups
              WHERE faculty_id = NEW.faculty_id AND deleted_at IS NULL AND grad_year >= 3) >= 3 THEN
            RAISE EXCEPTION 'Faculty can handle maximum 3 active groups for 3rd/4th year';
          END IF;
        END IF;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql
    `);
    await client.query(`DROP TRIGGER IF EXISTS faculty_group_limit_trigger ON evaluation_groups`);
    await client.query(`
      CREATE TRIGGER faculty_group_limit_trigger
        BEFORE INSERT ON evaluation_groups
        FOR EACH ROW EXECUTE FUNCTION check_faculty_group_limit()
    `);

    await client.query(`
      CREATE OR REPLACE FUNCTION check_group_size_limit()
      RETURNS trigger AS $$
      DECLARE v_year INT;
      BEGIN
        SELECT COALESCE(u.grad_year, 0) INTO v_year
        FROM projects p LEFT JOIN users u ON u.id = p.lead_author_id
        WHERE p.id = NEW.project_id;
        IF v_year >= 3 THEN
          IF (SELECT COUNT(*) FROM group_project_emails WHERE project_id = NEW.project_id) >= 4 THEN
            RAISE EXCEPTION 'Group cannot have more than 4 members';
          END IF;
        END IF;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql
    `);
    await client.query(`DROP TRIGGER IF EXISTS group_size_limit_trigger ON group_project_emails`);
    await client.query(`
      CREATE TRIGGER group_size_limit_trigger
        BEFORE INSERT ON group_project_emails
        FOR EACH ROW EXECUTE FUNCTION check_group_size_limit()
    `);
    console.log('✓  enforcement triggers confirmed');

    // ── 5. Record migration ──────────────────────────────────────────────────
    await client.query(`
      INSERT INTO _migrations (key)
      VALUES ('migrate_v14_legal_consent')
      ON CONFLICT (key) DO NOTHING
    `);

    await client.query('COMMIT');
    console.log('\n✅ migrate_v14 completed — cookie_consent + legal audit columns applied.');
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
