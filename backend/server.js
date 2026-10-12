require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

// ── Startup guards — fail fast if critical env vars are missing ──────────────
if (!process.env.JWT_SECRET) {
  console.error('FATAL: JWT_SECRET environment variable is not set. Refusing to start.');
  process.exit(1);
}

const app = express();
const PORT = process.env.PORT || 5000;

// Security Middlewares
app.use(helmet());

// CORS — restrict to frontend origin in production
const allowedOrigins = process.env.FRONTEND_URL
  ? [process.env.FRONTEND_URL.trim().replace(/\/$/, '')]
  : ['http://localhost:5173', 'http://localhost:3000'];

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

// Global Rate Limiter: 150 requests per 15 minutes per IP
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 150,
  message: { error: 'Too many requests from this IP, please try again after 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(globalLimiter);

// Auth Specific Limiter: 10 requests per hour per IP (for OTPs)
const authLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: { error: 'Too many authentication attempts, please try again after an hour.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Department Code Limiter: 5 attempts per hour per IP
// Prevents brute-force guessing of department codes
const codeLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: { error: 'Too many code validation attempts. Please try again after an hour.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Check-email Limiter: 20 per hour per IP — prevents user enumeration
const checkEmailLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 20,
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

// Routes
const authRoutes       = require('./routes/auth');
const projectRoutes    = require('./routes/projects');
const userRoutes       = require('./routes/users');
const adminRoutes      = require('./routes/admin');
const { router: evaluationRoutes, marksRouter } = require('./routes/evaluations');

app.use('/api/auth/check-email', checkEmailLimiter);
app.use('/api/auth', authLimiter, authRoutes);
// Extra tight limit specifically on send-otp when used for dept code validation
app.use('/api/auth/send-otp', codeLimiter);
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

// Start Server
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
    startAutomation();
    runTechStackCleanupOnce();
  });
}

module.exports = app;
