const { Resend } = require('resend');
require('dotenv').config();

const resend = new Resend(process.env.RESEND_API_KEY);

// Use RESEND_FROM_EMAIL env var once you verify a sending domain in Resend.
// Until then Resend sandbox only delivers to the account owner's email.
// Set on Render: RESEND_FROM_EMAIL=noreply@yourdomain.com
const FROM = process.env.RESEND_FROM_EMAIL || 'CodexCampus <onboarding@resend.dev>';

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
      subject: `[CodexCampus] College Access Request — ${collegeName} (@${domain})`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;background:#0f172a;border-radius:12px;color:#fff;">
          <h2 style="color:#22d3ee;margin:0 0 4px">New College Access Request</h2>
          <p style="color:#64748b;font-size:13px;margin:0 0 24px">Someone wants to bring their college onto CodexCampus</p>

          <table style="width:100%;border-collapse:collapse;margin-bottom:24px;">
            <tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b;width:140px">Student Name</td><td style="color:#fff;font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b">${studentName}</td></tr>
            <tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b">Student Email</td><td style="color:#22d3ee;font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b">${studentEmail}</td></tr>
            <tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b">College Name</td><td style="color:#fff;font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b">${collegeName}</td></tr>
            <tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b">Domain</td><td style="color:#a78bfa;font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b">@${domain}</td></tr>
            ${message ? `<tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;vertical-align:top">Message</td><td style="color:#cbd5e1;font-size:13px;padding:8px 0">${message}</td></tr>` : ''}
          </table>

          <a href="${approveUrl}" style="display:inline-block;padding:14px 28px;background:linear-gradient(90deg,#06b6d4,#3b82f6);color:#fff;text-decoration:none;border-radius:8px;font-weight:700;font-size:15px;">
            ✅ Approve This College
          </a>
          <p style="color:#475569;font-size:12px;margin:16px 0 0">
            Clicking approve will add <strong style="color:#94a3b8">@${domain}</strong> to the approved institutions list
            and automatically notify ${studentEmail} that they can now register.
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
      subject: `Your college is now on CodexCampus — Welcome, ${studentName}!`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;background:#0f172a;border-radius:12px;color:#fff;">
          <h2 style="color:#22d3ee;margin:0 0 4px">Great news, ${studentName}!</h2>
          <p style="color:#94a3b8;font-size:14px;margin:0 0 24px">
            <strong style="color:#fff">${collegeName}</strong> has been approved on CodexCampus.
            All students with a <strong style="color:#a78bfa">@${domain}</strong> email can now register.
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
      subject: `[CodexCampus] Faculty Code Request — ${collegeName} · ${department} (@${domain})`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;background:#0f172a;border-radius:12px;color:#fff;">
          <h2 style="color:#818cf8;margin:0 0 4px">New Faculty / Department Code Request</h2>
          <p style="color:#64748b;font-size:13px;margin:0 0 24px">A faculty member wants to bring their department onto CodexCampus</p>

          <table style="width:100%;border-collapse:collapse;margin-bottom:24px;">
            <tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b;width:160px">Faculty Name</td><td style="color:#fff;font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b">${facultyName}</td></tr>
            <tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b">Faculty Email</td><td style="color:#818cf8;font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b">${facultyEmail}</td></tr>
            <tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b">College / University</td><td style="color:#fff;font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b">${collegeName}</td></tr>
            <tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b">Department</td><td style="color:#22d3ee;font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b">${department}</td></tr>
            <tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b">Email Domain</td><td style="color:#a78bfa;font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b">@${domain}</td></tr>
            <tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;border-bottom:1px solid #1e293b">Auto Code</td><td style="color:#22d3ee;font-size:14px;padding:8px 0;border-bottom:1px solid #1e293b;font-family:monospace;">${previewCode}</td></tr>
            ${message ? `<tr><td style="color:#94a3b8;font-size:13px;padding:8px 0;vertical-align:top">Message</td><td style="color:#cbd5e1;font-size:13px;padding:8px 0">${message}</td></tr>` : ''}
          </table>

          <p style="color:#94a3b8;font-size:14px;margin:0 0 20px">
            Click the button below to automatically issue the code <strong style="color:#22d3ee;font-family:monospace;">${previewCode}</strong>,
            register the <strong style="color:#fff">@${domain}</strong> domain, and email
            <strong style="color:#818cf8">${facultyEmail}</strong> their code instantly.
          </p>

          <a href="${issueUrl}" style="display:inline-block;padding:14px 28px;background:linear-gradient(90deg,#6366f1,#818cf8);color:#fff;text-decoration:none;border-radius:8px;font-weight:700;font-size:15px;">
            🎓 Issue Department Code
          </a>

          <p style="color:#475569;font-size:12px;margin:20px 0 0">
            Clicking the button will add <strong style="color:#94a3b8">@${domain}</strong> to institutions,
            generate the code automatically, and notify ${facultyEmail} by email — no manual steps needed.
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
const sendFacultyCodeIssuedEmail = async ({ facultyEmail, facultyName, collegeName, department, code }) => {
  try {
    const { data, error } = await resend.emails.send({
      from: FROM,
      to: [facultyEmail],
      subject: `Your CodexCampus Department Code — ${code}`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;background:#0f172a;border-radius:12px;color:#fff;">
          <h2 style="color:#818cf8;margin:0 0 4px">Your Department Code is Ready!</h2>
          <p style="color:#94a3b8;font-size:14px;margin:0 0 24px">
            Hi <strong style="color:#fff">${facultyName}</strong>, your CodexCampus department code for
            <strong style="color:#fff">${collegeName}</strong> · ${department} has been issued.
          </p>

          <div style="background:#1e293b;border-radius:10px;padding:24px;text-align:center;margin-bottom:24px;">
            <p style="color:#64748b;font-size:12px;margin:0 0 8px;text-transform:uppercase;letter-spacing:2px;">Your Department Code</p>
            <div style="font-family:monospace;font-size:28px;font-weight:700;color:#22d3ee;letter-spacing:4px;">${code}</div>
          </div>

          <p style="color:#94a3b8;font-size:14px;margin:0 0 8px">To register on CodexCampus:</p>
          <ol style="color:#94a3b8;font-size:14px;padding-left:20px;margin:0 0 24px;line-height:1.8;">
            <li>Go to CodexCampus and click <strong style="color:#fff">Login / Sign Up</strong></li>
            <li>Choose <strong style="color:#818cf8">I'm Faculty / Department</strong></li>
            <li>Enter your department code: <code style="background:#1e293b;padding:2px 6px;border-radius:4px;color:#22d3ee">${code}</code></li>
            <li>Enter your college email and complete registration</li>
          </ol>

          <a href="${process.env.FRONTEND_URL || 'http://localhost:5173'}" style="display:inline-block;padding:14px 28px;background:linear-gradient(90deg,#6366f1,#818cf8);color:#fff;text-decoration:none;border-radius:8px;font-weight:700;font-size:15px;">
            Register Now →
          </a>

          <p style="color:#475569;font-size:12px;margin:20px 0 0">
            Students from <strong style="color:#94a3b8">@${domain || facultyEmail.split('@')[1]}</strong> will also be able to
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

module.exports = { sendOTP, sendCollegeRequestNotification, sendCollegeApprovedNotification, sendFacultyCodeRequestNotification, sendFacultyCodeIssuedEmail };
