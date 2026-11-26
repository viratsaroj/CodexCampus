/**
 * Welcome email — sent once when a new user signs up for the first time.
 *
 * Sent from noreply@codexcampus.com via Resend.
 * Plain table-based HTML — renders in Gmail, Outlook, Apple Mail.
 *
 * All dynamic values are HTML-escaped to prevent injection.
 */

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function welcomeEmail({ appUrl, name }: { appUrl: string; name?: string | null }): string {
  const safeAppUrl = escapeHtml(appUrl)
  const greeting = name ? `Hi ${escapeHtml(name)},` : 'Welcome aboard,'

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Welcome to CodexCampus</title>
</head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background:#f1f5f9;padding:48px 16px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="max-width:520px;">

          <!-- Header -->
          <tr>
            <td style="background:#0f172a;border-radius:12px 12px 0 0;padding:28px 36px;">
              <p style="margin:0;font-size:20px;font-weight:700;color:#ffffff;letter-spacing:-0.3px;">
                CodexCampus
              </p>
              <p style="margin:4px 0 0;font-size:12px;color:#94a3b8;letter-spacing:0.5px;text-transform:uppercase;">
                Proof You Built It
              </p>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="background:#ffffff;padding:36px 36px 32px;border-left:1px solid #e2e8f0;border-right:1px solid #e2e8f0;">
              <h1 style="margin:0 0 8px;font-size:22px;font-weight:700;color:#0f172a;line-height:1.3;">
                ${greeting}
              </h1>
              <p style="margin:0 0 20px;font-size:15px;color:#475569;line-height:1.65;">
                You're now part of <strong style="color:#0f172a;">CodexCampus</strong> — the developer portfolio
                platform that lets you <em>prove</em> you understand the code you ship.
              </p>

              <!-- 3-step checklist -->
              <table width="100%" cellpadding="0" cellspacing="0" role="presentation"
                     style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:0;margin-bottom:28px;">
                <tr>
                  <td style="padding:20px 24px;">
                    <p style="margin:0 0 14px;font-size:13px;font-weight:600;color:#0f172a;text-transform:uppercase;letter-spacing:0.6px;">
                      Get started in 3 steps
                    </p>
                    <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
                      <tr>
                        <td style="padding:6px 0;font-size:14px;color:#334155;vertical-align:top;">
                          <span style="color:#4f46e5;font-weight:700;margin-right:10px;">1.</span>
                          Complete your profile &mdash; add your name, university, and handle
                        </td>
                      </tr>
                      <tr>
                        <td style="padding:6px 0;font-size:14px;color:#334155;vertical-align:top;">
                          <span style="color:#4f46e5;font-weight:700;margin-right:10px;">2.</span>
                          Import a GitHub repository or add a project manually
                        </td>
                      </tr>
                      <tr>
                        <td style="padding:6px 0;font-size:14px;color:#334155;vertical-align:top;">
                          <span style="color:#4f46e5;font-weight:700;margin-right:10px;">3.</span>
                          Write a comprehension log and earn your first verification badge
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- CTA -->
              <table cellpadding="0" cellspacing="0" role="presentation">
                <tr>
                  <td style="border-radius:8px;background:#4f46e5;">
                    <a href="${safeAppUrl}/dashboard"
                       style="display:inline-block;padding:14px 32px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">
                      Go to your dashboard &rarr;
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#f8fafc;border:1px solid #e2e8f0;border-top:0;border-radius:0 0 12px 12px;padding:20px 36px;">
              <p style="margin:0;font-size:12px;color:#94a3b8;line-height:1.6;">
                Questions? Reply to this email or reach us at
                <a href="mailto:support@codexcampus.com" style="color:#64748b;text-decoration:none;">support@codexcampus.com</a>.<br /><br />
                <a href="${safeAppUrl}" style="color:#64748b;text-decoration:none;">codexcampus.com</a>
                &nbsp;&middot;&nbsp;
                <a href="${safeAppUrl}/legal/privacy" style="color:#64748b;text-decoration:none;">Privacy Policy</a>
                &nbsp;&middot;&nbsp;
                <a href="${safeAppUrl}/legal/terms" style="color:#64748b;text-decoration:none;">Terms of Service</a>
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}
