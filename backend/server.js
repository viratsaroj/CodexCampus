require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const cookieParser = require('cookie-parser');

// ── Startup guards — fail fast if critical env vars are missing ──────────────
if (!process.env.JWT_SECRET) {
  console.error('FATAL: JWT_SECRET environment variable is not set. Refusing to start.');
  process.exit(1);
}
if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_KEY) {
  console.warn('[CodexCampus] WARNING: SUPABASE_URL or SUPABASE_SERVICE_KEY missing — file uploads will fail');
}

const app = express();
const PORT = process.env.PORT || 5000;

// Trust the first proxy hop (required on Render/Heroku/etc.)
// Without this, express-rate-limit throws ERR_ERL_UNEXPECTED_X_FORWARDED_FOR
app.set('trust proxy', 1);

// Security Middlewares
app.use(helmet());

// CORS — restrict to frontend origin in production
// Always include the blog subdomain so it can call /api/users/me to check auth state.
const allowedOrigins = process.env.FRONTEND_URL
  ? [
      process.env.FRONTEND_URL.trim().replace(/\/$/, ''),
      'https://blog.codexcampus.com',
    ]
  : ['http://localhost:5173', 'http://localhost:3000', 'http://localhost:4321'];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);

    const normalizedOrigin = origin.trim().replace(/\/$/, '');

    if (allowedOrigins.includes(normalizedOrigin)) {
      return callback(null, true);
    }

    callback(new Error(`CORS: origin '${origin}' not allowed`));
  },
  credentials: true,
}));

