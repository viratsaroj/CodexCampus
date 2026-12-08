// Shared email domain classification — used by auth and users routes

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

// Returns true if the email domain is a known personal email provider
const isPersonalDomain = (email) => {
  if (typeof email !== 'string') return false;
  const domain = email.toLowerCase().trim().split('@')[1];
  if (!domain) return false;
  return PERSONAL_DOMAINS.has(domain);
};

module.exports = { classifyEmail, isPersonalDomain };
