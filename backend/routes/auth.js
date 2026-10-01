const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const db = require('../db');
const { sendOTP, sendCollegeRequestNotification, sendCollegeApprovedNotification, sendFacultyCodeRequestNotification, sendFacultyCodeIssuedEmail } = require('../utils/email');

const router = express.Router();

// ── Email domain classification ───────────────────────────────────────────────

// Tier 0A — Personal consumer email providers — always blocked
const PERSONAL_DOMAINS = new Set([
  'gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com',
  'icloud.com', 'protonmail.com', 'rediffmail.com', 'ymail.com',
  'live.com', 'msn.com', 'aol.com', 'zoho.com', 'mail.com',
]);

// Tier 0B — Disposable / temporary email providers — always blocked
const DISPOSABLE_DOMAINS = new Set([
  'guerrillamail.com', 'guerrillamail.net', 'guerrillamail.org',
  'tempmail.com', 'temp-mail.org', 'temp-mail.io', 'throwam.com',
  '10minutemail.com', '10minutemail.net', 'mailinator.com',
  'yopmail.com', 'sharklasers.com', 'trashmail.com', 'trashmail.net',
  'maildrop.cc', 'dispostable.com', 'fakeinbox.com', 'tempr.email',
  'getnada.com', 'spamgourmet.com', 'mytemp.email', 'tmpmail.net',
  'throwaway.email', 'spamherelots.com', 'mailnull.com', 'spamspot.com',
  'discard.email', 'mailnesia.com', 'mintemail.com', 'mt2015.com',
  'spam4.me', 'jetable.fr.nf', 'nomail.xl.cx', 'spamfree24.org',
]);

// Tier 1 — Known institutional TLD suffixes — auto-approved
const INSTITUTIONAL_SUFFIXES = [
  '.edu',     // US / international
  '.edu.in',  // Indian universities (e.g. @rkgit.edu.in)
  '.ac.in',   // Indian autonomous colleges (e.g. @jssaten.ac.in)
  '.ac.uk',   // UK universities
  '.ac.nz',   // New Zealand
  '.ac.za',   // South Africa
  '.ac.jp',   // Japan
  '.ac.ir',   // Iran
  '.edu.au',  // Australia
  '.edu.pk',  // Pakistan
  '.nic.in',  // Indian govt institutions
  '.res.in',  // Indian research institutes
  '.gov.in',  // Indian govt colleges
  '.co.in',   // Many private Indian colleges (e.g. @niet.co.in)
  '.org.in',  // Indian NGO / deemed colleges
  '.net.in',  // Some Indian private colleges
];

// Returns: 'personal' | 'disposable' | 'institutional' | 'unknown'
const classifyEmail = (email) => {
  if (typeof email !== 'string') return 'unknown';
  const lower = email.toLowerCase().trim();
  if (!lower.includes('@')) return 'unknown';
  const domain = lower.split('@')[1];
  if (!domain || domain.length < 3) return 'unknown';
  if (PERSONAL_DOMAINS.has(domain)) return 'personal';
  if (DISPOSABLE_DOMAINS.has(domain)) return 'disposable';
  if (INSTITUTIONAL_SUFFIXES.some((s) => lower.endsWith(s))) return 'institutional';
  return 'unknown';
};

