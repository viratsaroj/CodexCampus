const { Pool } = require('pg');
require('dotenv').config();

// Parse DATABASE_URL manually so that:
//  1. Percent-encoded password chars are properly decoded.
//  2. SSL cert verification is skipped (Supabase pooler uses self-signed cert).
function buildPoolConfig() {
  const rawUrl = process.env.DATABASE_URL || '';
  if (!rawUrl) return {};
  try {
    const parsed = new URL(rawUrl.replace(/^postgresql:\/\//, 'postgres://'));
    return {
      host:     parsed.hostname,
      port:     parseInt(parsed.port, 10) || 5432,
      database: parsed.pathname.replace(/^\//, ''),
      user:     decodeURIComponent(parsed.username),
      password: decodeURIComponent(parsed.password),
      ssl:      { rejectUnauthorized: false },
    };
  } catch {
    // Fallback: use connectionString as-is (local dev without sslmode)
    return { connectionString: rawUrl };
  }
}

const pool = new Pool(buildPoolConfig());

pool.on('error', (err) => {
  console.error('Unexpected error on idle client (non-fatal — pool will recover):', err.message);
});

module.exports = {
  query: (text, params) => pool.query(text, params),
  pool,
};
