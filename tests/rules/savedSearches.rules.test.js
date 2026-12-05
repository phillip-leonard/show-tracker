/**
 * Firestore rules tests for saved Advanced searches (5.60.50):
 *
 *   users/{uid}/savedSearches/{id}   { name, filters, savedAt }
 *       written by the web (lib/savedSearches.js) and the native app
 *       (SavedSearchesStore), shaped by lib/savedSearchDoc.js
 *
 * Run with:
 *   npm run test:rules
 *
 * (also run in CI by .github/workflows/rules-tests.yml). Nothing here
 * touches production.
 *
 * What the rules promise:
 *   - a user's saved searches are theirs alone: nobody else reads, writes
 *     or deletes them, and a signed-out client does nothing
 *   - guests (anonymous auth, native app) keep their own, like accounts
 *   - a document is { name, filters, savedAt } with the Advanced search's
 *     filters and nothing else, the shape both apps read
 */

const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require('@firebase/rules-unit-testing');
const fs = require('fs');
const path = require('path');
const { savedSearchDoc, savedSearchId } = require('../../lib/savedSearchDoc');

const PROJECT_ID = 'demo-saved-searches-rules';

const ALICE = 'uid_alice';
const BOB = 'uid_bob';
const GUEST = 'uid_guest';

let testEnv;
let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (e) {
    failed++;
    console.error(`  ✗ ${name}`);
    console.error(`    ${e.message}`);
  }
}

const alice = () => testEnv.authenticatedContext(ALICE, {
  email: 'alice@example.com', firebase: { sign_in_provider: 'google.com', identities: { 'google.com': ['1'] } },
}).firestore();
const bob = () => testEnv.authenticatedContext(BOB, { email: 'bob@example.com' }).firestore();
const guest = () => testEnv.authenticatedContext(GUEST, {
  firebase: { sign_in_provider: 'anonymous', identities: {} },
}).firestore();
const signedOut = () => testEnv.unauthenticatedContext().firestore();

// A document exactly as the apps write it.
const GOOSE = savedSearchDoc({ name: 'Goose 2026', filters: { artist: 'goose', dateFrom: '2026-01-01', minRating: 7 }, savedAt: 1764892800000 });
const gooseRef = (db, uid = ALICE) => db.doc(`users/${uid}/savedSearches/${savedSearchId(GOOSE.name)}`);

async function seed() {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await gooseRef(ctx.firestore()).set(GOOSE);
  });
}

async function main() {
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: fs.readFileSync(path.join(__dirname, '..', '..', 'firestore.rules'), 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
  });

  console.log('\nsaved searches rules');
  await seed();

  // ── Owner-only ─────────────────────────────────────────────────────────

  await test('the owner reads, lists, saves, replaces and deletes their own', async () => {
    const db = alice();
    await assertSucceeds(gooseRef(db).get());
    await assertSucceeds(db.collection(`users/${ALICE}/savedSearches`).get());
    const phish = savedSearchDoc({ name: 'Phish', filters: { artist: 'phish' }, savedAt: 1 });
    await assertSucceeds(db.doc(`users/${ALICE}/savedSearches/${savedSearchId('Phish')}`).set(phish));
    await assertSucceeds(gooseRef(db).set({ ...GOOSE, savedAt: 1764892900000 }));
    await assertSucceeds(db.doc(`users/${ALICE}/savedSearches/${savedSearchId('Phish')}`).delete());
  });

  await test('another user cannot read, list, write or delete them', async () => {
    const db = bob();
    await assertFails(gooseRef(db).get());
    await assertFails(db.collection(`users/${ALICE}/savedSearches`).get());
    await assertFails(gooseRef(db).set(GOOSE));
    await assertFails(gooseRef(db).delete());
  });

  await test('signed out: nothing', async () => {
    const db = signedOut();
    await assertFails(gooseRef(db).get());
    await assertFails(gooseRef(db).set(GOOSE));
    await assertFails(gooseRef(db).delete());
  });

  await test('a guest keeps their own, and only their own', async () => {
    const db = guest();
    await assertSucceeds(gooseRef(db, GUEST).set(GOOSE));
    await assertSucceeds(gooseRef(db, GUEST).get());
    await assertSucceeds(gooseRef(db, GUEST).delete());
    await assertFails(gooseRef(db).get());
    await assertFails(gooseRef(db).set(GOOSE));
  });

  // ── Shape ──────────────────────────────────────────────────────────────

  const refused = [
    ['an extra top-level field', { ...GOOSE, email: 'alice@example.com' }],
    ['a missing name', { filters: GOOSE.filters, savedAt: GOOSE.savedAt }],
    ['an empty name', { ...GOOSE, name: '' }],
    ['a name that is not text', { ...GOOSE, name: 42 }],
    ['a name far past the cap', { ...GOOSE, name: 'x'.repeat(321) }],
    ['a missing savedAt', { name: GOOSE.name, filters: GOOSE.filters }],
    ['savedAt as text', { ...GOOSE, savedAt: '2026-12-05' }],
    ['filters that are not a map', { ...GOOSE, filters: 'artist:goose' }],
    ['an unknown filter', { ...GOOSE, filters: { ...GOOSE.filters, sortBy: 'date-asc' } }],
    ['a filter that is not text', { ...GOOSE, filters: { ...GOOSE.filters, artist: 5 } }],
    ['a filter far past the cap', { ...GOOSE, filters: { ...GOOSE.filters, song: 'x'.repeat(1001) } }],
    ['minRating as text', { ...GOOSE, filters: { ...GOOSE.filters, minRating: '7' } }],
    ['minRating above 10', { ...GOOSE, filters: { ...GOOSE.filters, minRating: 11 } }],
    ['minRating below 0', { ...GOOSE, filters: { ...GOOSE.filters, minRating: -1 } }],
    ['minRating not whole', { ...GOOSE, filters: { ...GOOSE.filters, minRating: 7.5 } }],
  ];
  for (const [what, data] of refused) {
    await test(`refused: ${what}`, async () => {
      await assertFails(alice().doc(`users/${ALICE}/savedSearches/bad`).set(data));
      await assertFails(gooseRef(alice()).set(data));
    });
  }

  await test('accepted: filters an older build wrote with fields missing, and an empty map', async () => {
    const db = alice();
    await assertSucceeds(db.doc(`users/${ALICE}/savedSearches/old`).set({ name: 'Old', filters: { artist: 'goose' }, savedAt: 5 }));
    await assertSucceeds(db.doc(`users/${ALICE}/savedSearches/empty`).set({ name: 'Empty', filters: {}, savedAt: 5 }));
  });

  await test('accepted: every document the shared fixture builds', async () => {
    const fixture = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'fixtures/saved-searches/docs.json'), 'utf8'));
    const db = alice();
    for (const c of fixture.docs) {
      if (!c.expected) continue;
      await assertSucceeds(db.doc(`users/${ALICE}/savedSearches/${c.expected.id}`).set(c.expected.doc));
    }
  });

  await testEnv.cleanup();

  console.log(`\n${passed} passed, ${failed} failed\n`);
  if (failed > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
