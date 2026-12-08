const { Resend } = require('resend');
require('dotenv').config();

const resend = new Resend(process.env.RESEND_API_KEY);

// Use RESEND_FROM_EMAIL env var once you verify a sending domain in Resend.
// Until then Resend sandbox only delivers to the account owner's email.
// Set on Render: RESEND_FROM_EMAIL=noreply@yourdomain.com
const FROM = process.env.RESEND_FROM_EMAIL || 'CodexCampus <onboarding@resend.dev>';

// ── HTML escape — prevents injection in all email templates ──────────────────
const esc = (str) => String(str == null ? '' : str)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#x27;');

// ── Send OTP ─────────────────────────────────────────────────────────────────
const sendOTP = async (email, otp) => {
  try {
    const { data, error } = await resend.emails.send({
      from: FROM,
      to: [email],
      subject: 'Your CodexCampus Verification Code',
      html: `
        <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;background:#0f172a;border-radius:12px;color:#fff;">
          <h2 style="color:#22d3ee;margin:0 0 8px">CodexCampus</h2>
          <p style="color:#94a3b8;margin:0 0 24px;font-size:14px">Your one-time verification code</p>
          <div style="background:#1e293b;border-radius:10px;padding:24px;text-align:center;letter-spacing:10px;font-size:36px;font-weight:700;color:#22d3ee;">
            ${otp}
          </div>
          <p style="color:#64748b;font-size:13px;margin:20px 0 0">
            This code expires in <strong style="color:#94a3b8">10 minutes</strong>.<br/>
            If you didn't request this, please ignore this email.
          </p>
        </div>
      `,
    });
    if (error) { console.error('Resend OTP error:', error); return { success: false, error }; }
    return { success: true, data };
  } catch (err) {
    console.error('Email send failed:', err);
    return { success: false, error: err };
  }
};

// ── Notify admin of a new college access request ──────────────────────────────
const sendCollegeRequestNotification = async ({ studentName, studentEmail, collegeName, domain, message, approveUrl }) => {
  const adminEmail = process.env.ADMIN_EMAIL || 'codexcampushq@gmail.com';
  try {
    const { data, error } = await resend.emails.send({
      from: FROM,
      to: [adminEmail],
      subject: `[CodexCampus] College Access Request — ${esc(collegeName)} (@${esc(domain)})`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;background:#0f172a;border-radius:12px;color:#fff;">
          <h2 style="color:#22d3ee;margin:0 0 4px">New College Access Request</h2>
          <p style="color:#64748b;font-size:13px;margin:0 0 24px">Someone wants to bring their college onto CodexCampus</p>

          <table style="width:100%;border-collapse:collapse;margin-bottom:24px;">
            <tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b;width:140px">Student Name</td><td style="color:#fff;font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b">${esc(studentName)}</td></tr>
            <tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b">Student Email</td><td style="color:#22d3ee;font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b">${esc(studentEmail)}</td></tr>
            <tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b">College Name</td><td style="color:#fff;font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b">${esc(collegeName)}</td></tr>
            <tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b">Domain</td><td style="color:#a78bfa;font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b">@${esc(domain)}</td></tr>
            ${message ? `<tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;vertical-align:top">Message</td><td style="color:#cbd5e1;font-size:13px;padding:8px 0">${esc(message)}</td></tr>` : ''}
          </table>

          <a href="${approveUrl}" style="display:inline-block;padding:14px 28px;background:linear-gradient(90deg,#06b6d4,#3b82f6);color:#fff;text-decoration:none;border-radius:8px;font-weight:700;font-size:15px;">
            ✅ Approve This College
          </a>
          <p style="color:#475569;font-size:12px;margin:16px 0 0">
            Clicking approve will add <strong style="color:#94a3b8">@${esc(domain)}</strong> to the approved institutions list
            and automatically notify ${esc(studentEmail)} that they can now register.
          </p>
        </div>
      `,
    });
    if (error) { console.error('Resend admin notification error:', error); return { success: false, error }; }
    return { success: true, data };
  } catch (err) {
    console.error('Admin notification failed:', err);
    return { success: false, error: err };
  }
};

// ── Notify student that their college has been approved ───────────────────────
const sendCollegeApprovedNotification = async ({ studentEmail, studentName, collegeName, domain }) => {
  try {
    const { data, error } = await resend.emails.send({
      from: FROM,
      to: [studentEmail],
      subject: `Your college is now on CodexCampus — Welcome, ${esc(studentName)}!`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;background:#0f172a;border-radius:12px;color:#fff;">
          <h2 style="color:#22d3ee;margin:0 0 4px">Great news, ${esc(studentName)}!</h2>
          <p style="color:#94a3b8;font-size:14px;margin:0 0 24px">
            <strong style="color:#fff">${esc(collegeName)}</strong> has been approved on CodexCampus.
            All students with a <strong style="color:#a78bfa">@${esc(domain)}</strong> email can now register.
          </p>
          <a href="${process.env.FRONTEND_URL || 'http://localhost:5173'}" style="display:inline-block;padding:14px 28px;background:linear-gradient(90deg,#06b6d4,#3b82f6);color:#fff;text-decoration:none;border-radius:8px;font-weight:700;font-size:15px;">
            Register Now →
          </a>
          <p style="color:#475569;font-size:12px;margin:20px 0 0">
            Head back to CodexCampus and sign up with your college email to get started.
          </p>
        </div>
      `,
    });
    if (error) { console.error('Resend approval email error:', error); return { success: false, error }; }
    return { success: true, data };
  } catch (err) {
    console.error('Approval email failed:', err);
    return { success: false, error: err };
  }
};

