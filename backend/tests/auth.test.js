/**
 * CodexCampus — Auth Route Unit Tests
 *
 * Strategy: mock the DB (db/index.js) and email utility (utils/email.js) so
 * the suite runs entirely offline (no Postgres, no SMTP, no Resend API).
 * Every route-level behavior is exercised: input validation, happy paths,
 * error branches, rate headers, security guards, and edge cases.
 */

// Set required env vars BEFORE loading any module that reads them at import time.
process.env.JWT_SECRET     = process.env.JWT_SECRET     || 'test_jwt_secret_for_jest_only';
process.env.RESEND_API_KEY = process.env.RESEND_API_KEY || 're_test_placeholder';

// ── Mocks ──────────────────────────────────────────────────────────────────────

// Mock the database — returns configurable results without a real Postgres connection
jest.mock('../db', () => {
  const mockQuery = jest.fn();
  return { query: mockQuery, pool: { end: jest.fn().mockResolvedValue(undefined) } };
});

// Mock the email utility — prevents real network calls
jest.mock('../utils/email', () => ({
  sendOTP:                          jest.fn().mockResolvedValue({ success: true }),
  sendCollegeRequestNotification:   jest.fn().mockResolvedValue({ success: true }),
  sendCollegeApprovedNotification:  jest.fn().mockResolvedValue({ success: true }),
  sendFacultyCodeRequestNotification: jest.fn().mockResolvedValue({ success: true }),
  sendFacultyCodeIssuedEmail:       jest.fn().mockResolvedValue({ success: true }),
  sendContactEmail:                 jest.fn().mockResolvedValue({ success: true }),
}));

const request = require('supertest');
const app     = require('../server');
const db      = require('../db');
const { sendOTP, sendContactEmail } = require('../utils/email');

// Helper: make db.query return specific row-sets in sequence.
// Each call to db.query() pops the next result from the queue.
function mockDbSequence(...results) {
  let idx = 0;
  db.query.mockImplementation(() => {
    const result = results[idx] ?? { rows: [], rowCount: 0 };
    idx++;
    return Promise.resolve(result);
  });
}

// Helper: make all db.query calls return the same result
function mockDbAlways(result) {
  db.query.mockResolvedValue(result);
}

// Helper: make db.query reject (simulate a DB error)
function mockDbError(message = 'DB error') {
  db.query.mockRejectedValue(new Error(message));
}

afterAll(async () => {
  await db.pool.end();
});

beforeEach(() => {
  jest.clearAllMocks();
});

