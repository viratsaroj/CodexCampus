const jwt = require('jsonwebtoken');

const requireAuth = (req, res, next) => {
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

  // Verify JWT and set req.user — contains userId, role, email,
  // college_name, branch, grad_year (embedded at login time).
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch (err) {
    console.error('JWT Error:', err);
    return res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }

  next();
};

module.exports = { requireAuth };
