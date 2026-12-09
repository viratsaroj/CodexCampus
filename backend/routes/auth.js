const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const db = require('../db');
const { sendOTP, sendCollegeRequestNotification, sendCollegeApprovedNotification, sendFacultyCodeRequestNotification, sendFacultyCodeIssuedEmail, sendContactEmail } = require('../utils/email');
const { classifyEmail, isPersonalDomain, isDisposableDomain } = require('../utils/emailValidator');
const { normalizeDept } = require('../utils/deptNormalizer');
const { normalizeCollege } = require('../utils/collegeNormalizer');

const router = express.Router();

// ─────────────────────────────────────────────────────────────────────────────
// 1. Send OTP
// ─────────────────────────────────────────────────────────────────────────────
router.post('/send-otp', async (req, res) => {
  const { email: rawEmail, departmentCode } = req.body;

  // Guard against object/array injection — email must be a plain string
  if (!rawEmail || typeof rawEmail !== 'string') {
    return res.status(400).json({ error: 'Email is required' });
  }
  const email = rawEmail.toLowerCase().trim();
  if (!email.includes('@')) {
    return res.status(400).json({ error: 'Invalid email address' });
  }

  try {
    // Superadmin bypass — skip all domain checks for the superadmin account
    const { rows: saRows } = await db.query(
      "SELECT id FROM users WHERE email = $1 AND role = 'superadmin'",
      [email.toLowerCase().trim()]
    );
    const isSuperAdminEmail = saRows.length > 0;

    // Personal / disposable email block — always enforced, even for faculty with a code.
    // A department code proves the code is known, not that the email belongs to the college.
    if (!isSuperAdminEmail) {
      const classification = classifyEmail(email);

      // Personal email — allowed for registration; skip institution domain check entirely.
      // The only consequence is no verification tick on the resulting profile.
      const isPersonal = isPersonalDomain(email);

      if (!isPersonal && classification === 'disposable') {
        return res.status(400).json({
          error: 'Temporary or disposable email addresses are not allowed. Please use your college email.',
        });
      }

      // Unknown domain — only students need the institution lookup check.
      if (!isPersonal && !departmentCode && classification === 'unknown') {
        const domain = email.toLowerCase().split('@')[1];
        const { rows } = await db.query(
          `SELECT id FROM institutions WHERE domain_regex = $1 OR domain_regex ILIKE $2`,
          [domain, `%${domain}%`]
        );
        if (rows.length === 0) {
          // Return specific error code so frontend shows Request Access form
          return res.status(403).json({
            error: 'DOMAIN_NOT_REGISTERED',
            domain,
            message: `Your college domain (@${domain}) is not yet on CodexCampus.`,
          });
        }
        // Domain is faculty-approved — fall through to OTP send
      }
      // 'institutional' — auto-approved, falls through
      // personal email — falls through without domain check
    }

    // Faculty — verify department code exists
    if (departmentCode) {
      const { rows } = await db.query('SELECT id FROM institutions WHERE unique_code = $1', [departmentCode]);
      if (rows.length === 0) {
        return res.status(400).json({ error: 'Invalid department code. Request college code if missing.' });
      }
    }

    // Generate & send OTP
    const otp = crypto.randomInt(100000, 999999).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    // Store a bcrypt hash of the OTP so plaintext codes are never at rest in DB
    const otpHash = await bcrypt.hash(otp, 4);

    await db.query('DELETE FROM otps WHERE email = $1 OR expires_at < NOW()', [email]);
    await db.query(
      'INSERT INTO otps (email, otp, expires_at) VALUES ($1, $2, $3)',
      [email, otpHash, expiresAt]
    );

    const emailResult = await sendOTP(email, otp);
    if (!emailResult.success) {
      console.error('sendOTP failed:', JSON.stringify(emailResult.error));
      return res.status(500).json({ error: 'Failed to send OTP email' });
    }

    res.status(200).json({ message: 'OTP sent successfully' });
  } catch (err) {
    console.error('send-otp catch:', err?.message || err);
    res.status(500).json({ error: 'Server error while sending OTP' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 2. Register
// ─────────────────────────────────────────────────────────────────────────────
// Validates: optional country code (+91, +1, …) followed by exactly 10 digits
const MOBILE_REGEX = /^(\+\d{1,3})?[6-9]\d{9}$/;

router.post('/register', async (req, res) => {
  const {
    fullName, email, password, mobile, collegeName,
    course, branch, gradYear, departmentCode, otp
  } = req.body;

  if (!email || !password || !otp || !fullName) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  // Re-validate email domain — defence-in-depth in case /register is called directly
  // (bypassing /send-otp). Personal/disposable always blocked; faculty are exempt from
  // the institution-lookup check because they register a new domain on first use.
  const { rows: saCheck } = await db.query(
    "SELECT id FROM users WHERE email = $1 AND role = 'superadmin'",
    [email.toLowerCase().trim()]
  );
  if (saCheck.length === 0) {
    const regClassification = classifyEmail(email);
    // Personal emails (Gmail, Yahoo, etc.) are allowed — they just don't get a blue tick.
    // Only disposable/throwaway emails are hard-blocked at registration.
    if (regClassification === 'disposable') {
      return res.status(400).json({
        error: 'Temporary or disposable email addresses are not allowed. Please use your college email.',
      });
    }
  }

  // Validate mobile if provided
  if (mobile) {
    const normalised = mobile.replace(/[\s\-()]/g, '');
    if (!MOBILE_REGEX.test(normalised)) {
      return res.status(400).json({
        error: 'Invalid mobile number. Enter a 10-digit number (optionally with country code, e.g. +919876543210).',
      });
    }
  }

  try {
    // Verify OTP — fetch by email, then bcrypt-compare the hash
    const { rows: otpRows } = await db.query('SELECT * FROM otps WHERE email = $1 AND expires_at > NOW()', [email]);
    if (otpRows.length === 0) {
      return res.status(400).json({ error: 'Invalid or expired OTP' });
    }
    const otpMatch = await bcrypt.compare(otp, otpRows[0].otp);
    if (!otpMatch) {
      return res.status(400).json({ error: 'Invalid or expired OTP' });
    }

    // Check duplicate
    const { rows: userRows } = await db.query('SELECT id FROM users WHERE email = $1', [email]);
    if (userRows.length > 0) {
      return res.status(400).json({ error: 'User with this email already exists' });
    }

    const role = departmentCode ? 'faculty' : 'student';
    const domain = email.toLowerCase().split('@')[1];
    const isPersonalEmailAddr = isPersonalDomain(email);
    const emailType = isPersonalEmailAddr ? 'personal' : 'institutional';

    // ── Canonical college name ─────────────────────────────────────────────
    // Look up the institutions table by exact domain match only.
    // The old ILIKE fallback ('%domain%') could match a partial substring of an
    // unrelated domain and assign the wrong college — that is never acceptable.
    // If no exact match is found we continue with the user-supplied name so that
    // faculty registrations (new domains) are not blocked.
    let canonicalCollegeName = collegeName ? normalizeCollege(collegeName) : null;
    const { rows: instRows } = await db.query(
      `SELECT name FROM institutions WHERE domain_regex = $1 LIMIT 1`,
      [domain]
    );
    if (instRows.length > 0) {
      canonicalCollegeName = instRows[0].name;
    } else if (role === 'student' && !departmentCode && !isPersonalEmailAddr) {
      // Students must belong to a registered institution.
      return res.status(400).json({ error: 'DOMAIN_NOT_REGISTERED' });
    }

    // ── Canonical branch / department ─────────────────────────────────────
    // For faculty: derive the department from the faculty_requests row that
    // matches their department code — no need for them to type it again.
    // For students: normalize whatever branch they typed.
    let canonicalBranch = branch ? normalizeDept(branch) : null;
    if (role === 'faculty' && departmentCode && !canonicalBranch) {
      const { rows: frRows } = await db.query(
        `SELECT department FROM faculty_requests WHERE generated_code = $1 LIMIT 1`,
        [departmentCode]
      );
      if (frRows.length > 0) canonicalBranch = frRows[0].department;
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const { rows: newUser } = await db.query(
      `INSERT INTO users
       (full_name, email, password_hash, mobile, college_name, course, branch, grad_year, role, department_code, email_type)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       RETURNING id, full_name, email, mobile, role, college_name, branch, course, grad_year`,
      [fullName, email, passwordHash, mobile, canonicalCollegeName, course, canonicalBranch, gradYear, role, departmentCode || null, emailType]
    );

    const newUserId = newUser[0].id;

    // ── Set is_verified and verification_type based on role + email domain ───
    let isVerified = false;
    let verificationType = null;
    if (role === 'faculty' && departmentCode) {
      isVerified = true;
      verificationType = 'gold';
    } else if (role === 'student' && !isPersonalEmailAddr) {
      isVerified = true;
      verificationType = 'blue';
    }
    // Student with personal email: is_verified=false, verification_type=NULL (defaults)
    await db.query(
      'UPDATE users SET is_verified = $1, verification_type = $2 WHERE id = $3',
      [isVerified, verificationType, newUserId]
    );

    // ── Backfill group project membership for previously unregistered team members ──
    // When a student was listed as a team member before they registered, their email
    // is stored in group_project_emails with user_id = NULL.
    // Now that they have an account, link them up: set user_id and add project_members rows.
    try {
      // Find all unresolved entries for this email
      const { rows: pendingEntries } = await db.query(
        `SELECT gpe.project_id, p.lead_author_id
         FROM group_project_emails gpe
         JOIN projects p ON p.id = gpe.project_id
         WHERE gpe.email = $1 AND gpe.user_id IS NULL`,
        [email]
      );

      if (pendingEntries.length > 0) {
        for (const entry of pendingEntries) {
          // Resolve the email → new user
          await db.query(
            `UPDATE group_project_emails SET user_id = $1 WHERE project_id = $2 AND email = $3`,
            [newUserId, entry.project_id, email]
          );

          // Add to project_members (skip if already there or if they are the lead)
          if (newUserId !== entry.lead_author_id) {
            await db.query(
              `INSERT INTO project_members (project_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
              [entry.project_id, newUserId]
            );
          }
        }
      }
    } catch (backfillErr) {
      // Non-fatal — registration still succeeds; backfill can be retried manually
      console.warn('Group membership backfill warning:', backfillErr.message);
    }

    await db.query('DELETE FROM otps WHERE email = $1', [email]);

    // If faculty registered, store their domain in institutions for future student lookups
    if (role === 'faculty' && canonicalCollegeName) {
      await db.query(
        `INSERT INTO institutions (name, domain_regex, unique_code)
         VALUES ($1, $2, $3)
         ON CONFLICT (unique_code) DO UPDATE SET domain_regex = EXCLUDED.domain_regex`,
        [canonicalCollegeName, domain, departmentCode]
      );
    }

    const token = jwt.sign(
      { userId: newUser[0].id, role: newUser[0].role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    // Set same HttpOnly cookie as login so the new session is immediately secure
    res.cookie('cc_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.status(201).json({
      message: 'Account created successfully',
      user: newUser[0],
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error during registration' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 3. Login
// ─────────────────────────────────────────────────────────────────────────────
// Ensure login_attempts table exists (runs once per process start, non-fatal)
// Optional chaining handles mocked db.query that returns undefined in tests
db.query(`
  CREATE TABLE IF NOT EXISTS login_attempts (
    email        VARCHAR(255) NOT NULL,
    attempted_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
  )
`)?.catch(() => {});
db.query(`
  CREATE INDEX IF NOT EXISTS idx_login_attempts_email_time ON login_attempts (email, attempted_at)
`)?.catch(() => {});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const normalizedEmail = typeof email === 'string' ? email.toLowerCase().trim() : '';
  if (!normalizedEmail) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  // Block disposable/temp emails from logging in at all
  if (isDisposableDomain(normalizedEmail)) {
    return res.status(400).json({ error: 'Temporary or disposable email addresses are not allowed.' });
  }

  try {
    // ── Per-account lockout: max 10 failed attempts within 15 minutes ─────────
    const WINDOW_MS = 15 * 60 * 1000;
    const MAX_ATTEMPTS = 10;
    const windowStart = new Date(Date.now() - WINDOW_MS);

    await db.query('DELETE FROM login_attempts WHERE attempted_at < $1', [windowStart]);

    const { rows: attemptRows } = await db.query(
      'SELECT COUNT(*) FROM login_attempts WHERE email = $1 AND attempted_at > $2',
      [normalizedEmail, windowStart]
    );
    if (parseInt(attemptRows[0].count, 10) >= MAX_ATTEMPTS) {
      return res.status(429).json({
        error: 'Too many failed login attempts. Please wait 15 minutes before trying again.',
      });
    }

    const { rows } = await db.query(
      `SELECT id, full_name, email, password_hash, mobile, role,
              college_name, branch, course, grad_year,
              is_verified, verification_type, profile_photo
       FROM users WHERE email = $1`,
      [normalizedEmail]
    );
    if (rows.length === 0) {
      // Record attempt even for unknown email (prevents user enumeration via timing)
      await db.query('INSERT INTO login_attempts (email) VALUES ($1)', [normalizedEmail]);
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    const user = rows[0];
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      await db.query('INSERT INTO login_attempts (email) VALUES ($1)', [normalizedEmail]);
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    // Successful login — clear failed attempts for this account
    await db.query('DELETE FROM login_attempts WHERE email = $1', [normalizedEmail]);

    const token = jwt.sign(
      {
        userId: user.id,
        email: user.email,
        role: user.role,
        college_name: user.college_name ?? null,
        branch: user.branch ?? null,
        grad_year: user.grad_year ?? null,
      },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    // Set HttpOnly cookie — JS cannot read it (XSS-safe).
    // SameSite=None + Secure is required for cross-origin requests (Vercel → Render).
    res.cookie('cc_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in ms
    });

    // Do NOT return the raw JWT in the response body — the HttpOnly cookie is
    // the secure session token. Returning it in JSON would make it XSS-readable
    // via localStorage (the client used to persist it there).
    res.status(200).json({
      message: 'Login successful',
      user: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        mobile: user.mobile ?? null,
        role: user.role,
        college_name: user.college_name ?? null,
        branch: user.branch ?? null,
        course: user.course ?? null,
        grad_year: user.grad_year ?? null,
        is_verified: user.is_verified ?? false,
        verification_type: user.verification_type ?? null,
        profile_photo: user.profile_photo ?? null,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error during login' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 4. Request College Access (student from unrecognised domain)
// ─────────────────────────────────────────────────────────────────────────────
router.post('/request-college', async (req, res) => {
  const { studentName, studentEmail, collegeName, message } = req.body;

  if (!studentName || !studentEmail || !collegeName) {
    return res.status(400).json({ error: 'Name, email and college name are required' });
  }

  // Block personal/disposable emails from submitting requests too
  const classification = classifyEmail(studentEmail);
  if (classification === 'personal' || classification === 'disposable') {
    return res.status(400).json({ error: 'Please use your college email to submit a request' });
  }

  const domain = studentEmail.toLowerCase().split('@')[1];
  if (!domain) {
    return res.status(400).json({ error: 'Invalid email address' });
  }

  try {
    // Check if domain is already approved — no need to request again
    const { rows: existing } = await db.query(
      `SELECT id FROM institutions WHERE domain_regex = $1 OR domain_regex ILIKE $2`,
      [domain, `%${domain}%`]
    );
    if (existing.length > 0) {
      return res.status(400).json({ error: 'Your college domain is already approved. You can register now.' });
    }

    // Check for duplicate pending request from same email
    const { rows: dupRows } = await db.query(
      `SELECT id, status FROM college_requests WHERE student_email = $1 ORDER BY created_at DESC LIMIT 1`,
      [studentEmail]
    );
    if (dupRows.length > 0 && dupRows[0].status === 'pending') {
      return res.status(400).json({ error: 'You already have a pending request. We will notify you once approved.' });
    }

    // Generate secure one-time approval token
    const approvalToken = crypto.randomBytes(32).toString('hex');

    await db.query(
      `INSERT INTO college_requests (student_name, student_email, college_name, domain, message, approval_token)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [studentName, studentEmail, collegeName, domain, message || null, approvalToken]
    );

    // Build approve URL pointing to backend
    const backendUrl = process.env.BACKEND_URL || `http://localhost:5000`;
    const approveUrl = `${backendUrl}/api/auth/approve-college?token=${approvalToken}`;

    // Email admin
    await sendCollegeRequestNotification({
      studentName, studentEmail, collegeName, domain, message, approveUrl,
    });

    res.status(200).json({ message: 'Request submitted successfully. We will notify you by email once approved.' });
  } catch (err) {
    console.error('Request college error:', err);
    res.status(500).json({ error: 'Server error while submitting request' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 4b. Request Faculty / Department Code
//     Stores request in DB, generates a secret issue_token, emails admin
//     with a one-click "Issue Department Code" button.
// ─────────────────────────────────────────────────────────────────────────────

// Helper: derive a unique code from college name + normalized department + year
// Appends a 4-char random alphanumeric suffix so codes are unguessable.
// e.g. "JSSATE Noida" + "Information Technology" → "JSSATE-IT-K4X9"
const deriveCode = (collegeName, department) => {
  const collegeCode = (collegeName || '').trim().split(/\s+/)[0]
    .replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 6);
  const deptCode = normalizeDept(department);
  // 4-char random suffix from uppercase letters + digits (excludes 0/O/I/1 for readability)
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const suffix = Array.from(crypto.randomBytes(4))
    .map(b => chars[b % chars.length]).join('');
  return `${collegeCode}-${deptCode}-${suffix}`;
};

router.post('/request-faculty-code', async (req, res) => {
  const { facultyName, facultyEmail, collegeName, department, message } = req.body;

  if (!facultyName || !facultyEmail || !collegeName || !department) {
    return res.status(400).json({ error: 'Name, email, college name and department are required' });
  }

  // Extract domain from the provided faculty email
  const lowerEmail = facultyEmail.toLowerCase().trim();
  const domain = lowerEmail.split('@')[1];
  if (!domain || !domain.includes('.')) {
    return res.status(400).json({ error: 'Enter a valid institutional email address' });
  }

  // Block personal / disposable emails
  const classification = classifyEmail(lowerEmail);
  if (classification === 'personal' || classification === 'disposable') {
    return res.status(400).json({ error: 'Please use your institutional / college email address' });
  }

  try {
    const normalizedDept = normalizeDept(department);

    // ── Check 1: Code already issued for this domain + department ────────────
    // Match by email domain AND normalized department so any alias
    // ("Electronics and Electrical Engineering" → "ECE") maps to the same row.
    const { rows: existingInst } = await db.query(
      `SELECT unique_code FROM institutions
       WHERE domain_regex = $1 AND unique_code LIKE $2`,
      [domain, `%-${normalizedDept}-%`]
    );
    if (existingInst.length > 0) {
      return res.status(409).json({
        error: `A department code for ${normalizedDept} at your college has already been issued. Contact your department to get it.`,
      });
    }

    // ── Check 2: Pending request already exists for this domain + department ─
    const { rows: pendingRows } = await db.query(
      `SELECT id FROM faculty_requests
       WHERE domain = $1 AND department = $2 AND status = 'pending'`,
      [domain, normalizedDept]
    );
    if (pendingRows.length > 0) {
      return res.status(400).json({
        error: `A request for ${normalizedDept} at your college is already under review. You will receive the code by email once approved.`,
      });
    }

    // ── Check 3: This exact email already has a pending request ─────────────
    const { rows: emailRows } = await db.query(
      `SELECT id FROM faculty_requests WHERE faculty_email = $1 AND status = 'pending'`,
      [lowerEmail]
    );
    if (emailRows.length > 0) {
      return res.status(400).json({ error: 'You already have a pending request. We will email you your code once issued.' });
    }

    // Generate fresh code and secure one-time issue token only after all checks pass
    const previewCode = deriveCode(collegeName, department);
    const issueToken = crypto.randomBytes(32).toString('hex');

    await db.query(
      `INSERT INTO faculty_requests
         (faculty_name, faculty_email, college_name, department, domain, message, issue_token, generated_code)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [facultyName, lowerEmail, collegeName, normalizedDept, domain, message || null, issueToken, previewCode]
    );

    const backendUrl = process.env.BACKEND_URL || 'http://localhost:5000';
    const issueUrl = `${backendUrl}/api/auth/issue-faculty-code?token=${issueToken}`;

    await sendFacultyCodeRequestNotification({
      facultyName, facultyEmail: lowerEmail, collegeName,
      department: normalizedDept, domain,
      message: message || null, issueUrl, previewCode,
    });

    res.status(200).json({ message: 'Request submitted! We will email you your department code within 24 hours.' });
  } catch (err) {
    console.error('Request faculty code error:', err);
    res.status(500).json({ error: 'Server error while submitting request' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 4c. Issue Faculty Code (admin one-click link — no login required)
//     Registers the domain in institutions, emails the faculty their code.
// ─────────────────────────────────────────────────────────────────────────────
router.get('/issue-faculty-code', async (req, res) => {
  const { token } = req.query;

  if (!token) {
    return res.status(400).send(renderPage('❌ Invalid Link', 'No issue token provided.', '#ef4444'));
  }

  try {
    const { rows } = await db.query(
      `SELECT * FROM faculty_requests WHERE issue_token = $1`,
      [token]
    );

    if (rows.length === 0) {
      return res.status(404).send(renderPage('❌ Invalid Token', 'This link is invalid or has already been used.', '#ef4444'));
    }

    const request = rows[0];

    if (request.status === 'issued') {
      return res.send(renderPage(
        '✅ Already Issued',
        `The department code <strong style="color:#22d3ee">${request.generated_code}</strong> was already issued to ${request.faculty_email}.`,
        '#22c55e'
      ));
    }

    const code = request.generated_code;

    // Register domain + code in institutions
    await db.query(
      `INSERT INTO institutions (name, domain_regex, unique_code)
       VALUES ($1, $2, $3)
       ON CONFLICT (unique_code) DO UPDATE SET domain_regex = EXCLUDED.domain_regex, name = EXCLUDED.name`,
      [request.college_name, request.domain, code]
    );

    // Mark request as issued
    await db.query(
      `UPDATE faculty_requests SET status = 'issued' WHERE issue_token = $1`,
      [token]
    );

    // Email the faculty their code
    await sendFacultyCodeIssuedEmail({
      facultyEmail: request.faculty_email,
      facultyName: request.faculty_name,
      collegeName: request.college_name,
      department: request.department,
      code,
      domain: request.domain,
    });

    return res.send(renderPage(
      '✅ Code Issued!',
      `Department code <strong style="color:#22d3ee">${code}</strong> has been issued for
       <strong>${request.college_name}</strong> · ${request.department}.<br/><br/>
       <strong style="color:#818cf8">${request.faculty_email}</strong> has been notified by email
       and can now register on CodexCampus.`,
      '#22c55e'
    ));
  } catch (err) {
    console.error('Issue faculty code error:', err);
    return res.status(500).send(renderPage('❌ Server Error', 'Something went wrong. Please try again.', '#ef4444'));
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 5. Approve College (admin one-click link — no login required, token is secret)
// ─────────────────────────────────────────────────────────────────────────────
router.get('/approve-college', async (req, res) => {
  const { token } = req.query;

  if (!token) {
    return res.status(400).send(renderPage('❌ Invalid Link', 'No approval token provided.', '#ef4444'));
  }

  try {
    const { rows } = await db.query(
      `SELECT * FROM college_requests WHERE approval_token = $1`,
      [token]
    );

    if (rows.length === 0) {
      return res.status(404).send(renderPage('❌ Invalid Token', 'This approval link is invalid or has already been used.', '#ef4444'));
    }

    const request = rows[0];

    if (request.status === 'approved') {
      return res.send(renderPage('✅ Already Approved', `@${request.domain} was already approved on ${new Date(request.created_at).toDateString()}.`, '#22c55e'));
    }

    // Add domain to institutions table — normalize the name first so the
    // stored canonical value is clean for all future registrants on this domain.
    await db.query(
      `INSERT INTO institutions (name, domain_regex) VALUES ($1, $2)
       ON CONFLICT DO NOTHING`,
      [normalizeCollege(request.college_name), request.domain]
    );

    // Mark request as approved
    await db.query(
      `UPDATE college_requests SET status = 'approved' WHERE approval_token = $1`,
      [token]
    );

    // Notify all OTHER pending requests from the same domain (exclude the original row
    // so the original requester does not receive two emails — they are notified below).
    const { rows: pendingRows } = await db.query(
      `SELECT * FROM college_requests WHERE domain = $1 AND status = 'pending' AND id != $2`,
      [request.domain, request.id]
    );

    for (const pending of pendingRows) {
      await sendCollegeApprovedNotification({
        studentEmail: pending.student_email,
        studentName: pending.student_name,
        collegeName: pending.college_name,
        domain: pending.domain,
      });
      await db.query(
        `UPDATE college_requests SET status = 'approved' WHERE id = $1`,
        [pending.id]
      );
    }

    // Notify the original requester exactly once
    await sendCollegeApprovedNotification({
      studentEmail: request.student_email,
      studentName: request.student_name,
      collegeName: request.college_name,
      domain: request.domain,
    });

    return res.send(renderPage(
      '✅ College Approved!',
      `<strong>@${request.domain}</strong> (${request.college_name}) has been added to CodexCampus.<br/><br/>
       ${request.student_name} and all other pending students from this domain have been notified by email.`,
      '#22c55e'
    ));
  } catch (err) {
    console.error('Approve college error:', err);
    return res.status(500).send(renderPage('❌ Server Error', 'Something went wrong. Please try again.', '#ef4444'));
  }
});

// Simple HTML response page for the admin approval link
const renderPage = (title, body, color) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <title>${title} — CodexCampus Admin</title>
  <style>
    body{font-family:-apple-system,sans-serif;background:#0f172a;color:#fff;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;}
    .card{background:#1e293b;border-radius:16px;padding:48px 40px;max-width:480px;text-align:center;border:1px solid #334155;}
    h1{font-size:28px;margin:0 0 16px;color:${color};}
    p{color:#94a3b8;line-height:1.7;margin:0;}
    a{display:inline-block;margin-top:24px;padding:12px 24px;background:linear-gradient(90deg,#06b6d4,#3b82f6);color:#fff;text-decoration:none;border-radius:8px;font-weight:600;}
  </style>
</head>
<body>
  <div class="card">
    <h1>${title}</h1>
    <p>${body}</p>
    <a href="${process.env.FRONTEND_URL || 'http://localhost:5173'}">Go to CodexCampus →</a>
  </div>
</body>
</html>`;

// ─────────────────────────────────────────────────────────────────────────────
// 6. Check if email is already registered (used by signup pre-check)
// ─────────────────────────────────────────────────────────────────────────────
router.post('/check-email', async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Email is required' });
  try {
    const { rows } = await db.query('SELECT id FROM users WHERE email = $1', [email.toLowerCase().trim()]);
    res.status(200).json({ exists: rows.length > 0 });
  } catch (err) {
    console.error('Check email error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 7. Forgot Password — send OTP to registered email
// ─────────────────────────────────────────────────────────────────────────────
router.post('/forgot-password', async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Email is required' });

  try {
    const { rows } = await db.query('SELECT id FROM users WHERE email = $1', [email.toLowerCase().trim()]);
    if (rows.length === 0) {
      // Don't reveal whether email exists — send generic success to prevent enumeration
      return res.status(200).json({ message: 'If that email is registered, an OTP has been sent.' });
    }

    const otp = require('crypto').randomInt(100000, 999999).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    const otpHash = await bcrypt.hash(otp, 4);

    await db.query('DELETE FROM otps WHERE email = $1 OR expires_at < NOW()', [email]);
    await db.query('INSERT INTO otps (email, otp, expires_at) VALUES ($1, $2, $3)', [email, otpHash, expiresAt]);

    const emailResult = await sendOTP(email, otp);
    if (!emailResult.success) {
      return res.status(500).json({ error: 'Failed to send OTP email' });
    }

    res.status(200).json({ message: 'If that email is registered, an OTP has been sent.' });
  } catch (err) {
    console.error('Forgot password error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// 8. Reset Password — verify OTP + set new password
// ─────────────────────────────────────────────────────────────────────────────
router.post('/reset-password', async (req, res) => {
  const { email, otp, newPassword } = req.body;
  if (!email || !otp || !newPassword) {
    return res.status(400).json({ error: 'Email, OTP and new password are required' });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }

  try {
    // Verify the account actually exists before accepting the OTP
    const { rows: userRows } = await db.query(
      'SELECT id FROM users WHERE email = $1', [email.toLowerCase().trim()]
    );
    if (userRows.length === 0) return res.status(404).json({ error: 'No account found with that email address.' });

    // Fetch by email+expiry, then bcrypt-compare the stored hash
    const { rows: otpRows } = await db.query(
      'SELECT * FROM otps WHERE email = $1 AND expires_at > NOW()', [email]
    );
    if (otpRows.length === 0) return res.status(400).json({ error: 'Invalid or expired OTP' });
    const otpMatch = await bcrypt.compare(otp, otpRows[0].otp);
    if (!otpMatch) {
      return res.status(400).json({ error: 'Invalid or expired OTP' });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(newPassword, salt);

    await db.query(
      'UPDATE users SET password_hash = $1 WHERE email = $2', [passwordHash, email.toLowerCase().trim()]
    );

    await db.query('DELETE FROM otps WHERE email = $1', [email]);
    res.status(200).json({ message: 'Password reset successfully. You can now log in.' });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ error: 'Server error during password reset' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// Contact Us / Bug Report  POST /api/auth/contact
// Public — no auth required, any valid email accepted.
// Body: { name, email, message, type: 'contact'|'bug', category? }
// ─────────────────────────────────────────────────────────────────────────────
router.post('/contact', async (req, res) => {
  const { name, email, message, type, category } = req.body;

  // Basic validation — message is always required; name required for contact
  if (!message || !message.trim()) {
    return res.status(400).json({ error: 'Message is required.' });
  }
  if (message.trim().length > 2000) {
    return res.status(400).json({ error: 'Message must be 2000 characters or fewer.' });
  }
  if (type !== 'bug' && !name?.trim()) {
    return res.status(400).json({ error: 'Name is required.' });
  }
  // Email is optional for bug reports, but if provided must look valid
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }

  const result = await sendContactEmail({
    name: name?.trim() || 'Anonymous',
    email: email?.trim() || '',
    message: message.trim(),
    type: type === 'bug' ? 'bug' : 'contact',
    category: category?.trim() || '',
  });

  if (!result.success) {
    return res.status(500).json({ error: 'Failed to send message. Please try again or email us directly.' });
  }

  res.status(200).json({ message: 'Message sent successfully!' });
});

// ─────────────────────────────────────────────────────────────────────────────
// Logout — clears the HttpOnly cookie.
// The client should also clear localStorage token/user after calling this.
// ─────────────────────────────────────────────────────────────────────────────
router.post('/logout', (req, res) => {
  res.clearCookie('cc_token', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
  });
  res.status(200).json({ message: 'Logged out' });
});

module.exports = router;
