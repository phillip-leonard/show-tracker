/**
 * The saved-search document contract (fixtures/saved-searches/): the id for
 * a name, the cleaned document, and the order and overflow. The native app
 * runs the same file (SavedSearchDocTests.swift), so both write the same
 * documents.
 *
 * Run with:
 *   node lib/__tests__/savedSearchDocFixtures.test.js
 * Regenerate `expected` after a deliberate change (then read the diff):
 *   UPDATE_FIXTURES=1 node lib/__tests__/savedSearchDocFixtures.test.js
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {
  savedSearchId, savedSearchDoc, sortSaved, overflowIds, MAX_SAVED,
} = require('../savedSearchDoc');

const FILE = path.join(__dirname, '../../fixtures/saved-searches/docs.json');
const UPDATE = process.env.UPDATE_FIXTURES === '1';
const fixture = JSON.parse(fs.readFileSync(FILE, 'utf8'));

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

console.log('\nsaved-searches/docs.json');

for (const c of fixture.ids) {
  test(`id for ${JSON.stringify(c.name)}`, () => {
    const got = savedSearchId(c.name);
    assert.match(got, /^s_[0-9a-f]+$/);
    if (UPDATE) c.id = got;
    else assert.strictEqual(got, c.id);
  });
}

test('ids differ for canonically equal names (bytes, not Unicode equivalence)', () => {
  assert.notStrictEqual(savedSearchId('Sigur Rós'), savedSearchId('Sigur Rós'));
});

for (const c of fixture.docs) {
  test(c.name, () => {
    const got = savedSearchDoc(c.input);
    const withId = got && { id: savedSearchId(got.name), doc: got };
    if (UPDATE) c.expected = withId;
    else assert.deepStrictEqual(withId, c.expected);
  });
}

test('order and overflow', () => {
  const got = {
    sorted: sortSaved(fixture.order.input).map((s) => s.name),
    overflow: overflowIds(fixture.order.input),
  };
  assert.strictEqual(got.sorted.length - got.overflow.length, MAX_SAVED);
  if (UPDATE) fixture.order.expected = got;
  else assert.deepStrictEqual(got, fixture.order.expected);
});

if (UPDATE) fs.writeFileSync(FILE, `${JSON.stringify(fixture, null, 2)}\n`);

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
