/**
 * Magic-link email template.
 *
 * Plain HTML only — no images, no external CSS, no tracking pixels.
 * Renders correctly in Gmail, Outlook, Apple Mail.
 *
 * Note: Supabase Auth sends the magic-link email natively via its SMTP config
 * (configured to use Resend). This template is used for custom transactional
 * emails (badge alerts, welcome email) that we send directly via Resend.
 */
export function magicLinkEmail({ url, appUrl }: { url: string; appUrl: string }): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Sign in to CodexCampus</title>
</head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:-apple-system,'Segoe UI',system-ui,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background:#f8fafc;padding:40px 0;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="max-width:520px;background:#ffffff;border-radius:12px;border:1px solid #e2e8f0;padding:40px;">

          <!-- Logo -->
          <tr>
            <td style="padding-bottom:24px;border-bottom:1px solid #e2e8f0;">
              <p style="margin:0;font-size:18px;font-weight:700;color:#0f172a;">CodexCampus</p>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:28px 0 24px;">
              <h1 style="margin:0 0 12px;font-size:20px;font-weight:700;color:#0f172a;line-height:1.3;">
                Sign in to CodexCampus
              </h1>
              <p style="margin:0 0 24px;font-size:15px;color:#475569;line-height:1.6;">
                Click the button below to sign in. This link expires in 1 hour and can only be used once.
              </p>

              <!-- CTA button -->
              <table cellpadding="0" cellspacing="0" role="presentation">
                <tr>
                  <td style="border-radius:8px;background:#4f46e5;">
                    <a href="${url}" style="display:inline-block;padding:12px 28px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">
                      Sign in to CodexCampus
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin:20px 0 0;font-size:13px;color:#94a3b8;">
                Or copy this link into your browser:<br />
                <a href="${url}" style="color:#4f46e5;word-break:break-all;">${url}</a>
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding-top:24px;border-top:1px solid #e2e8f0;">
              <p style="margin:0;font-size:12px;color:#94a3b8;">
                If you didn't request this sign-in link, you can safely ignore this email.
                Your account will not be affected.<br /><br />
                <a href="${appUrl}" style="color:#64748b;text-decoration:none;">codexcampus.com</a>
                &nbsp;·&nbsp;
                <a href="mailto:team@codexcampus.com" style="color:#64748b;text-decoration:none;">team@codexcampus.com</a>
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
