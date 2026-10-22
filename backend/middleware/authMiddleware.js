const jwt = require('jsonwebtoken');
const db = require('../db');

const requireAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  // Accept token from either the Authorization header (legacy localStorage path)
  // or the HttpOnly cookie (new secure path).  Header takes precedence so that
  // existing API calls keep working without any changes.
  let token = null;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.split(' ')[1];
  } else if (req.cookies && req.cookies.cc_token) {
    token = req.cookies.cc_token;
  }

  if (!token) {
    return res.status(401).json({ error: 'Unauthorized: No token provided' });
  }

  // Verify JWT first — if this throws, reject immediately.
  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch (err) {
    console.error('JWT Error:', err);
    return res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }

  req.user = decoded; // Contains userId, role, email

  // Attach college_name for all roles so route handlers can enforce
  // college-scoped visibility without an extra SELECT each time.
  // This is non-fatal — if the DB lookup fails, routes fall back to their
  // own college resolution (e.g. GET /api/projects does its own SELECT).
  try {
    const { rows } = await db.query(
      'SELECT college_name FROM users WHERE id = $1',
      [decoded.userId]
    );
    req.user.college_name = rows[0]?.college_name ?? null;
  } catch (dbErr) {
    console.error('authMiddleware: college_name lookup failed (non-fatal):', dbErr.message);
    req.user.college_name = null;
  }

  next();
};

module.exports = { requireAuth };