// ── Notify admin of a new faculty / department code request (one-click issue) ─
const sendFacultyCodeRequestNotification = async ({ facultyName, facultyEmail, collegeName, department, domain, message, issueUrl, previewCode }) => {
  const adminEmail = process.env.ADMIN_EMAIL || 'codexcampushq@gmail.com';
  try {
    const { data, error } = await resend.emails.send({
      from: FROM,
      to: [adminEmail],
      subject: `[CodexCampus] Faculty Code Request — ${esc(collegeName)} · ${esc(department)} (@${esc(domain)})`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;background:#0f172a;border-radius:12px;color:#fff;">
          <h2 style="color:#818cf8;margin:0 0 4px">New Faculty / Department Code Request</h2>
          <p style="color:#64748b;font-size:13px;margin:0 0 24px">A faculty member wants to bring their department onto CodexCampus</p>

          <table style="width:100%;border-collapse:collapse;margin-bottom:24px;">
            <tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b;width:160px">Faculty Name</td><td style="color:#fff;font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b">${esc(facultyName)}</td></tr>
            <tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b">Faculty Email</td><td style="color:#818cf8;font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b">${esc(facultyEmail)}</td></tr>
            <tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b">College / University</td><td style="color:#fff;font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b">${esc(collegeName)}</td></tr>
            <tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b">Department</td><td style="color:#22d3ee;font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b">${esc(department)}</td></tr>
            <tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b">Email Domain</td><td style="color:#a78bfa;font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b">@${esc(domain)}</td></tr>
            <tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b">Auto Code</td><td style="color:#22d3ee;font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b;font-family:monospace;">${esc(previewCode)}</td></tr>
            ${message ? `<tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;vertical-align:top">Message</td><td style="color:#cbd5e1;font-size:13px;padding:8px 0">${esc(message)}</td></tr>` : ''}
          </table>

          <p style="color:#94a3b8;font-size:14px;margin:0 0 20px">
            Click the button below to automatically issue the code <strong style="color:#22d3ee;font-family:monospace;">${esc(previewCode)}</strong>,
            register the <strong style="color:#fff">@${esc(domain)}</strong> domain, and email
            <strong style="color:#818cf8">${esc(facultyEmail)}</strong> their code instantly.
          </p>

          <a href="${issueUrl}" style="display:inline-block;padding:14px 28px;background:linear-gradient(90deg,#6366f1,#818cf8);color:#fff;text-decoration:none;border-radius:8px;font-weight:700;font-size:15px;">
            🎓 Issue Department Code
          </a>

          <p style="color:#475569;font-size:12px;margin:20px 0 0">
            Clicking the button will add <strong style="color:#94a3b8">@${esc(domain)}</strong> to institutions,
            generate the code automatically, and notify ${esc(facultyEmail)} by email — no manual steps needed.
          </p>
        </div>
      `,
    });
    if (error) { console.error('Faculty code request email error:', error); return { success: false, error }; }
    return { success: true, data };
  } catch (err) {
    console.error('Faculty code request email failed:', err);
    return { success: false, error: err };
  }
};

// ── Email faculty their issued department code ────────────────────────────────
const sendFacultyCodeIssuedEmail = async ({ facultyEmail, facultyName, collegeName, department, code, domain }) => {
  const emailDomain = domain || facultyEmail.split('@')[1];
  try {
    const { data, error } = await resend.emails.send({
      from: FROM,
      to: [facultyEmail],
      subject: `Your CodexCampus Department Code — ${code}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;background:#0f172a;border-radius:12px;color:#fff;">
          <h2 style="color:#818cf8;margin:0 0 4px">Your Department Code is Ready!</h2>
          <p style="color:#94a3b8;font-size:14px;margin:0 0 24px">
            Hi <strong style="color:#fff">${esc(facultyName)}</strong>, your CodexCampus department code for
            <strong style="color:#fff">${esc(collegeName)}</strong> · ${esc(department)} has been issued.
          </p>

          <div style="background:#1e293b;border-radius:10px;padding:24px;text-align:center;margin-bottom:24px;">
            <p style="color:#64748b;font-size:12px;margin:0 0 8px;text-transform:uppercase;letter-spacing:2px;">Your Department Code</p>
            <div style="font-family:monospace;font-size:28px;font-weight:700;color:#22d3ee;letter-spacing:4px;">${esc(code)}</div>
          </div>

          <p style="color:#94a3b8;font-size:14px;margin:0 0 8px">To register on CodexCampus:</p>
          <ol style="color:#94a3b8;font-size:14px;padding-left:20px;margin:0 0 24px;line-height:1.8;">
            <li>Go to CodexCampus and click <strong style="color:#fff">Login / Sign Up</strong></li>
            <li>Choose <strong style="color:#818cf8">I'm Faculty / Department</strong></li>
            <li>Enter your department code: <code style="background:#1e293b;padding:2px 6px;border-radius:4px;color:#22d3ee">${esc(code)}</code></li>
            <li>Enter your college email and complete registration</li>
          </ol>

          <a href="${process.env.FRONTEND_URL || 'http://localhost:5173'}" style="display:inline-block;padding:14px 28px;background:linear-gradient(90deg,#6366f1,#818cf8);color:#fff;text-decoration:none;border-radius:8px;font-weight:700;font-size:15px;">
            Register Now →
          </a>

          <p style="color:#475569;font-size:12px;margin:20px 0 0">
            Students from <strong style="color:#94a3b8">@${emailDomain}</strong> will also be able to
            join CodexCampus once you've registered your department.
          </p>
        </div>
      `,
    });
    if (error) { console.error('Faculty code issued email error:', error); return { success: false, error }; }
    return { success: true, data };
  } catch (err) {
    console.error('Faculty code issued email failed:', err);
    return { success: false, error: err };
  }
};

// ── Contact Us / Bug Report — forwards message to admin inbox ─────────────────
const sendContactEmail = async ({ name, email, message, type, category }) => {
  const adminEmail = process.env.ADMIN_EMAIL || 'codexcampushq@gmail.com';
  const isBug = type === 'bug';
  const subject = isBug
    ? `[BUG REPORT] ${category || 'General'} — from ${email}`
    : `[CodexCampus] Message from ${name} <${email}>`;
  const accentColor = isBug ? '#f87171' : '#22d3ee';
  const headerLabel = isBug ? '🐛 Bug / Issue Report' : '✉️ Contact Us Message';

  try {
    const { data, error } = await resend.emails.send({
      from: FROM,
      to: [adminEmail],
      subject,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:32px 24px;background:#0f172a;border-radius:12px;color:#fff;">
          <h2 style="color:${accentColor};margin:0 0 4px">${headerLabel}</h2>
          <p style="color:#64748b;font-size:13px;margin:0 0 24px">Received via CodexCampus</p>

          <table style="width:100%;border-collapse:collapse;margin-bottom:24px;">
            ${!isBug ? `<tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b;width:120px">Name</td><td style="color:#fff;font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b">${esc(name)}</td></tr>` : ''}
            <tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b;width:120px">Email</td><td style="color:${accentColor};font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b">${esc(email) || '—'}</td></tr>
            ${isBug ? `<tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b">Category</td><td style="color:#fff;font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b">${esc(category) || '—'}</td></tr>` : ''}
          </table>

          <div style="background:#1e293b;border-radius:8px;padding:16px;margin-bottom:16px;">
            <p style="color:#64748b;font-size:12px;margin:0 0 8px;text-transform:uppercase;letter-spacing:1px;">Message</p>
            <p style="color:#e2e8f0;font-size:14px;margin:0;line-height:1.6;white-space:pre-wrap;">${esc(message)}</p>
          </div>

          <p style="color:#475569;font-size:12px;margin:0">
            Reply directly to this email or at <strong style="color:#94a3b8">${esc(email) || 'no email provided'}</strong>.
          </p>
        </div>
      `,
    });
    if (error) { console.error('Contact email error:', error); return { success: false, error }; }
    return { success: true, data };
  } catch (err) {
    console.error('Contact email failed:', err);
    return { success: false, error: err };
  }
};

// ── Notify admin of a new contribution / collaboration request ────────────────
const sendContributionRequestEmail = async ({
  projectTitle, projectId,
  fullName, personalEmail, collegeEmail, mobile, currentYear, collegeName, message,
}) => {
  const adminEmail = process.env.ADMIN_EMAIL || 'codexcampushq@gmail.com';
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
  try {
    const { data, error } = await resend.emails.send({
      from: FROM,
      to: [adminEmail],
      subject: `[CodexCampus] Contribution Request — ${esc(projectTitle)}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;background:#0f172a;border-radius:12px;color:#fff;">
          <h2 style="color:#22d3ee;margin:0 0 4px">New Contribution Request</h2>
          <p style="color:#64748b;font-size:13px;margin:0 0 24px">Someone wants to contribute to a CodexCampusHQ project</p>

          <div style="background:#1e293b;border-radius:8px;padding:12px 16px;margin-bottom:20px;">
            <p style="color:#64748b;font-size:11px;margin:0 0 4px;text-transform:uppercase;letter-spacing:1px;">Project</p>
            <a href="${frontendUrl}/project/${projectId}" style="color:#22d3ee;font-size:15px;font-weight:600;text-decoration:none;">${esc(projectTitle)}</a>
          </div>

          <table style="width:100%;border-collapse:collapse;margin-bottom:24px;">
            <tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b;width:160px">Full Name</td><td style="color:#fff;font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b">${esc(fullName)}</td></tr>
            <tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b">Personal Email</td><td style="color:#22d3ee;font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b">${esc(personalEmail)}</td></tr>
            ${collegeEmail ? `<tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b">College Email</td><td style="color:#a78bfa;font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b">${esc(collegeEmail)}</td></tr>` : ''}
            <tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b">Mobile</td><td style="color:#fff;font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b">${esc(mobile)}</td></tr>
            <tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b">Year of Study</td><td style="color:#fff;font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b">${esc(currentYear)}</td></tr>
            ${collegeName ? `<tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b">College</td><td style="color:#fff;font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b">${esc(collegeName)}</td></tr>` : ''}
            ${message ? `<tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;vertical-align:top">Message</td><td style="color:#cbd5e1;font-size:13px;padding:8px 0">${esc(message)}</td></tr>` : ''}
          </table>

          <p style="color:#475569;font-size:12px;margin:0">
            View all contribution requests in the
            <a href="${frontendUrl}/dashboard" style="color:#22d3ee;">Super Admin Panel → Contributions</a> tab.
          </p>
        </div>
      `,
    });
    if (error) { console.error('Contribution request email error:', error); return { success: false, error }; }
    return { success: true, data };
  } catch (err) {
    console.error('Contribution request email failed:', err);
    return { success: false, error: err };
  }
};

// ── Notify admin of a new maintainer application ─────────────────────────────
const sendMaintainRequestEmail = async ({
  projectTitle, projectId,
  fullName, personalEmail, collegeEmail, mobile, currentYear, collegeName, message,
}) => {
  const adminEmail = process.env.ADMIN_EMAIL || 'codexcampushq@gmail.com';
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
  try {
    const { data, error } = await resend.emails.send({
      from: FROM,
      to: [adminEmail],
      subject: `[CodexCampus] Maintainer Application — ${esc(projectTitle)}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;background:#0f172a;border-radius:12px;color:#fff;">
          <h2 style="color:#f59e0b;margin:0 0 4px">New Maintainer Application</h2>
          <p style="color:#64748b;font-size:13px;margin:0 0 24px">Someone wants to maintain a CodexCampusHQ project</p>

          <div style="background:#1e293b;border-radius:8px;padding:12px 16px;margin-bottom:20px;">
            <p style="color:#64748b;font-size:11px;margin:0 0 4px;text-transform:uppercase;letter-spacing:1px;">Project</p>
            <a href="${frontendUrl}/project/${projectId}" style="color:#f59e0b;font-size:15px;font-weight:600;text-decoration:none;">${esc(projectTitle)}</a>
          </div>

          <table style="width:100%;border-collapse:collapse;margin-bottom:24px;">
            <tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b;width:160px">Full Name</td><td style="color:#fff;font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b">${esc(fullName)}</td></tr>
            <tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b">Personal Email</td><td style="color:#f59e0b;font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b">${esc(personalEmail)}</td></tr>
            ${collegeEmail ? `<tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b">College Email</td><td style="color:#a78bfa;font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b">${esc(collegeEmail)}</td></tr>` : ''}
            <tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b">Mobile</td><td style="color:#fff;font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b">${esc(mobile)}</td></tr>
            <tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b">Year of Study</td><td style="color:#fff;font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b">${esc(currentYear)}</td></tr>
            ${collegeName ? `<tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b">College</td><td style="color:#fff;font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b">${esc(collegeName)}</td></tr>` : ''}
            ${message ? `<tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;vertical-align:top">Why Maintain</td><td style="color:#cbd5e1;font-size:13px;padding:8px 0">${esc(message)}</td></tr>` : ''}
          </table>

          <p style="color:#475569;font-size:12px;margin:0">
            Review this application in the
            <a href="${frontendUrl}/dashboard" style="color:#f59e0b;">Super Admin Panel → Maintainer Applications</a> tab.
          </p>
        </div>
      `,
    });
    if (error) { console.error('Maintain request email error:', error); return { success: false, error }; }
    return { success: true, data };
  } catch (err) {
    console.error('Maintain request email failed:', err);
    return { success: false, error: err };
  }
};

// ── Notify applicant of their maintainer application status change ─────────────
const sendMaintainStatusEmail = async ({ toEmail, fullName, projectTitle, status, adminNote }) => {
  const configs = {
    accepted: {
      subject: `🎉 Maintainer Application Accepted — ${esc(projectTitle)}`,
      color: '#10b981',
      heading: `Congratulations, ${esc(fullName)}!`,
      body: `Your application to maintain <strong style="color:#fff">${esc(projectTitle)}</strong> has been <strong style="color:#10b981">accepted</strong>. 🎉<br/><br/>
        The CodexCampus team will reach out to you shortly with next steps, access details, and onboarding information.<br/><br/>
        Thank you for your enthusiasm and willingness to contribute — we're excited to have you on board!`,
    },
    reviewed: {
      subject: `Your Maintainer Application is Under Review — ${esc(projectTitle)}`,
      color: '#3b82f6',
      heading: `Hi ${esc(fullName)},`,
      body: `Your application to maintain <strong style="color:#fff">${esc(projectTitle)}</strong> is currently <strong style="color:#3b82f6">under review</strong> by the CodexCampus team.<br/><br/>
        We're carefully evaluating your application and will get back to you soon. No action is needed from your side right now.<br/><br/>
        Thank you for your patience — we appreciate your interest!`,
    },
    rejected: {
      subject: `Maintainer Application Update — ${esc(projectTitle)}`,
      color: '#f43f5e',
      heading: `Hi ${esc(fullName)},`,
      body: `Thank you for applying to maintain <strong style="color:#fff">${esc(projectTitle)}</strong>.<br/><br/>
        After careful review, we're unable to move forward with your application at this time. This does not reflect on your skills or potential — we receive many strong applications and the decision is often based on project-specific fit.<br/><br/>
        We warmly encourage you to explore other open projects on CodexCampus, keep building, and apply again in the future. You're always welcome here!`,
    },
  };

  const cfg = configs[status];
  if (!cfg) return { success: false, error: 'Unknown status' };

  try {
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const { data, error } = await resend.emails.send({
      from: FROM,
      to: [toEmail],
      subject: cfg.subject,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:32px 24px;background:#0f172a;border-radius:12px;color:#fff;">
          <h2 style="color:${cfg.color};margin:0 0 4px">${cfg.heading}</h2>
          <p style="color:#94a3b8;font-size:14px;margin:0 0 24px;line-height:1.7;">${cfg.body}</p>

          ${adminNote ? `
          <div style="background:#1e293b;border-radius:8px;padding:14px 16px;margin-bottom:20px;">
            <p style="color:#64748b;font-size:11px;margin:0 0 6px;text-transform:uppercase;letter-spacing:1px;">Note from Team</p>
            <p style="color:#e2e8f0;font-size:14px;margin:0;line-height:1.6;">${esc(adminNote)}</p>
          </div>` : ''}

          <a href="${frontendUrl}/explore" style="display:inline-block;padding:12px 24px;background:linear-gradient(90deg,#f59e0b,#f97316);color:#fff;text-decoration:none;border-radius:8px;font-weight:700;font-size:14px;">
            Explore More Projects →
          </a>

          <p style="color:#475569;font-size:12px;margin:20px 0 0">
            — The CodexCampus Team
          </p>
        </div>
      `,
    });
    if (error) { console.error('Maintain status email error:', error); return { success: false, error }; }
    return { success: true, data };
  } catch (err) {
    console.error('Maintain status email failed:', err);
    return { success: false, error: err };
  }
};

// ── Notify applicant of their contribution request status change ──────────────
const sendContributionStatusEmail = async ({ toEmail, fullName, projectTitle, status, adminNote }) => {
  const configs = {
    accepted: {
      subject: `🎉 Contribution Request Accepted — ${esc(projectTitle)}`,
      color: '#10b981',
      heading: `Congratulations, ${esc(fullName)}!`,
      body: `Your request to contribute to <strong style="color:#fff">${esc(projectTitle)}</strong> has been <strong style="color:#10b981">accepted</strong>. 🎉<br/><br/>
        The CodexCampus team will reach out to you with collaboration details shortly.<br/><br/>
        Thank you for your enthusiasm — we're excited to work with you!`,
    },
    reviewed: {
      subject: `Your Contribution Request is Under Review — ${esc(projectTitle)}`,
      color: '#3b82f6',
      heading: `Hi ${esc(fullName)},`,
      body: `Your request to contribute to <strong style="color:#fff">${esc(projectTitle)}</strong> is <strong style="color:#3b82f6">under review</strong>.<br/><br/>
        The team is evaluating your request carefully. We'll get back to you soon — no action needed right now.<br/><br/>
        Thanks for your patience and interest!`,
    },
    rejected: {
      subject: `Contribution Request Update — ${esc(projectTitle)}`,
      color: '#f43f5e',
      heading: `Hi ${esc(fullName)},`,
      body: `Thank you for your interest in contributing to <strong style="color:#fff">${esc(projectTitle)}</strong>.<br/><br/>
        After review, we're unable to move forward with your request at this time. This isn't a reflection of your ability — project needs change, and we encourage you to explore other open opportunities on CodexCampus.<br/><br/>
        Keep building and don't hesitate to apply again. We'd love to have you contribute in the future!`,
    },
  };

  const cfg = configs[status];
  if (!cfg) return { success: false, error: 'Unknown status' };

  try {
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const { data, error } = await resend.emails.send({
      from: FROM,
      to: [toEmail],
      subject: cfg.subject,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:32px 24px;background:#0f172a;border-radius:12px;color:#fff;">
          <h2 style="color:${cfg.color};margin:0 0 4px">${cfg.heading}</h2>
          <p style="color:#94a3b8;font-size:14px;margin:0 0 24px;line-height:1.7;">${cfg.body}</p>

          ${adminNote ? `
          <div style="background:#1e293b;border-radius:8px;padding:14px 16px;margin-bottom:20px;">
            <p style="color:#64748b;font-size:11px;margin:0 0 6px;text-transform:uppercase;letter-spacing:1px;">Note from Team</p>
            <p style="color:#e2e8f0;font-size:14px;margin:0;line-height:1.6;">${esc(adminNote)}</p>
          </div>` : ''}

          <a href="${frontendUrl}/explore" style="display:inline-block;padding:12px 24px;background:linear-gradient(90deg,#06b6d4,#3b82f6);color:#fff;text-decoration:none;border-radius:8px;font-weight:700;font-size:14px;">
            Explore More Projects →
          </a>

          <p style="color:#475569;font-size:12px;margin:20px 0 0">
            — The CodexCampus Team
          </p>
        </div>
      `,
    });
    if (error) { console.error('Contribution status email error:', error); return { success: false, error }; }
    return { success: true, data };
  } catch (err) {
    console.error('Contribution status email failed:', err);
    return { success: false, error: err };
  }
};

module.exports = {
  sendOTP,
  sendCollegeRequestNotification,
  sendCollegeApprovedNotification,
  sendFacultyCodeRequestNotification,
  sendFacultyCodeIssuedEmail,
  sendContactEmail,
  sendContributionRequestEmail,
  sendMaintainRequestEmail,
  sendMaintainStatusEmail,
  sendContributionStatusEmail,
};
