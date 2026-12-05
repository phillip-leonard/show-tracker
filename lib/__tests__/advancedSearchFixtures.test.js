/**
 * The advanced search contract (fixtures/advanced-search/): which shows a
 * search finds, why (matchedFields), in what order, and the Artist, Venue
 * and City suggestions. The native app runs the same files
 * (ShowSearchFixtureTests.swift), so the two searches can't drift apart.
 *
 * Run with:
 *   node --experimental-loader ./lib/__tests__/alias-loader.mjs lib/__tests__/advancedSearchFixtures.test.js
 * Regenerate `expected` after a deliberate change (then read the diff):
 *   UPDATE_FIXTURES=1 node --experimental-loader ./lib/__tests__/alias-loader.mjs lib/__tests__/advancedSearchFixtures.test.js
 */

import assert from 'assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EMPTY_FILTERS, filterShows, hasActiveFilters, sortResults, searchOptions, SORTS } from '@/lib/advancedSearch';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DIR = path.join(ROOT, 'fixtures/advanced-search');
const UPDATE = process.env.UPDATE_FIXTURES === '1';

let passed = 0;
let failed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (e) {
    failed++;
    console.error(`  ✗ ${name}\n    ${e.message}`);
  }
}

function run(shows, c) {
  const filters = { ...EMPTY_FILTERS, ...c.filters };
  const context = {
    tourShowIds: c.tourShowIds ? new Set(c.tourShowIds) : undefined,
    festivalShowIds: c.festivalShowIds ? new Set(c.festivalShowIds) : undefined,
  };
  const active = hasActiveFilters(filters);
  const results = active ? sortResults(filterShows(shows, filters, context), c.sortBy) : [];
  return { active, results: results.map(r => ({ id: r.show.id, matchedFields: r.matchedFields })) };
}

for (const file of fs.readdirSync(DIR).filter(f => f.endsWith('.json')).sort()) {
  const full = path.join(DIR, file);
  const fixture = JSON.parse(fs.readFileSync(full, 'utf8'));
  console.log(`\n${file}`);

  for (const c of fixture.cases) {
    test(c.name, () => {
      assert.ok(SORTS.includes(c.sortBy), `unknown sortBy ${c.sortBy}`);
      const got = run(fixture.shows, c);
      if (UPDATE) c.expected = got;
      else assert.deepStrictEqual(got, c.expected);
    });
  }

  test('Artist, Venue and City suggestions', () => {
    const got = searchOptions(fixture.shows);
    if (UPDATE) fixture.options = got;
    else assert.deepStrictEqual(got, fixture.options);
  });

  if (UPDATE) fs.writeFileSync(full, `${JSON.stringify(fixture, null, 2)}\n`);
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
