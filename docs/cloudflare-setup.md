# Cloudflare DNS Setup — CodexCampus

This document explains how to configure Cloudflare as the DNS/CDN layer in front of Vercel.

---

## Prerequisites

- Domain `codexcampus.com` registered and nameservers pointing to Cloudflare
- Vercel project deployed (get the Vercel deployment domain, e.g. `codexcampus.vercel.app`)
- Resend account with `codexcampus.com` domain added

---

## 1. DNS Records

| Type  | Name                       | Content                | Proxy      | TTL  |
| ----- | -------------------------- | ---------------------- | ---------- | ---- |
| CNAME | `@` (or `codexcampus.com`) | `cname.vercel-dns.com` | ☁️ Proxied | Auto |
| CNAME | `www`                      | `cname.vercel-dns.com` | ☁️ Proxied | Auto |

> If your registrar doesn't support CNAME flattening at the apex, use an A record pointing to `76.76.21.21` (Vercel's IP) instead.

---

## 2. SSL/TLS Settings

In Cloudflare Dashboard → SSL/TLS → Overview:

- **Encryption mode**: `Full (strict)`
- **Always Use HTTPS**: Enabled
- **HSTS**: Enable with `max-age=63072000; includeSubDomains; preload`
- **Minimum TLS Version**: 1.2

---

## 3. Cache Rules (Performance)

Create a **Cache Rule** in Cloudflare Rules → Cache Rules:

**Rule 1 — Next.js Static Assets**

- Condition: `URI Path starts with /_next/static/`
- Action: Cache Everything; Edge TTL = 1 year (31,536,000 seconds); Browser TTL = 1 year

**Rule 2 — Blog Static Pages**

- Condition: `URI Path starts with /blog`
- Action: Cache Everything; Edge TTL = 1 hour; Browser TTL = 10 minutes

---

## 4. Security Headers (Transform Rules)

Add a **Response Header Modification Rule**:

| Header                   | Value                                      |
| ------------------------ | ------------------------------------------ |
| `X-Frame-Options`        | `DENY`                                     |
| `X-Content-Type-Options` | `nosniff`                                  |
| `Referrer-Policy`        | `strict-origin-when-cross-origin`          |
| `Permissions-Policy`     | `camera=(), microphone=(), geolocation=()` |

---

## 5. Email DNS Records (Resend)

For `noreply@codexcampus.com` to send via Resend:

| Type  | Name                | Content                                                      | Proxy    |
| ----- | ------------------- | ------------------------------------------------------------ | -------- |
| TXT   | `@`                 | `v=spf1 include:amazonses.com ~all`                          | DNS only |
| TXT   | `_dmarc`            | `v=DMARC1; p=quarantine; rua=mailto:support@codexcampus.com` | DNS only |
| CNAME | `resend._domainkey` | `resend._domainkey.resend.com`                               | DNS only |

> Get the exact DKIM CNAME value from Resend Dashboard → Domains → codexcampus.com.

---

## 6. MX Records (optional — if using custom email)

If not using a third-party email host, add Cloudflare Email Routing:

| Type | Name | Content                    | Priority | Proxy    |
| ---- | ---- | -------------------------- | -------- | -------- |
| MX   | `@`  | `route1.mx.cloudflare.net` | 95       | DNS only |
| MX   | `@`  | `route2.mx.cloudflare.net` | 50       | DNS only |

---

## Verification

After DNS propagates (5–30 min):

```bash
# Check CNAME
dig codexcampus.com CNAME

# Check SPF
dig codexcampus.com TXT | grep spf

# Check HTTPS
curl -I https://codexcampus.com
```
