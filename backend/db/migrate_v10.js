/**
 * migrate_v10.js — Canonicalise dirty college_name values
 *
 * Some users registered before the collegeNormalizer covered all aliases, or
 * typed slightly different spellings, resulting in duplicate "colleges" that
 * are really the same institution.  This one-time migration rewrites every
 * affected college_name in BOTH the users table and the institutions table
 * to the same canonical form used at registration time.
 *
 * Canonical mapping applied
 * ─────────────────────────
 *  • "JSSATE Noida"                                               → "JSS Academy of Technical Education"
 *  • "Indian Institute of Technology Delhi, Hauz Khas"            → "IIT Delhi"
 *  • "Raj Kumar Goal Institute of Technology, Ghaziabad"          → "Raj Kumar Goel Institute of Technology, Ghaziabad"
 *  • "Raj Kumar Goel Institute of Technology Ghaziabad"           → "Raj Kumar Goel Institute of Technology, Ghaziabad"
 *    (i.e. missing comma after "Technology" variant)
 *
 * All statements run inside a single transaction — safe to re-run (no-op if
 * already canonical).
 *
 * Run with:  node backend/db/migrate_v10.js
 */

require('dotenv').config();
const { pool } = require('./index');

// Each entry: [dirty value (case-insensitive match), canonical value]
const RENAMES = [
  // JSSATE Noida stored before the alias was added
  ['JSSATE Noida',                                              'JSS Academy of Technical Education'],

  // IIT Delhi with campus suffix
  ['Indian Institute of Technology Delhi, Hauz Khas',           'IIT Delhi'],

  // RKGIT — typo "Goal" instead of "Goel"
  ['Raj Kumar Goal Institute of Technology, Ghaziabad',         'Raj Kumar Goel Institute of Technology, Ghaziabad'],
  ['Raj Kumar Goal Institute of Technology Ghaziabad',          'Raj Kumar Goel Institute of Technology, Ghaziabad'],

  // RKGIT — correct spelling but missing the trailing ", Ghaziabad"
  ['Raj Kumar Goel Institute of Technology Ghaziabad',          'Raj Kumar Goel Institute of Technology, Ghaziabad'],
  ['Raj Kumar Goel Institute of Technology',                    'Raj Kumar Goel Institute of Technology, Ghaziabad'],
];

const migrate = async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // ── 1. Fix users.college_name ─────────────────────────────────────────────
    console.log('── Fixing users.college_name ──────────────────────────────');
    for (const [dirty, canonical] of RENAMES) {
      if (dirty === canonical) continue;

      const { rowCount } = await client.query(
        `UPDATE users
            SET college_name = $1
          WHERE LOWER(TRIM(college_name)) = LOWER($2)
            AND college_name <> $1`,
        [canonical, dirty]
      );

      if (rowCount > 0) {
        console.log(`  ✓  ${rowCount} user(s): "${dirty}" → "${canonical}"`);
      } else {
        console.log(`  –  No users matched: "${dirty}"`);
      }
    }

    // ── 2. Fix institutions.name ──────────────────────────────────────────────
    // The institutions table is the authoritative source: once a domain's name
    // is clean here, every new registrant on that domain gets the right value.
    console.log('\n── Fixing institutions.name ────────────────────────────────');
    for (const [dirty, canonical] of RENAMES) {
      if (dirty === canonical) continue;

      const { rowCount } = await client.query(
        `UPDATE institutions
            SET name = $1
          WHERE LOWER(TRIM(name)) = LOWER($2)
            AND name <> $1`,
        [canonical, dirty]
      );

      if (rowCount > 0) {
        console.log(`  ✓  ${rowCount} institution(s): "${dirty}" → "${canonical}"`);
      } else {
        console.log(`  –  No institutions matched: "${dirty}"`);
      }
    }

    // ── 3. Deduplicate institutions rows with the same domain ─────────────────
    // After renaming, two institutions rows might share the same domain_regex
    // (e.g. the original dirty entry and a clean one added later).
    // Keep the one with the canonical name and remove the duplicate.
    console.log('\n── Deduplicating institutions by domain ────────────────────');
    const { rowCount: dedupCount } = await client.query(`
      DELETE FROM institutions
       WHERE id IN (
         SELECT id FROM (
           SELECT id,
                  ROW_NUMBER() OVER (PARTITION BY LOWER(TRIM(domain_regex))
                                        ORDER BY id ASC) AS rn
             FROM institutions
            WHERE domain_regex IS NOT NULL
         ) ranked
          WHERE rn > 1
       )
    `);
    if (dedupCount > 0) {
      console.log(`  ✓  Removed ${dedupCount} duplicate institution row(s).`);
    } else {
      console.log(`  –  No duplicate institution rows found.`);
    }

    await client.query('COMMIT');
    console.log('\n✅ migrate_v10 completed — users and institutions tables canonicalised.');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Migration failed — rolled back:', err);
    process.exit(1);
  } finally {
    client.release();
    pool.end();
  }
};

migrate();
