// Shared email domain classification — used by auth and users routes

// Tier 0A — Personal consumer email providers — always blocked
const PERSONAL_DOMAINS = new Set([
  'gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com',
  'icloud.com', 'protonmail.com', 'rediffmail.com', 'ymail.com',
  'live.com', 'msn.com', 'aol.com', 'zoho.com', 'mail.com',
]);

// Tier 0B — Disposable / temporary email providers — always blocked
const DISPOSABLE_DOMAINS = new Set([
  // Guerrilla Mail family
  'guerrillamail.com', 'guerrillamail.net', 'guerrillamail.org',
  'guerrillamail.de', 'guerrillamail.biz', 'guerrillamail.info',
  'grr.la', 'spam4.me', 'sharklasers.com', 'guerrillamailblock.com',
  // Temp-mail family
  'tempmail.com', 'temp-mail.org', 'temp-mail.io', 'tempmail.net',
  'tempinbox.com', 'tempr.email', 'tempsky.com', 'tempail.com',
  'mytemp.email', 'tmpmail.net', 'tmp-mail.org',
  // 10 Minute Mail family
  '10minutemail.com', '10minutemail.net', '10minutemail.org',
  '10minutemail.de', '10minemail.com',
  // Mailinator family
  'mailinator.com', 'tradermail.info', 'suremail.info', 'coieo.com',
  'mailinator2.com', 'notmailinator.com', 'binkmail.com',
  // Yopmail family
  'yopmail.com', 'cool.fr.nf', 'jetable.fr.nf', 'nospam.ze.tc',
  'nomail.xl.cx', 'mega.zik.dj', 'speed.1s.fr', 'courriel.fr.nf',
  'moncourrier.fr.nf', 'monemail.fr.nf', 'monmail.fr.nf',
  // Trash mail family
  'trashmail.com', 'trashmail.net', 'trashmail.me', 'trashmail.at',
  'trashmail.io', 'trashmail.org',
  // Throw-away / discard
  'throwaway.email', 'throwam.com', 'discardmail.com', 'discardmail.de',
  'spamgourmet.com', 'spamgourmet.net', 'spamgourmet.org',
  'discard.email', 'spamherelots.com',
  // Mail drop / fake / null
  'maildrop.cc', 'mailnull.com', 'mailnesia.com', 'fakeinbox.com',
  'dispostable.com', 'mintemail.com', 'mt2015.com', 'spamspot.com',
  'spamfree24.org', 'getnada.com',
  // Misc popular burner services
  'burnermail.io', 'burnthespam.info', 'filzmail.com', 'weg-werf-email.de',
  'wegwerfmail.de', 'wegwerfmail.net', 'wegwerfmail.org',
  'emailondeck.com', 'mohmal.com', 'owlpic.com', 'rfcdrive.com',
  'spamwc.de', 'emlpro.com', 'harakirimail.com', 'inboxbear.com',
  'boun.cr', 'trashmail.fr', 'spamkill.info', 'safetymail.info',
  'mailexpire.com', 'mailscrap.com', 'nwldx.com', 'zetmail.com',
  'mailtemp.info', 'spambox.us', 'tempinbox.net', 'spambox.info',
  'disposablemail.com', 'disposable.email',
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

// Returns true if the email domain is a known disposable/temporary provider
const isDisposableDomain = (email) => {
  if (typeof email !== 'string') return false;
  const domain = email.toLowerCase().trim().split('@')[1];
  if (!domain) return false;
  return DISPOSABLE_DOMAINS.has(domain);
};

module.exports = { classifyEmail, isPersonalDomain, isDisposableDomain };
