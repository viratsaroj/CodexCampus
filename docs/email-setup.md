# Email Setup — `codexcampus.com` via Resend

This document covers how to configure Resend as the transactional email provider for CodexCampus and wire it into Supabase Auth.

---

## 1. Create a Resend account

1. Go to [resend.com](https://resend.com) and sign up (GitHub login available).
2. Navigate to **Domains** → **Add Domain** → enter `codexcampus.com`.
3. Resend will give you DNS records to add in Cloudflare.

---

## 2. Add DNS records in Cloudflare

After adding the domain in Resend, add these records in the Cloudflare DNS dashboard for `codexcampus.com`:

### DKIM (required for deliverability)

| Type  | Name                | Value                          |
| ----- | ------------------- | ------------------------------ |
| `TXT` | `resend._domainkey` | _(copy from Resend dashboard)_ |

### SPF record

| Type  | Name | Value                               |
| ----- | ---- | ----------------------------------- |
| `TXT` | `@`  | `v=spf1 include:amazonses.com ~all` |

> **Note:** Resend uses Amazon SES infrastructure. The SPF record above is correct.

### DMARC record

| Type  | Name     | Value                                                        |
| ----- | -------- | ------------------------------------------------------------ |
| `TXT` | `_dmarc` | `v=DMARC1; p=quarantine; rua=mailto:support@codexcampus.com` |

### MX records (for inbound email — optional for Phase 1)

If you want to receive emails at `@codexcampus.com`, configure MX records for your email host. For Phase 1 (send-only), MX records are not required.

---

## 3. Verify the domain in Resend

After adding DNS records (allow 5–10 minutes for propagation):

1. Return to Resend → **Domains** → click **Verify** next to `codexcampus.com`.
2. Status should change to ✓ **Verified**.

---

## 4. Create a Resend API key

1. Resend → **API Keys** → **Create API Key**.
2. Name: `CodexCampus Production`
3. Permission: **Sending access**
4. Domain: restrict to `codexcampus.com`
5. Copy the key — it starts with `re_`.

---

## 5. Configure Supabase Auth to use Resend SMTP

Supabase Auth can send emails via any SMTP provider. Resend supports SMTP.

### Resend SMTP credentials

| Setting      | Value                             |
| ------------ | --------------------------------- |
| Host         | `smtp.resend.com`                 |
| Port         | `465` (SSL) or `587` (TLS)        |
| Username     | `resend`                          |
| Password     | _(your Resend API key: `re_...`)_ |
| Sender name  | `CodexCampus`                     |
| Sender email | `noreply@codexcampus.com`         |

### In Supabase Dashboard

1. Go to **Project Settings → Auth → Email**.
2. Toggle **Enable Custom SMTP**.
3. Fill in the credentials above.
4. Set **Sender email** to `noreply@codexcampus.com`.
5. Click **Save**.

---

## 6. Add environment variables

Add these to your `.env.production` (and to Vercel environment variables):

```
RESEND_API_KEY=re_...
RESEND_FROM_EMAIL=noreply@codexcampus.com
```

The app reads `RESEND_API_KEY` in [`src/lib/email/resend.ts`](../apps/web/src/lib/email/resend.ts) for transactional emails sent directly from Next.js (magic-link, badge alerts, account deletion recovery).

---

## 7. Email addresses reference

| Purpose                                       | Address                   |
| --------------------------------------------- | ------------------------- |
| Transactional (magic-link, OTP, badge alerts) | `noreply@codexcampus.com` |
| Support                                       | `support@codexcampus.com` |
| Marketing                                     | `team@codexcampus.com`    |

---

## 8. Test deliverability

After setup, send a test email from the Resend dashboard and verify:

- SPF pass
- DKIM pass
- DMARC pass
- Spam score < 1

Use [mail-tester.com](https://www.mail-tester.com) for a free deliverability test.
