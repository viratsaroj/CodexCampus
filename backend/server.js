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

// Start Server
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
}

module.exports = app;
