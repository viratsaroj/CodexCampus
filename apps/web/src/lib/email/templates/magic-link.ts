/**
 * Magic-link / sign-in email template.
 *
 * Sent from noreply@codexcampus.com via Resend.
 * Plain table-based HTML — renders in Gmail, Outlook, Apple Mail.
 *
 * URL is HTML-escaped to prevent injection if ever generated externally.
 */

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function magicLinkEmail({ url, appUrl }: { url: string; appUrl: string }): string {
  const safeUrl = escapeHtml(url)
  const safeAppUrl = escapeHtml(appUrl)

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Sign in to CodexCampus</title>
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
                Your sign-in link
              </h1>
              <p style="margin:0 0 28px;font-size:15px;color:#475569;line-height:1.65;">
                Click the button below to sign in to CodexCampus. This link expires in
                <strong style="color:#0f172a;">1 hour</strong> and can only be used once.
              </p>

              <!-- CTA button -->
              <table cellpadding="0" cellspacing="0" role="presentation" style="margin-bottom:28px;">
                <tr>
                  <td style="border-radius:8px;background:#4f46e5;">
                    <a href="${safeUrl}"
                       style="display:inline-block;padding:14px 32px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;letter-spacing:-0.1px;">
                      Sign in to CodexCampus &rarr;
                    </a>
                  </td>
                </tr>
              </table>

              <!-- Fallback link -->
              <p style="margin:0;font-size:12px;color:#94a3b8;line-height:1.6;">
                Button not working? Copy and paste this link into your browser:<br />
                <a href="${safeUrl}" style="color:#4f46e5;word-break:break-all;font-size:12px;">${safeUrl}</a>
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#f8fafc;border:1px solid #e2e8f0;border-top:0;border-radius:0 0 12px 12px;padding:20px 36px;">
              <p style="margin:0;font-size:12px;color:#94a3b8;line-height:1.6;">
                If you didn't request this link, you can safely ignore this email — your account is not affected.<br /><br />
                <a href="${safeAppUrl}" style="color:#64748b;text-decoration:none;">codexcampus.com</a>
                &nbsp;&middot;&nbsp;
                <a href="mailto:support@codexcampus.com" style="color:#64748b;text-decoration:none;">support@codexcampus.com</a>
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
