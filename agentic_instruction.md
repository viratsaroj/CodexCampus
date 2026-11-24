# Agentic Instructions — CodexCampus

This file defines the rules, workflow, and checklists that any AI coding agent (Claude Code, Cursor, Copilot Workspace, etc.) must follow when building or modifying the CodexCampus platform. Read this file in full before writing any code.

---

## 1. Project Rules (Non-Negotiable)

1. **Stack lock-in**: Use only the approved stack — Next.js 15 (App Router) + TypeScript, Tailwind CSS + shadcn/ui, Node.js/Express.js REST API, PostgreSQL via Supabase (with RLS), Supabase Auth, Supabase Storage, Astro + MDX for the blog. Do not introduce a new framework, ORM, or database without explicit approval.
2. **Security by default**: Every new API route must have HttpOnly-based RBAC, Helmet.js headers, and Express-Rate-Limit applied. Never store secrets in client-side code. Never bypass Row Level Security — all new tables must ship with RLS policies in the same PR.
3. **B2C/B2B data isolation**: Student (B2C) data and recruiter (B2B) data must remain isolated at the database level (RLS), not just at the application layer.
4. **No silent scope creep**: If a task implies a feature not in the current PRD phase, stop and ask it before implementing.
5. **Accessibility baseline**: All UI must meet WCAG AA — keyboard navigable, proper contrast in dark mode, semantic HTML, alt text on images.
6. **Commit hygiene**: Small, atomic commits with descriptive messages. No direct pushes to `main`.

---

## 2. Jakob's Law — UX Rule for This Project

> **Jakob's Law**: Users spend most of their time on _other_ products, so they expect yours to work the same way as the ones they already know. Familiarity reduces cognitive load; novelty should be spent deliberately, not by accident.

### Where to apply it (default to convention)

- **Student portfolio layout**: Mirror GitHub profile / portfolio-site conventions — avatar, bio, project grid, tech-stack pill tags, repo + live-demo links per project.
- **Recruiter search/filter UI**: Mirror LinkedIn Recruiter / Greenhouse / job-board patterns — left-hand facet filters, scannable list/grid of results, standard checkboxes.
- **Auth & onboarding**: Standard OAuth buttons (Google, LinkedIn) + email fallback via Supabase Auth. No custom multi-step signup wizard.
- **Pricing/subscription page**: Standard 3-column SaaS pricing-tier cards with feature checklists and a clear CTA — not a novel layout.
- **Badges**: Model "AI Comprehender" and verified-stack badges visually on GitHub achievement badges / LinkedIn skill badges.

### Where novelty is justified (spend the "novelty budget" here)

- **AI Comprehension Log**: Can use a diff/changelog viewer pattern (like GitHub PR review UI) — still borrow a familiar primitive rather than inventing from scratch.
- **Comprehension Challenges**: Chat-thread UI for AI prompts (like ChatGPT/Claude) is fine — users already have a mental model for it.

### Rule for agents

When implementing any UI task, first ask: _"Does a well-known product already solve this interaction pattern?"_ If yes, follow that pattern unless the task explicitly calls for differentiation. Do not propose a "more creative" layout for standard flows (auth, nav, pricing, search) without being asked.

---

## 3. AI Task Workflow

Follow this sequence for every non-trivial task given to an AI agent.

### Step 1 — Write project rules and a checklist before you start

- Before writing code, restate the task as a short checklist (acceptance criteria, affected files, edge cases, security/RLS implications, UX pattern to follow per Jakob's Law above).
- Get this checklist reviewed (by a human or logged in the PR description) before implementation begins.

### Step 2 — Test-Driven Development (TDD)

- Write tests **before** the implementation, in this order:
  1. **Unit tests** — individual functions, API handlers, utility logic.
  2. **Integration tests** — API routes against a test Supabase instance, Stripe webhook handlers, auth flows.
  3. **End-to-end (E2E) tests** — critical user journeys: student signup → create portfolio → tag project → recruiter search → view profile → Stripe checkout.
- No feature is "done" until all three test layers pass. Do not mark a task complete with only manual testing.

### Step 3 — After every task, break the app

- Once a feature passes its own tests, explicitly ask the agent to try to break it:
  - Invalid/malformed inputs (empty strings, huge payloads, SQL-injection-style strings, XSS payloads in bio/project fields).
  - Auth edge cases (expired tokens, recruiter trying to access B2C-only routes and vice versa, RLS bypass attempts).
  - Rate-limit and abuse testing (rapid repeated requests, Stripe webhook replay).
  - Boundary conditions (0 projects, 10,000+ projects, very long tech-stack lists).
- Log every failure found and fix before closing the task.

### Step 4 — Simulate concurrent/many users

- For any feature touching shared state (recruiter search index, Stripe billing, badge awarding, portfolio view counters, Supabase Storage uploads), simulate multiple simultaneous users:
  - Concurrent writes to the same row (race conditions in RLS-protected tables).
  - Simultaneous Stripe webhook events for the same user.
  - Load-test the recruiter search endpoint with many parallel filtered queries.
- Use scripted load tests (e.g., k6, Artillery, or a simple concurrent-request script) rather than assuming single-user correctness implies multi-user correctness.

### Step 5 — Keep asking questions, then fix what surfaces

- After implementation, testing, and breaking the app, the agent should proactively ask clarifying/adversarial questions, e.g.:
  - "What should happen if a student deletes a project a recruiter has already viewed?"
  - "What happens if a recruiter's enterprise license expires mid-search-session?"
  - "Is a free-tier student's portfolio still publicly visible if they stop paying for Pro?"
- Any ambiguity or bug surfaced by these questions gets fixed immediately, not deferred, before the task is marked complete.

---

## 4. Definition of Done

A task is only complete when:

- [ ] Checklist from Step 1 is satisfied
- [ ] Unit, integration, and E2E tests are written and passing
- [ ] RLS policies verified for any new/changed table
- [ ] Agent has attempted to break the feature and logged/fixed findings
- [ ] Concurrent-user simulation run for any shared-state feature
- [ ] UI follows Jakob's Law guidance (conventional patterns unless explicitly a differentiator)
- [ ] Open questions raised and resolved
- [ ] Code reviewed and committed with a clear message