// ─────────────────────────────────────────────────────────────────────────────
// 1. Send OTP
// ─────────────────────────────────────────────────────────────────────────────
router.post('/send-otp', async (req, res) => {
  const { email, departmentCode } = req.body;

  if (!email) {
    return res.status(400).json({ error: 'Email is required' });
  }

  // Faculty path — bypasses domain check, validated by department code
  if (!departmentCode) {
    const classification = classifyEmail(email);

    if (classification === 'personal') {
      return res.status(400).json({
        error: 'Personal email addresses (Gmail, Yahoo, etc.) are not allowed. Please use your college email.',
      });
    }

    if (classification === 'disposable') {
      return res.status(400).json({
        error: 'Temporary or disposable email addresses are not allowed. Please use your college email.',
      });
    }

    if (classification === 'unknown') {
      // Check if faculty has already registered this domain in institutions table
      const domain = email.toLowerCase().split('@')[1];
      try {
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
      } catch (err) {
        console.error('Domain lookup error:', err);
        return res.status(500).json({ error: 'Server error during domain verification' });
      }
    }
    // 'institutional' — auto-approved, falls through
  }

  // Faculty — verify department code exists
  if (departmentCode) {
    try {
      const { rows } = await db.query('SELECT id FROM institutions WHERE unique_code = $1', [departmentCode]);
      if (rows.length === 0) {
        return res.status(400).json({ error: 'Invalid department code. Request college code if missing.' });
      }
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: 'Database error while checking department code' });
    }
  }

  // Generate & send OTP
  const otp = crypto.randomInt(100000, 999999).toString();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  try {
    await db.query('DELETE FROM otps WHERE email = $1 OR expires_at < NOW()', [email]);
    await db.query(
      'INSERT INTO otps (email, otp, expires_at) VALUES ($1, $2, $3)',
      [email, otp, expiresAt]
    );

    const emailResult = await sendOTP(email, otp);
    if (!emailResult.success) {
      return res.status(500).json({ error: 'Failed to send OTP email' });
    }

    res.status(200).json({ message: 'OTP sent successfully' });
  } catch (err) {
    console.error(err);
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
    // Verify OTP
    const { rows: otpRows } = await db.query('SELECT * FROM otps WHERE email = $1 AND otp = $2', [email, otp]);
    if (otpRows.length === 0) {
      return res.status(400).json({ error: 'Invalid or expired OTP' });
    }
    if (new Date() > new Date(otpRows[0].expires_at)) {
      return res.status(400).json({ error: 'OTP has expired' });
    }

    // Check duplicate
    const { rows: userRows } = await db.query('SELECT id FROM users WHERE email = $1', [email]);
    if (userRows.length > 0) {
      return res.status(400).json({ error: 'User with this email already exists' });
    }

    const role = departmentCode ? 'faculty' : 'student';
    const domain = email.toLowerCase().split('@')[1];

    // ── Canonical college name ─────────────────────────────────────────────
    // Look up the institutions table by domain so both students and faculty
    // always store the same canonical college name regardless of what they typed.
    let canonicalCollegeName = collegeName || null;
    const { rows: instRows } = await db.query(
      `SELECT name FROM institutions WHERE domain_regex = $1 OR domain_regex ILIKE $2 LIMIT 1`,
      [domain, `%${domain}%`]
    );
    if (instRows.length > 0) canonicalCollegeName = instRows[0].name;

    // ── Canonical branch / department ─────────────────────────────────────
    // Run the same normalization used for faculty code generation so
    // "Information Technology", "IT", "Info Tech" all store as "IT".
    const canonicalBranch = branch ? normalizeDept(branch) : null;

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const { rows: newUser } = await db.query(
      `INSERT INTO users
       (full_name, email, password_hash, mobile, college_name, course, branch, grad_year, role, department_code)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id, full_name, email, role`,
      [fullName, email, passwordHash, mobile, canonicalCollegeName, course, canonicalBranch, gradYear, role, departmentCode || null]
    );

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

    res.status(201).json({
      message: 'Account created successfully',
      token,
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
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  try {
    const { rows } = await db.query('SELECT * FROM users WHERE email = $1', [email]);
    if (rows.length === 0) {
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    const user = rows[0];
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(400).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { userId: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(200).json({
      message: 'Login successful',
      token,
      user: { id: user.id, fullName: user.full_name, email: user.email, role: user.role },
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

// ── Department normalization map ──────────────────────────────────────────────
// Maps every known alias → canonical abbreviation used in the unique_code.
// Add more rows here as new departments appear.
const DEPT_ALIASES = {
  // Information Technology
  'information technology': 'IT',
  'info technology': 'IT',
  'info tech': 'IT',
  'infotech': 'IT',
  'it': 'IT',

  // Computer Science
  'computer science': 'CS',
  'computer science and engineering': 'CSE',
  'computer science & engineering': 'CSE',
  'computer science engineering': 'CSE',
  'cse': 'CSE',
  'cs': 'CS',

  // Electronics & Communication
  'electronics and communication engineering': 'ECE',
  'electronics & communication engineering': 'ECE',
  'electronics and communication': 'ECE',
  'electronics & communication': 'ECE',
  'ece': 'ECE',

  // Electrical Engineering
  'electrical engineering': 'EE',
  'electrical and electronics engineering': 'EEE',
  'electrical & electronics engineering': 'EEE',
  'eee': 'EEE',
  'ee': 'EE',

  // Mechanical Engineering
  'mechanical engineering': 'ME',
  'me': 'ME',

  // Civil Engineering
  'civil engineering': 'CE',
  'ce': 'CE',

  // Artificial Intelligence & Machine Learning
  'artificial intelligence and machine learning': 'AIML',
  'artificial intelligence & machine learning': 'AIML',
  'ai and ml': 'AIML',
  'ai & ml': 'AIML',
  'aiml': 'AIML',
  'ai/ml': 'AIML',

  // Data Science
  'data science': 'DS',
  'ds': 'DS',

  // Master of Computer Applications
  'master of computer applications': 'MCA',
  'mca': 'MCA',

  // Master of Business Administration
  'master of business administration': 'MBA',
  'mba': 'MBA',

  // Bachelor of Business Administration
  'bachelor of business administration': 'BBA',
  'bba': 'BBA',
};

// Returns the canonical department abbreviation, or derives one from initials
const normalizeDept = (department) => {
  const key = (department || '').trim().toLowerCase();
  if (DEPT_ALIASES[key]) return DEPT_ALIASES[key];
  // Fallback: take initials of each word, uppercase, max 4 chars
  return key.split(/\s+/)
    .map(w => w.replace(/[^a-z]/g, '')[0] || '')
    .join('').toUpperCase().slice(0, 4) || 'DEPT';
};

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
        error: `A department code already exists for ${normalizedDept} at your college. Contact your department to get the code — do not request again.`,
        code: existingInst[0].unique_code,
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

    // Add domain to institutions table
    await db.query(
      `INSERT INTO institutions (name, domain_regex) VALUES ($1, $2)
       ON CONFLICT DO NOTHING`,
      [request.college_name, request.domain]
    );

    // Mark request as approved
    await db.query(
      `UPDATE college_requests SET status = 'approved' WHERE approval_token = $1`,
      [token]
    );

    // Notify all pending requests from the same domain
    const { rows: pendingRows } = await db.query(
      `SELECT * FROM college_requests WHERE domain = $1 AND status = 'pending'`,
      [request.domain]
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

    // Also notify the original requester if not already in the loop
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

    await db.query('DELETE FROM otps WHERE email = $1 OR expires_at < NOW()', [email]);
    await db.query('INSERT INTO otps (email, otp, expires_at) VALUES ($1, $2, $3)', [email, otp, expiresAt]);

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
    const { rows: otpRows } = await db.query(
      'SELECT * FROM otps WHERE email = $1 AND otp = $2', [email, otp]
    );
    if (otpRows.length === 0) return res.status(400).json({ error: 'Invalid or expired OTP' });
    if (new Date() > new Date(otpRows[0].expires_at)) {
      return res.status(400).json({ error: 'OTP has expired' });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(newPassword, salt);

    const { rowCount } = await db.query(
      'UPDATE users SET password_hash = $1 WHERE email = $2', [passwordHash, email]
    );
    if (rowCount === 0) return res.status(404).json({ error: 'Account not found' });

    await db.query('DELETE FROM otps WHERE email = $1', [email]);
    res.status(200).json({ message: 'Password reset successfully. You can now log in.' });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ error: 'Server error during password reset' });
  }
});

module.exports = router;
