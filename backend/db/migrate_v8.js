/**
 * migrate_v8.js — CodexCampus schema migration
 *
 * Adds SuperAdmin post-type system, applications inbox, acknowledgements,
 * IdeaVault, and free-tier automation support columns.
 *
 * Changes:
 *  1. projects.post_type          — discriminator column ('project' default)
 *  2. projects.expires_at         — optional expiry for announcements/notices/hackathons
 *  3. admin_applications table    — applicant submissions for HQ/Hackathon/ProblemStmt posts
 *  4. post_acknowledgements table — read-tracking for Announcement/Notice posts
 *  5. idea_vault table            — private superadmin ideas/plans (never public)
 *  6. Indexes on all new columns
 *
 * Safe to run multiple times — uses ADD COLUMN IF NOT EXISTS and CREATE TABLE IF NOT EXISTS.
 *
 * Run with:  node backend/db/migrate_v8.js
 */

require('dotenv').config();
const { pool } = require('./index');

const migrate = async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // ── 1. post_type column on projects ──────────────────────────────────────
    await client.query(`
      ALTER TABLE projects
        ADD COLUMN IF NOT EXISTS post_type VARCHAR(30) NOT NULL DEFAULT 'project';
    `);
    console.log('✓  post_type column added to projects');

    // Back-fill: existing HQ posts get 'hq_post', everything else 'project'
    await client.query(`
      UPDATE projects SET post_type = 'hq_post'
        WHERE is_hq_post = TRUE AND post_type = 'project';
    `);
    console.log('✓  existing hq_post rows back-filled');

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_projects_post_type ON projects(post_type);
    `);

    // ── 2. expires_at column on projects ─────────────────────────────────────
    await client.query(`
      ALTER TABLE projects
        ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ DEFAULT NULL;
    `);
    console.log('✓  expires_at column added to projects');

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_projects_expires_at ON projects(expires_at)
        WHERE expires_at IS NOT NULL;
    `);

    // ── 3. admin_applications table ───────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS admin_applications (
        id               SERIAL PRIMARY KEY,
        post_id          INT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        post_type        VARCHAR(30) NOT NULL,
        applicant_name   VARCHAR(200) NOT NULL,
        applicant_email  VARCHAR(200) NOT NULL,
        applicant_mobile VARCHAR(20),
        current_year     VARCHAR(20),
        college_name     VARCHAR(200),
        linkedin_url     VARCHAR(500),
        github_url       VARCHAR(500),
        resume_link      VARCHAR(500),
        message          TEXT,
        status           VARCHAR(20) NOT NULL DEFAULT 'pending'
                           CHECK (status IN ('pending','reviewed','accepted','rejected')),
        admin_note       TEXT,
        created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        -- prevent duplicate applications from the same email per post
        UNIQUE (post_id, applicant_email)
      );
    `);
    console.log('✓  admin_applications table created');

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_admin_apps_post_id   ON admin_applications(post_id);
      CREATE INDEX IF NOT EXISTS idx_admin_apps_post_type ON admin_applications(post_type);
      CREATE INDEX IF NOT EXISTS idx_admin_apps_status    ON admin_applications(status);
    `);

    // ── 4. post_acknowledgements table ────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS post_acknowledgements (
        post_id         INT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        user_id         INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        acknowledged_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (post_id, user_id)
      );
    `);
    console.log('✓  post_acknowledgements table created');

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_post_acks_post_id ON post_acknowledgements(post_id);
      CREATE INDEX IF NOT EXISTS idx_post_acks_user_id ON post_acknowledgements(user_id);
    `);

    // ── 5. idea_vault table ───────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS idea_vault (
        id              SERIAL PRIMARY KEY,
        title           VARCHAR(300) NOT NULL,
        description     TEXT,
        category        VARCHAR(100),
        priority        VARCHAR(20) NOT NULL DEFAULT 'medium'
                          CHECK (priority IN ('low','medium','high','critical')),
        status          VARCHAR(30) NOT NULL DEFAULT 'idea'
                          CHECK (status IN ('idea','planned','in_progress','shipped','archived','publish_requested')),
        tags            TEXT,
        notes           TEXT,
        target_release  VARCHAR(100),
        created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    console.log('✓  idea_vault table created');

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_idea_vault_status   ON idea_vault(status);
      CREATE INDEX IF NOT EXISTS idx_idea_vault_priority ON idea_vault(priority);
    `);

    await client.query('COMMIT');
    console.log('\n✅ migrate_v8 completed successfully.');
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