// ═══════════════════════════════════════════════════════════════════════════════
// /api/auth/send-otp
// ═══════════════════════════════════════════════════════════════════════════════
describe('POST /api/auth/send-otp', () => {
  it('returns 400 when email is missing', async () => {
    const res = await request(app).post('/api/auth/send-otp').send({});
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/email is required/i);
  });

  it('returns 400 when email is an object (NoSQL injection guard)', async () => {
    const res = await request(app).post('/api/auth/send-otp').send({ email: { $gt: '' } });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/email is required/i);
  });

  it('returns 400 when email has no @ sign', async () => {
    // For a non-string we get "Email is required"; for a malformed string "Invalid email"
    const res = await request(app).post('/api/auth/send-otp').send({ email: 'notanemail' });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/invalid email/i);
  });

  it('returns 400 for a disposable email domain', async () => {
    // saRows = [] (not superadmin), no DB needed beyond that check
    mockDbSequence({ rows: [] });
    const res = await request(app).post('/api/auth/send-otp').send({ email: 'x@mailinator.com' });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/disposable/i);
  });

  it('returns 403 with DOMAIN_NOT_REGISTERED for unknown institutional domain', async () => {
    // saRows = [], institutions lookup = []
    mockDbSequence({ rows: [] }, { rows: [] });
    const res = await request(app).post('/api/auth/send-otp').send({ email: 'student@unknowncollege.xyz' });
    expect(res.statusCode).toBe(403);
    expect(res.body.error).toBe('DOMAIN_NOT_REGISTERED');
  });

  it('sends OTP for a known institutional domain (.edu.in)', async () => {
    // saRows = []  — the OTP route does NOT look up the institution for auto-approved domains;
    // it just falls through to the OTP generation (DELETE + INSERT + sendOTP).
    mockDbSequence(
      { rows: [] },            // superadmin check
      { rows: [], rowCount: 1 }, // DELETE expired OTPs
      { rows: [], rowCount: 1 }, // INSERT new OTP
    );
    sendOTP.mockResolvedValueOnce({ success: true });

    const res = await request(app).post('/api/auth/send-otp').send({ email: 'student@rkgit.edu.in' });
    expect(res.statusCode).toBe(200);
    expect(res.body.message).toMatch(/otp sent/i);
    expect(sendOTP).toHaveBeenCalledTimes(1);
  });

  it('sends OTP for a personal email (gmail)', async () => {
    // Personal emails are allowed — they skip domain validation.
    mockDbSequence(
      { rows: [] },            // superadmin check
      { rows: [], rowCount: 1 }, // DELETE expired OTPs
      { rows: [], rowCount: 1 }, // INSERT new OTP
    );
    sendOTP.mockResolvedValueOnce({ success: true });

    const res = await request(app).post('/api/auth/send-otp').send({ email: 'user@gmail.com' });
    expect(res.statusCode).toBe(200);
    expect(res.body.message).toMatch(/otp sent/i);
  });

  it('returns 400 when faculty departmentCode is invalid', async () => {
    // saRows = [], institution code lookup = []
    mockDbSequence(
      { rows: [] },  // superadmin check
      { rows: [] },  // department code check
    );
    const res = await request(app).post('/api/auth/send-otp').send({ email: 'prof@college.edu', departmentCode: 'INVALID' });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/invalid department code/i);
  });

  it('returns 500 when sendOTP email utility fails', async () => {
    mockDbSequence(
      { rows: [] },              // superadmin check
      { rows: [], rowCount: 1 }, // DELETE expired OTPs
      { rows: [], rowCount: 1 }, // INSERT new OTP
    );
    sendOTP.mockResolvedValueOnce({ success: false });

    const res = await request(app).post('/api/auth/send-otp').send({ email: 'student@rkgit.edu.in' });
    expect(res.statusCode).toBe(500);
    expect(res.body.error).toMatch(/failed to send otp/i);
  });

  it('returns 500 when database throws', async () => {
    mockDbError('connection refused');
    const res = await request(app).post('/api/auth/send-otp').send({ email: 'student@rkgit.edu.in' });
    expect(res.statusCode).toBe(500);
    expect(res.body.error).toBeDefined();
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// /api/auth/check-email
// ═══════════════════════════════════════════════════════════════════════════════
describe('POST /api/auth/check-email', () => {
  it('returns 400 when email is missing', async () => {
    const res = await request(app).post('/api/auth/check-email').send({});
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/email is required/i);
  });

  it('returns exists:false for an unregistered email', async () => {
    mockDbAlways({ rows: [] });
    const res = await request(app).post('/api/auth/check-email').send({ email: 'new@college.edu' });
    expect(res.statusCode).toBe(200);
    expect(res.body.exists).toBe(false);
  });

  it('returns exists:true for an already-registered email', async () => {
    mockDbAlways({ rows: [{ id: 1 }] });
    const res = await request(app).post('/api/auth/check-email').send({ email: 'existing@college.edu' });
    expect(res.statusCode).toBe(200);
    expect(res.body.exists).toBe(true);
  });

  it('returns 500 when database throws', async () => {
    mockDbError();
    const res = await request(app).post('/api/auth/check-email').send({ email: 'x@y.com' });
    expect(res.statusCode).toBe(500);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// /api/auth/register
// ═══════════════════════════════════════════════════════════════════════════════
describe('POST /api/auth/register', () => {
  const validStudentBody = {
    fullName: 'Alice',
    email: 'alice@rkgit.edu.in',
    password: 'password123',
    otp: '123456',
    collegeName: 'RKGIT',
    course: 'B.Tech',
    branch: 'CSE',
    gradYear: 2026,
    mobile: '+919876543210',
  };

  it('returns 400 when required fields are missing', async () => {
    const res = await request(app).post('/api/auth/register').send({ email: 'x@y.edu' });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/missing required fields/i);
  });

  it('returns 400 for a disposable email at registration', async () => {
    // saCheck = [] (not superadmin)
    mockDbSequence({ rows: [] });
    const res = await request(app).post('/api/auth/register').send({
      ...validStudentBody,
      email: 'alice@mailinator.com',
    });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/disposable/i);
  });

  it('returns 400 for an invalid mobile number', async () => {
    // saCheck = []
    mockDbSequence({ rows: [] });
    const res = await request(app).post('/api/auth/register').send({
      ...validStudentBody,
      mobile: '12345',
    });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/invalid mobile/i);
  });

  it('returns 400 for invalid or expired OTP', async () => {
    mockDbSequence(
      { rows: [] },  // saCheck
      { rows: [] },  // OTP lookup — no rows ⇒ invalid OTP
    );
    const res = await request(app).post('/api/auth/register').send(validStudentBody);
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/invalid or expired otp/i);
  });

  it('returns 400 when OTP is wrong (bcrypt mismatch)', async () => {
    // The query now returns the row (expiry handled in SQL), but bcrypt.compare fails
    // because the mock stores plaintext '999999' and the user sends '123456'
    const bcrypt = require('bcryptjs');
    const wrongHash = await bcrypt.hash('999999', 4);
    const futureDate = new Date(Date.now() + 10 * 60 * 1000);
    mockDbSequence(
      { rows: [] },                                              // saCheck
      { rows: [{ otp: wrongHash, expires_at: futureDate }] },   // OTP row — wrong code
    );
    const res = await request(app).post('/api/auth/register').send(validStudentBody);
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/invalid or expired otp/i);
  });

  it('returns 400 when email is already registered', async () => {
    const bcrypt = require('bcryptjs');
    const otpHash = await bcrypt.hash('123456', 4);
    const futureDate = new Date(Date.now() + 10 * 60 * 1000);
    mockDbSequence(
      { rows: [] },                                              // saCheck
      { rows: [{ otp: otpHash, expires_at: futureDate }] },     // valid OTP hash
      { rows: [{ id: 42 }] },                                    // duplicate user check — found
    );
    const res = await request(app).post('/api/auth/register').send(validStudentBody);
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/already exists/i);
  });

  it('allows personal-email students to register (no blue tick)', async () => {
    const bcrypt = require('bcryptjs');
    const otpHash = await bcrypt.hash('123456', 4);
    const futureDate = new Date(Date.now() + 10 * 60 * 1000);
    const newUser = {
      id: 99, full_name: 'Bob', email: 'bob@gmail.com',
      mobile: null, role: 'student', college_name: null,
      branch: null, course: null, grad_year: null,
    };
    mockDbSequence(
      { rows: [] },                                             // saCheck
      { rows: [{ otp: otpHash, expires_at: futureDate }] },    // valid OTP hash
      { rows: [] },                                             // no duplicate
      { rows: [] },                                             // institution lookup by domain
      { rows: [newUser] },                                      // INSERT user
      { rows: [], rowCount: 1 },                               // UPDATE is_verified
      { rows: [], rowCount: 0 },                               // group_project_emails lookup
      { rows: [], rowCount: 1 },                               // DELETE OTP
    );
    const res = await request(app).post('/api/auth/register').send({
      fullName: 'Bob',
      email: 'bob@gmail.com',
      password: 'password123',
      otp: '123456',
    });
    expect(res.statusCode).toBe(201);
    // Token is now in the HttpOnly cookie, NOT the response body
    expect(res.body.token).toBeUndefined();
    expect(res.body.user.email).toBe('bob@gmail.com');
  });

  it('registers a student with an institutional email (blue tick assigned)', async () => {
    const bcrypt = require('bcryptjs');
    const otpHash = await bcrypt.hash('123456', 4);
    const futureDate = new Date(Date.now() + 10 * 60 * 1000);
    const newUser = {
      id: 1, full_name: 'Alice', email: 'alice@rkgit.edu.in',
      mobile: '+919876543210', role: 'student',
      college_name: 'RKGIT', branch: 'CSE', course: 'B.Tech', grad_year: 2026,
    };
    mockDbSequence(
      { rows: [] },                                             // saCheck
      { rows: [{ otp: otpHash, expires_at: futureDate }] },    // valid OTP hash
      { rows: [] },                                             // no duplicate
      { rows: [{ name: 'RKGIT' }] },                           // institution domain match
      { rows: [newUser] },                                      // INSERT user
      { rows: [], rowCount: 1 },                               // UPDATE is_verified
      { rows: [], rowCount: 0 },                               // group_project_emails lookup
      { rows: [], rowCount: 1 },                               // DELETE OTP
    );
    const res = await request(app).post('/api/auth/register').send(validStudentBody);
    expect(res.statusCode).toBe(201);
    expect(res.body.message).toMatch(/account created/i);
    // Token is now in the HttpOnly cookie, NOT the response body
    expect(res.body.token).toBeUndefined();
    expect(res.body.user.id).toBe(1);
  });

  it('returns 500 when database throws during registration', async () => {
    const bcrypt = require('bcryptjs');
    const otpHash = await bcrypt.hash('123456', 4);
    const futureDate = new Date(Date.now() + 10 * 60 * 1000);
    // Use a full rejection sequence: the fourth call (institution lookup) rejects
    let callCount = 0;
    db.query.mockImplementation(() => {
      callCount++;
      if (callCount === 1) return Promise.resolve({ rows: [] });                                     // saCheck
      if (callCount === 2) return Promise.resolve({ rows: [{ otp: otpHash, expires_at: futureDate }] }); // OTP hash
      if (callCount === 3) return Promise.resolve({ rows: [] });                                     // duplicate check
      return Promise.reject(new Error('DB error'));                                                  // institution lookup
    });
    const res = await request(app).post('/api/auth/register').send(validStudentBody);
    expect(res.statusCode).toBe(500);
    expect(res.body.error).toMatch(/server error/i);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// /api/auth/login
// ═══════════════════════════════════════════════════════════════════════════════
describe('POST /api/auth/login', () => {
  it('returns 400 when email or password is missing', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'x@y.com' });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/required/i);
  });

  it('returns 400 for unknown email (generic message — no enumeration)', async () => {
    // calls: DELETE old attempts, COUNT attempts (0), user lookup (empty), INSERT attempt
    mockDbSequence(
      { rows: [], rowCount: 0 },     // DELETE old attempts
      { rows: [{ count: '0' }] },    // COUNT attempts — not locked
      { rows: [] },                  // user lookup — not found
      { rows: [], rowCount: 1 },     // INSERT failed attempt
    );
    const res = await request(app).post('/api/auth/login').send({ email: 'x@y.com', password: 'pass' });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/invalid credentials/i);
  });

  it('returns 400 for wrong password', async () => {
    const bcrypt = require('bcryptjs');
    const hash = await bcrypt.hash('correctpassword', 10);
    const userRow = { id: 1, email: 'u@c.edu', password_hash: hash, role: 'student',
      full_name: 'U', mobile: null, college_name: null, branch: null,
      course: null, grad_year: null, is_verified: false, verification_type: null, profile_photo: null };
    // calls: DELETE old attempts, COUNT (0), user lookup (found), INSERT failed attempt
    mockDbSequence(
      { rows: [], rowCount: 0 },     // DELETE old attempts
      { rows: [{ count: '0' }] },    // COUNT — not locked
      { rows: [userRow] },           // user lookup
      { rows: [], rowCount: 1 },     // INSERT failed attempt
    );
    const res = await request(app).post('/api/auth/login').send({ email: 'u@c.edu', password: 'wrongpassword' });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/invalid credentials/i);
  });

  it('returns 200 with full user object on success (token is in cookie, not body)', async () => {
    const bcrypt = require('bcryptjs');
    const hash = await bcrypt.hash('mypassword', 10);
    const userRow = {
      id: 5, email: 'prof@college.ac.in', password_hash: hash, role: 'faculty',
      full_name: 'Prof X', mobile: '+911234567890', college_name: 'JSSATE',
      branch: 'IT', course: null, grad_year: null,
      is_verified: true, verification_type: 'gold', profile_photo: null,
    };
    // calls: DELETE old attempts, COUNT (0), user lookup, DELETE attempts (success)
    mockDbSequence(
      { rows: [], rowCount: 0 },     // DELETE old attempts
      { rows: [{ count: '0' }] },    // COUNT — not locked
      { rows: [userRow] },           // user lookup
      { rows: [], rowCount: 0 },     // DELETE attempts on success
    );
    const res = await request(app).post('/api/auth/login').send({ email: 'prof@college.ac.in', password: 'mypassword' });
    expect(res.statusCode).toBe(200);
    // Token is now in the HttpOnly cookie, NOT the response body
    expect(res.body.token).toBeUndefined();
    expect(res.body.user.id).toBe(5);
    expect(res.body.user.role).toBe('faculty');
    expect(res.body.user.is_verified).toBe(true);
    expect(res.body.user.verification_type).toBe('gold');
    // Sensitive field MUST NOT be exposed
    expect(res.body.user.password_hash).toBeUndefined();
  });

  it('sets an HttpOnly cc_token cookie on successful login', async () => {
    const bcrypt = require('bcryptjs');
    const hash = await bcrypt.hash('pass', 10);
    const userRow = {
      id: 2, email: 's@c.edu', password_hash: hash, role: 'student',
      full_name: 'S', mobile: null, college_name: null, branch: null,
      course: null, grad_year: null, is_verified: false, verification_type: null, profile_photo: null,
    };
    mockDbSequence(
      { rows: [], rowCount: 0 },     // DELETE old attempts
      { rows: [{ count: '0' }] },    // COUNT — not locked
      { rows: [userRow] },           // user lookup
      { rows: [], rowCount: 0 },     // DELETE attempts on success
    );
    const res = await request(app).post('/api/auth/login').send({ email: 's@c.edu', password: 'pass' });
    expect(res.statusCode).toBe(200);
    const cookies = res.headers['set-cookie'];
    expect(cookies).toBeDefined();
    expect(cookies.some((c) => c.startsWith('cc_token='))).toBe(true);
    expect(cookies.some((c) => c.includes('HttpOnly'))).toBe(true);
  });

  it('returns 500 when database throws', async () => {
    mockDbError();
    const res = await request(app).post('/api/auth/login').send({ email: 'x@y.com', password: 'pass' });
    expect(res.statusCode).toBe(500);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// /api/auth/forgot-password
// ═══════════════════════════════════════════════════════════════════════════════
describe('POST /api/auth/forgot-password', () => {
  it('returns 400 when email is missing', async () => {
    const res = await request(app).post('/api/auth/forgot-password').send({});
    expect(res.statusCode).toBe(400);
  });

  it('returns 200 even when email is not found (prevents enumeration)', async () => {
    mockDbAlways({ rows: [] });
    const res = await request(app).post('/api/auth/forgot-password').send({ email: 'ghost@c.edu' });
    expect(res.statusCode).toBe(200);
    expect(res.body.message).toMatch(/if that email/i);
    // sendOTP must NOT have been called — no account was found
    expect(sendOTP).not.toHaveBeenCalled();
  });

  it('sends an OTP when email is registered', async () => {
    mockDbSequence(
      { rows: [{ id: 10 }] },    // user found
      { rows: [], rowCount: 1 }, // DELETE old OTPs
      { rows: [], rowCount: 1 }, // INSERT new OTP
    );
    sendOTP.mockResolvedValueOnce({ success: true });
    const res = await request(app).post('/api/auth/forgot-password').send({ email: 'real@c.edu' });
    expect(res.statusCode).toBe(200);
    expect(sendOTP).toHaveBeenCalledTimes(1);
  });

  it('returns 500 when sendOTP fails', async () => {
    mockDbSequence(
      { rows: [{ id: 10 }] },
      { rows: [], rowCount: 1 },
      { rows: [], rowCount: 1 },
    );
    sendOTP.mockResolvedValueOnce({ success: false });
    const res = await request(app).post('/api/auth/forgot-password').send({ email: 'real@c.edu' });
    expect(res.statusCode).toBe(500);
    expect(res.body.error).toMatch(/failed to send otp/i);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// /api/auth/reset-password
// ═══════════════════════════════════════════════════════════════════════════════
describe('POST /api/auth/reset-password', () => {
  it('returns 400 when fields are missing', async () => {
    const res = await request(app).post('/api/auth/reset-password').send({ email: 'x@y.com' });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/required/i);
  });

  it('returns 400 when new password is too short', async () => {
    const res = await request(app).post('/api/auth/reset-password').send({ email: 'x@y.com', otp: '123456', newPassword: 'abc' });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/at least 6/i);
  });

  it('returns 404 when email is not registered', async () => {
    mockDbAlways({ rows: [] });
    const res = await request(app).post('/api/auth/reset-password').send({ email: 'ghost@c.edu', otp: '123456', newPassword: 'newpass123' });
    expect(res.statusCode).toBe(404);
    expect(res.body.error).toMatch(/no account/i);
  });

  it('returns 400 for invalid OTP', async () => {
    mockDbSequence(
      { rows: [{ id: 10 }] }, // user found
      { rows: [] },            // OTP not found
    );
    const res = await request(app).post('/api/auth/reset-password').send({ email: 'u@c.edu', otp: '000000', newPassword: 'newpass123' });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/invalid or expired otp/i);
  });

  it('returns 400 when OTP is wrong (bcrypt mismatch)', async () => {
    // The query now filters expiry in SQL — only returns non-expired rows.
    // We simulate a wrong OTP by hashing a different code.
    const bcrypt = require('bcryptjs');
    const wrongHash = await bcrypt.hash('999999', 4);
    const future = new Date(Date.now() + 10 * 60 * 1000);
    mockDbSequence(
      { rows: [{ id: 10 }] },
      { rows: [{ otp: wrongHash, expires_at: future }] },
    );
    const res = await request(app).post('/api/auth/reset-password').send({ email: 'u@c.edu', otp: '123456', newPassword: 'newpass123' });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/invalid or expired otp/i);
  });

  it('resets password successfully', async () => {
    const bcrypt = require('bcryptjs');
    const otpHash = await bcrypt.hash('123456', 4);
    const future = new Date(Date.now() + 10 * 60 * 1000);
    mockDbSequence(
      { rows: [{ id: 10 }] },                               // user found
      { rows: [{ otp: otpHash, expires_at: future }] },     // valid OTP hash
      { rows: [], rowCount: 1 },                            // UPDATE password
      { rows: [], rowCount: 1 },                            // DELETE OTP
    );
    const res = await request(app).post('/api/auth/reset-password').send({ email: 'u@c.edu', otp: '123456', newPassword: 'newpass123' });
    expect(res.statusCode).toBe(200);
    expect(res.body.message).toMatch(/password reset/i);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// /api/auth/logout
// ═══════════════════════════════════════════════════════════════════════════════
describe('POST /api/auth/logout', () => {
  it('clears the cc_token cookie and returns 200', async () => {
    const res = await request(app).post('/api/auth/logout').send();
    expect(res.statusCode).toBe(200);
    expect(res.body.message).toMatch(/logged out/i);
    const cookies = res.headers['set-cookie'];
    // The cookie should be cleared (Expires in the past or Max-Age=0)
    if (cookies) {
      const tokenCookie = cookies.find((c) => c.startsWith('cc_token='));
      if (tokenCookie) {
        expect(
          tokenCookie.includes('Expires=Thu, 01 Jan 1970') ||
          tokenCookie.includes('Max-Age=0') ||
          tokenCookie.includes('cc_token=;')
        ).toBe(true);
      }
    }
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// /api/auth/contact
// ═══════════════════════════════════════════════════════════════════════════════
describe('POST /api/auth/contact', () => {
  it('returns 400 when message is missing', async () => {
    const res = await request(app).post('/api/auth/contact').send({ name: 'Alice', email: 'a@b.com' });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/message is required/i);
  });

  it('returns 400 when message exceeds 2000 characters', async () => {
    const res = await request(app).post('/api/auth/contact').send({ name: 'A', message: 'x'.repeat(2001) });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/2000/);
  });

  it('returns 400 when name is missing for a contact type', async () => {
    const res = await request(app).post('/api/auth/contact').send({ message: 'hello', type: 'contact' });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/name is required/i);
  });

  it('returns 400 for an invalid email format', async () => {
    const res = await request(app).post('/api/auth/contact').send({ name: 'A', message: 'hi', email: 'notanemail' });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/valid email/i);
  });

  it('sends the message and returns 200', async () => {
    sendContactEmail.mockResolvedValueOnce({ success: true });
    const res = await request(app).post('/api/auth/contact').send({ name: 'Alice', email: 'alice@college.edu', message: 'Great platform!' });
    expect(res.statusCode).toBe(200);
    expect(res.body.message).toMatch(/sent/i);
    expect(sendContactEmail).toHaveBeenCalledTimes(1);
  });

  it('allows bug reports without a name', async () => {
    sendContactEmail.mockResolvedValueOnce({ success: true });
    const res = await request(app).post('/api/auth/contact').send({ message: 'The button is broken', type: 'bug', category: 'UI' });
    expect(res.statusCode).toBe(200);
  });

  it('returns 500 when sendContactEmail fails', async () => {
    sendContactEmail.mockResolvedValueOnce({ success: false });
    const res = await request(app).post('/api/auth/contact').send({ name: 'Alice', message: 'hi' });
    expect(res.statusCode).toBe(500);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// /api/health
// ═══════════════════════════════════════════════════════════════════════════════
describe('GET /api/health', () => {
  it('returns 200 with status ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe('ok');
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Security headers (Helmet)
// ═══════════════════════════════════════════════════════════════════════════════
describe('Security headers', () => {
  it('sets Helmet security headers on all responses', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-dns-prefetch-control']).toBe('off');
  });

  it('exposes rate-limit headers on /api/auth/send-otp', async () => {
    // DB returns no-rows for all calls so the request fails validation — that's fine.
    mockDbAlways({ rows: [] });
    const res = await request(app).post('/api/auth/send-otp').send({ email: 'x@mailinator.com' });
    expect(res.headers['ratelimit-limit']).toBeDefined();
  });
});
