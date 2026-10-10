const jwt = require('jsonwebtoken');
const db = require('../db');

const requireAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: No token provided' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret', { algorithms: ['HS256'] });
    req.user = decoded; // Contains userId, role, email

    // For faculty and superadmin, attach college_name so route handlers don't
    // need a second SELECT just to check college membership.
    if (decoded.role === 'faculty' || decoded.role === 'superadmin') {
      const { rows } = await db.query(
        'SELECT college_name FROM users WHERE id = $1',
        [decoded.userId]
      );
      req.user.college_name = rows[0]?.college_name ?? null;
    }

    next();
  } catch (err) {
    console.error('JWT Error:', err);
    return res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
};

module.exports = { requireAuth };
