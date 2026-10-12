/**
 * migrate_v12.js — Deduplicate & normalise tech_stacks table
 *
 * Problem: before the fix in routes/projects.js (commit 70fd2f6), the same
 * tech could appear multiple times per project because normalization aliases
 * (e.g. "react" + "ReactJS" both → "React") were never deduplicated before
 * INSERT.  This migration:
 *
 *   1. Reads every row in tech_stacks.
 *   2. Applies the same normalizeTech() function used at insert time.
 *   3. For each project, keeps only the lowest `id` row per canonical name
 *      and deletes all higher-id duplicates.
 *
 * Safe to run multiple times — deletes only genuine duplicates.
 * Run with:  node backend/db/migrate_v12.js
 */

require('dotenv').config();
const { pool } = require('./index');
const { normalizeTech } = require('../utils/techNormalizer');

const migrate = async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Fetch every tech_stack row, ordered so lowest id comes first per group
    const { rows } = await client.query(
      'SELECT id, name, project_id FROM tech_stacks ORDER BY project_id, id ASC'
    );

    // Group by project_id → canonical_name, tracking the first (kept) id
    // Structure: seen[project_id][canonicalName] = kept_id
    const seen = {};
    const toDelete = [];

    for (const row of rows) {
      const canonical = normalizeTech(row.name);
      if (!canonical) {
        // Blank after normalisation — safe to remove
        toDelete.push(row.id);
        continue;
      }

      if (!seen[row.project_id]) seen[row.project_id] = {};

      if (seen[row.project_id][canonical] === undefined) {
        // First occurrence — keep it, but also normalise the stored name if it differs
        seen[row.project_id][canonical] = row.id;
        if (row.name !== canonical) {
          await client.query(
            'UPDATE tech_stacks SET name = $1 WHERE id = $2',
            [canonical, row.id]
          );
        }
      } else {
        // Duplicate — mark for deletion
        toDelete.push(row.id);
      }
    }

    if (toDelete.length > 0) {
      await client.query(
        `DELETE FROM tech_stacks WHERE id = ANY($1::int[])`,
        [toDelete]
      );
      console.log(`✓  Deleted ${toDelete.length} duplicate / blank tech_stack row(s)`);
    } else {
      console.log('✓  No duplicates found — table is already clean');
    }

    await client.query('COMMIT');
    console.log('\n✅ migrate_v12 completed — tech_stacks table is clean and normalised.');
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
