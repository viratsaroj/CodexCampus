# Production Deployment Checklist — CodexCampus

Work through this list in order before go-live. Check each item off.

---

## Pre-Deploy: Supabase Production Project

- [ ] Create a new Supabase project (not the local dev project) at app.supabase.com
- [ ] Run `supabase db push --db-url <prod-db-url>` to apply migrations
- [ ] Enable GitHub OAuth provider in Supabase → Authentication → Providers
  - Callback URL: `https://your-project-ref.supabase.co/auth/v1/callback`
- [ ] Enable Google OAuth provider with same callback URL
- [ ] Configure SMTP in Supabase → Authentication → SMTP Settings:
  - Host: `smtp.resend.com`
  - Port: `587`
  - Username: `resend`
  - Password: `<RESEND_API_KEY>`
  - Sender: `noreply@codexcampus.com`
- [ ] Copy `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` from Supabase project settings
- [ ] Copy `SUPABASE_SERVICE_ROLE_KEY` (keep private — never expose to client)

---

## Pre-Deploy: Resend Email

- [ ] Create Resend account at resend.com
- [ ] Add domain `codexcampus.com` → Resend → Domains
- [ ] Add the CNAME DKIM records to Cloudflare (see `docs/cloudflare-setup.md`)
- [ ] Verify domain in Resend (green checkmark)
- [ ] Copy `RESEND_API_KEY` to Vercel environment variables

---

## Pre-Deploy: GitHub OAuth App

- [ ] Create OAuth App at github.com/settings/developers
  - App name: CodexCampus
  - Homepage URL: `https://codexcampus.com`
  - Authorization callback URL: `https://<project-ref>.supabase.co/auth/v1/callback`
- [ ] Copy `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`

---

## Pre-Deploy: Google OAuth App

- [ ] Create OAuth 2.0 credentials at console.cloud.google.com
  - Application type: Web application
  - Authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`
- [ ] Copy `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`

---

## Vercel Deployment

- [ ] Connect GitHub repo to Vercel project
- [ ] Set framework preset: Next.js
- [ ] Set root directory: `apps/web`
- [ ] Add all environment variables from `.env.example` with production values
- [ ] Add `NEXT_PUBLIC_APP_URL=https://codexcampus.com`
- [ ] Add `NODE_ENV=production`
- [ ] Add `ENABLE_BILLING=false`
- [ ] Add custom domain `codexcampus.com` in Vercel → Domains
- [ ] Deploy blog (`apps/blog`) as a separate Vercel project
  - Root directory: `apps/blog`
  - Framework: Astro
  - Deploy domain: `codexcampus-blog.vercel.app`

---

## Post-Deploy: Verification

- [ ] `https://codexcampus.com` loads the homepage
- [ ] `https://codexcampus.com/auth/login` shows the login page
- [ ] GitHub OAuth flow completes end-to-end
- [ ] Email magic-link sends successfully from `noreply@codexcampus.com`
- [ ] `https://codexcampus.com/blog` redirects to Astro blog
- [ ] `https://codexcampus.com/blog/sitemap.xml` is accessible
- [ ] `https://codexcampus.com/robots.txt` is accessible
- [ ] Lighthouse scores ≥ 90 (Performance, Accessibility, Best Practices, SEO)
- [ ] No `console.error` in browser DevTools on any page

---

## Cloudflare

- [ ] Nameservers pointing to Cloudflare (verify in registrar)
- [ ] SSL/TLS mode set to Full (Strict)
- [ ] Cache Rules configured (see `docs/cloudflare-setup.md`)
- [ ] Security headers Transform Rule active

---

## Go / No-Go

All items checked → **GO LIVE** ✅
Any unchecked item → **HOLD** 🛑