app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// Global Rate Limiter: 500 requests per 15 minutes per IP.
// Raised from 150 — sensitive endpoints (send-otp, login, forgot-password) have their
// own tight per-route limiters, so the global limit only needs to block true floods.
// Students on shared college Wi-Fi all share one IP; 150 was too low for normal use.
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  message: { error: 'Too many requests from this IP, please try again after 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(globalLimiter);

// OTP send limiter: 30 per hour per IP.
// Students on shared college Wi-Fi (NAT) all share one IP, so this must be
// high enough for a realistic number of concurrent sign-ups.
const otpLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 30,
  message: { error: 'Too many OTP requests from this network, please try again after an hour.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Login limiter: 40 per hour per IP (covers multiple students on same Wi-Fi).
const loginLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 40,
  message: { error: 'Too many login attempts, please try again after an hour.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Forgot/reset password limiter: 20 per hour per IP.
const forgotLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 20,
  message: { error: 'Too many password reset attempts, please try again after an hour.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Check-email limiter: 60 per hour per IP — fires once per signup attempt.
const checkEmailLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 60,
  message: { error: 'Too many requests. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Admin Limiter: 300 per 15 min per IP — single trusted superadmin user
const adminLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  message: { error: 'Too many admin requests. Please slow down.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Basic Health Check Route
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok', message: 'CodexCampus API is running securely.' });
});

// DB Keep-Alive ping — public, no auth, used by UptimeRobot to prevent Supabase pause
const db = require('./db');
app.get('/api/ping', async (req, res) => {
  try {
    await db.query('SELECT 1');
    res.status(200).json({ db: 'ok' });
  } catch {
    res.status(200).json({ db: 'unreachable' });
  }
});

// Public stats — no auth required, used by homepage
app.get('/api/stats', async (req, res) => {
  try {
    const [proj, students, colleges] = await Promise.all([
      db.query("SELECT COUNT(*) FROM projects WHERE post_type = 'project'"),
      db.query("SELECT COUNT(*) FROM users WHERE role = 'student'"),
      db.query("SELECT COUNT(DISTINCT college_name) FROM users WHERE college_name IS NOT NULL AND college_name != ''"),
    ]);
    res.status(200).json({
      total_projects: parseInt(proj.rows[0].count, 10),
      total_students: parseInt(students.rows[0].count, 10),
      total_colleges: parseInt(colleges.rows[0].count, 10),
    });
  } catch (err) {
    console.error('Stats error:', err);
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

// Routes
const authRoutes       = require('./routes/auth');
const projectRoutes    = require('./routes/projects');
const userRoutes       = require('./routes/users');
const adminRoutes      = require('./routes/admin');
const { router: evaluationRoutes, marksRouter } = require('./routes/evaluations');

// Apply limiters only to the specific endpoints that need them.
// Do NOT apply a single limiter to all of /api/auth — that causes every signup
// step (check-email + send-otp + register) to share one tiny budget, which
// breaks students on shared college Wi-Fi where many IPs are NATted to one.
app.use('/api/auth/check-email',    checkEmailLimiter);
app.use('/api/auth/send-otp',       otpLimiter);
app.use('/api/auth/login',          loginLimiter);
app.use('/api/auth/forgot-password', forgotLimiter);
app.use('/api/auth/reset-password',  forgotLimiter);
app.use('/api/auth', authRoutes);
app.use('/api/projects', marksRouter);   // marks + claim endpoints on /api/projects/:id/*
app.use('/api/projects', projectRoutes);
app.use('/api/evaluations', evaluationRoutes);
app.use('/api/users', userRoutes);
app.use('/api/admin', adminLimiter, adminRoutes);

// ─────────────────────────────────────────────────────────────────────────────
// Free-Tier Automation — in-process scheduled jobs (no paid services)
// All intervals are wrapped in try/catch so one failure cannot crash others.
// ─────────────────────────────────────────────────────────────────────────────
const startAutomation = () => {
  // 1. OTP sweep — purge expired OTPs every 30 minutes
  setInterval(async () => {
    try {
      const { rowCount } = await db.query('DELETE FROM otps WHERE expires_at < NOW()');
      if (rowCount > 0) console.log(`[auto] Purged ${rowCount} expired OTP(s) at ${new Date().toISOString()}`);
    } catch (err) { console.error('[auto] OTP cleanup error:', err.message); }
  }, 30 * 60 * 1000);

  // 2. Post expiry — archive announcement/notice/hackathon posts past their expires_at every 6 hours
  setInterval(async () => {
    try {
      const { rowCount } = await db.query(`
        UPDATE projects SET status = 'Archived'
        WHERE post_type IN ('announcement', 'notice', 'hackathon')
          AND expires_at IS NOT NULL
          AND expires_at < NOW()
          AND status != 'Archived'
      `);
      if (rowCount > 0) console.log(`[auto] Archived ${rowCount} expired post(s) at ${new Date().toISOString()}`);
    } catch (err) { console.error('[auto] Post expiry error:', err.message); }
  }, 6 * 60 * 60 * 1000);

  // 3. Stale requests — auto-expire pending college/faculty requests older than 30 days
  setInterval(async () => {
    try {
      const [cr, fr] = await Promise.all([
        db.query(`UPDATE college_requests SET status = 'auto_expired' WHERE status = 'pending' AND created_at < NOW() - INTERVAL '30 days'`),
        db.query(`UPDATE faculty_requests  SET status = 'auto_expired' WHERE status = 'pending' AND created_at < NOW() - INTERVAL '30 days'`),
      ]);
      const total = (cr.rowCount || 0) + (fr.rowCount || 0);
      if (total > 0) console.log(`[auto] Auto-expired ${total} stale request(s) at ${new Date().toISOString()}`);
    } catch (err) { console.error('[auto] Stale request cleanup error:', err.message); }
  }, 24 * 60 * 60 * 1000);

  // 4. DB keepalive — prevent Supabase connection pool idle timeout every 4 minutes
  setInterval(async () => {
    try { await db.query('SELECT 1'); }
    catch (err) { console.error('[auto] DB keepalive error:', err.message); }
  }, 4 * 60 * 1000);

  console.log('[auto] Automation jobs started (OTP cleanup, post expiry, stale requests, DB keepalive)');
};

// ─────────────────────────────────────────────────────────────────────────────
// One-time startup migration: cookie_consent + legal audit columns (migrate_v14).
// Runs once per deploy (guarded by a DB flag so it never fires twice).
// ─────────────────────────────────────────────────────────────────────────────
const runMigrateV14Once = async () => {
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS _migrations (
        key    VARCHAR(100) PRIMARY KEY,
        ran_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
      )
    `);

    const { rows } = await db.query(
      "SELECT 1 FROM _migrations WHERE key = 'migrate_v14_legal_consent'"
    );
    if (rows.length > 0) {
      console.log('[startup] migrate_v14 already applied — skipping');
      return;
    }

    await db.query(`
      ALTER TABLE users
        ADD COLUMN IF NOT EXISTS cookie_consent     BOOLEAN      DEFAULT NULL,
        ADD COLUMN IF NOT EXISTS cookie_consent_at  TIMESTAMPTZ  DEFAULT NULL,
        ADD COLUMN IF NOT EXISTS terms_accepted_at  TIMESTAMPTZ  DEFAULT NULL,
        ADD COLUMN IF NOT EXISTS terms_version      VARCHAR(20)  DEFAULT NULL
    `);

    await db.query(`
      INSERT INTO _migrations (key)
      VALUES ('migrate_v14_legal_consent')
      ON CONFLICT (key) DO NOTHING
    `);
    console.log('[startup] migrate_v14 applied — cookie_consent + legal audit columns added');
  } catch (err) {
    console.error('[startup] migrate_v14 error (non-fatal):', err.message);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// One-time startup migration: faculty profile columns, faculty_departments,
// and group/member-limit triggers (migrate_v13).
// Runs once per deploy (guarded by a DB flag so it never fires twice).
// ─────────────────────────────────────────────────────────────────────────────
const runMigrateV13Once = async () => {
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS _migrations (
        key    VARCHAR(100) PRIMARY KEY,
        ran_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
      )
    `);

    const { rows } = await db.query(
      "SELECT 1 FROM _migrations WHERE key = 'migrate_v13'"
    );
    if (rows.length > 0) {
      console.log('[startup] migrate_v13 already applied — skipping');
      return;
    }

    // ── 1. New columns on users ──────────────────────────────────────────────
    await db.query(`
      ALTER TABLE users ADD COLUMN IF NOT EXISTS qualifications    TEXT;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS specialisations   TEXT;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS faculty_bio       TEXT;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS office_hours      TEXT;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS linkedin_url      VARCHAR(300);
      ALTER TABLE users ADD COLUMN IF NOT EXISTS email_type        VARCHAR(20)  DEFAULT 'institutional';
      ALTER TABLE users ADD COLUMN IF NOT EXISTS is_verified       BOOLEAN      DEFAULT false;
      ALTER TABLE users ADD COLUMN IF NOT EXISTS verification_type VARCHAR(10);
    `);

    // ── 2. faculty_departments table ─────────────────────────────────────────
    await db.query(`
      CREATE TABLE IF NOT EXISTS faculty_departments (
        faculty_id   INTEGER       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        department   VARCHAR(200)  NOT NULL,
        college_name VARCHAR(200)  NOT NULL,
        PRIMARY KEY (faculty_id, department, college_name)
      )
    `);

    // ── 3. Trigger: max 3 active groups per faculty for 3rd/4th year ─────────
    await db.query(`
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
    await db.query(`DROP TRIGGER IF EXISTS faculty_group_limit_trigger ON evaluation_groups`);
    await db.query(`
      CREATE TRIGGER faculty_group_limit_trigger
      BEFORE INSERT ON evaluation_groups
      FOR EACH ROW EXECUTE FUNCTION check_faculty_group_limit()
    `);

    // ── 4. Trigger: max 4 members per group for 3rd/4th year projects ─────────
    await db.query(`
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
    await db.query(`DROP TRIGGER IF EXISTS group_size_limit_trigger ON group_project_emails`);
    await db.query(`
      CREATE TRIGGER group_size_limit_trigger
      BEFORE INSERT ON group_project_emails
      FOR EACH ROW EXECUTE FUNCTION check_group_size_limit()
    `);

    await db.query("INSERT INTO _migrations (key) VALUES ('migrate_v13')");
    console.log('[startup] migrate_v13 applied — faculty columns, faculty_departments, and triggers created');
  } catch (err) {
    // Non-fatal — log and continue so the server still starts
    console.error('[startup] migrate_v13 error (non-fatal):', err.message);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// One-time startup migration: deduplicate & normalise tech_stacks table.
// Runs once per deploy (guarded by a DB flag so it never fires twice).
// ─────────────────────────────────────────────────────────────────────────────
const runTechStackCleanupOnce = async () => {
  const { normalizeTech } = require('./utils/techNormalizer');
  try {
    // Create a lightweight migrations tracking table if it doesn't exist yet
    await db.query(`
      CREATE TABLE IF NOT EXISTS _migrations (
        key VARCHAR(100) PRIMARY KEY,
        ran_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    // Skip if already ran
    const { rows } = await db.query(
      "SELECT 1 FROM _migrations WHERE key = 'tech_stacks_dedup_v1'"
    );
    if (rows.length > 0) {
      console.log('[startup] tech_stacks dedup already applied — skipping');
      return;
    }

    // Fetch all rows ordered so lowest id (the one we keep) comes first
    const { rows: techRows } = await db.query(
      'SELECT id, name, project_id FROM tech_stacks ORDER BY project_id, id ASC'
    );

    const seen = {};    // seen[project_id][canonicalName] = kept_id
    const toDelete = [];

    for (const row of techRows) {
      const canonical = normalizeTech(row.name);
      if (!canonical) { toDelete.push(row.id); continue; }
      if (!seen[row.project_id]) seen[row.project_id] = {};
      if (seen[row.project_id][canonical] === undefined) {
        seen[row.project_id][canonical] = row.id;
        // Also correct the stored name if it wasn't already canonical
        if (row.name !== canonical) {
          await db.query('UPDATE tech_stacks SET name = $1 WHERE id = $2', [canonical, row.id]);
        }
      } else {
        toDelete.push(row.id);
      }
    }

    if (toDelete.length > 0) {
      await db.query('DELETE FROM tech_stacks WHERE id = ANY($1::int[])', [toDelete]);
      console.log(`[startup] tech_stacks dedup: removed ${toDelete.length} duplicate/blank row(s)`);
    } else {
      console.log('[startup] tech_stacks dedup: table was already clean');
    }

    // Mark as done so this never runs again
    await db.query("INSERT INTO _migrations (key) VALUES ('tech_stacks_dedup_v1')");
    console.log('[startup] tech_stacks dedup migration recorded');
  } catch (err) {
    // Non-fatal — log and continue so the server still starts
    console.error('[startup] tech_stacks dedup error (non-fatal):', err.message);
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// One-time startup migration: widen otps.otp column from VARCHAR(10) to
// VARCHAR(60) so bcrypt hashes (60 chars) fit without a DB error.
// ─────────────────────────────────────────────────────────────────────────────
const runMigrateOtpColumnOnce = async () => {
  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS _migrations (
        key    VARCHAR(100) PRIMARY KEY,
        ran_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
      )
    `);
    const { rows } = await db.query(
      "SELECT 1 FROM _migrations WHERE key = 'otp_column_widen_v1'"
    );
    if (rows.length > 0) {
      console.log('[startup] otp_column_widen already applied — skipping');
      return;
    }
    await db.query(`ALTER TABLE otps ALTER COLUMN otp TYPE VARCHAR(60)`);
    await db.query(
      "INSERT INTO _migrations (key) VALUES ('otp_column_widen_v1') ON CONFLICT (key) DO NOTHING"
    );
    console.log('[startup] otp_column_widen applied — otps.otp widened to VARCHAR(60)');
  } catch (err) {
    console.error('[startup] otp_column_widen error (non-fatal):', err.message);
  }
};

// Start Server
if (require.main === module) {
  // Run critical migrations BEFORE accepting any traffic so the DB schema is
  // correct from the very first request (avoids VARCHAR(10) errors on cold start).
  runMigrateOtpColumnOnce().then(() => {
    runMigrateV13Once();
    runMigrateV14Once();
    runTechStackCleanupOnce();
    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
      startAutomation();
    });
  }).catch((err) => {
    console.error('[startup] Critical migration failed:', err.message);
    // Start anyway — non-fatal, server should still work for other routes
    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
      startAutomation();
    });
  });
}

module.exports = app;
