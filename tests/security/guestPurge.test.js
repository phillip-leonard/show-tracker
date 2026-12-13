/**
 * The daily guest purge (lib/guestPurge.js, 5.60.66): who is selected, the
 * re-check before deleting, the cap, and the dry run.
 *
 *   node tests/security/guestPurge.test.js
 *
 * Auth and the purge are fakes; nothing here reaches a network.
 */

const { test, run } = require('../email/harness');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { isDue, lastActiveMs, purgeGuests, summaryLine, WINDOW_DAYS } = require('../../netlify/functions/lib/guestPurge');
const { parseArgs } = require('../../scripts/purge-guests');

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse('2026-12-12T12:00:00Z');
const ago = (days) => new Date(NOW - days * DAY).toUTCString();

function guest(uid, { createdDaysAgo = 60, refreshDaysAgo = null, providers = [] } = {}) {
  return {
    uid,
    disabled: false,
    providerData: providers.map((providerId) => ({ providerId })),
    metadata: {
      creationTime: ago(createdDaysAgo),
      lastSignInTime: ago(createdDaysAgo),
      lastRefreshTime: refreshDaysAgo === null ? null : ago(refreshDaysAgo),
    },
  };
}

/** Fake Auth: listUsers in pages, getUser, updateUser; `onGet` lets a test change a user between reads. */
function fakeAuth(users, { pageSize = 2, onGet } = {}) {
  const byId = new Map(users.map((u) => [u.uid, u]));
  const gets = {};
  const updates = [];
  return {
    updates,
    byId,
    async listUsers(max, pageToken) {
      const all = [...byId.values()];
      const start = pageToken ? Number(pageToken) : 0;
      const page = all.slice(start, start + pageSize);
      return { users: page, pageToken: start + pageSize < all.length ? String(start + pageSize) : undefined };
    },
    async getUser(uid) {
      gets[uid] = (gets[uid] || 0) + 1;
      if (onGet) onGet(uid, gets[uid], byId);
      const u = byId.get(uid);
      if (!u) { const e = new Error('There is no user record'); e.code = 'auth/user-not-found'; throw e; }
      return u;
    },
    async updateUser(uid, patch) {
      updates.push([uid, patch]);
      const u = byId.get(uid);
      if (u) byId.set(uid, { ...u, ...patch });
    },
  };
}

function fakeDb(profiles = {}) {
  return {
    doc(p) {
      const uid = p.split('/')[1];
      return { async get() { return { exists: !!profiles[uid], data: () => profiles[uid] }; } };
    },
  };
}

function fakePurge(auth) {
  const calls = [];
  const purge = async (deps, uid, opts) => {
    calls.push({ uid, opts });
    auth.byId.delete(uid);
    return { authUserDeleted: true, errors: [] };
  };
  purge.calls = calls;
  return purge;
}

const quiet = () => {};

test('due: anonymous-only and inactive 30+ days, by the latest of refresh, sign-in and creation', () => {
  assert.strictEqual(WINDOW_DAYS, 30);
  assert.strictEqual(isDue(guest('a', { createdDaysAgo: 31 }), { now: NOW }), true);
  assert.strictEqual(isDue(guest('b', { createdDaysAgo: 29 }), { now: NOW }), false, 'new guest');
  // Made long ago but used last week: lastRefreshTime keeps it.
  assert.strictEqual(isDue(guest('c', { createdDaysAgo: 200, refreshDaysAgo: 6 }), { now: NOW }), false);
  assert.strictEqual(lastActiveMs(guest('c', { createdDaysAgo: 200, refreshDaysAgo: 6 })), NOW - 6 * DAY);
  for (const p of ['google.com', 'apple.com', 'password']) {
    assert.strictEqual(isDue(guest('d', { createdDaysAgo: 400, providers: [p] }), { now: NOW }), false, `${p} is never due`);
  }
});

test('anonymous and inactive is deleted; linked and recently active are skipped', async () => {
  const auth = fakeAuth([
    guest('old-guest', { createdDaysAgo: 90 }),
    guest('linked', { createdDaysAgo: 90, providers: ['apple.com'] }),
    guest('active', { createdDaysAgo: 90, refreshDaysAgo: 2 }),
    guest('new', { createdDaysAgo: 3 }),
  ]);
  const purge = fakePurge(auth);
  const r = await purgeGuests({ db: fakeDb(), auth, purge, log: quiet }, { apply: true, now: NOW });
  assert.strictEqual(r.guests, 3);
  assert.strictEqual(r.found, 1);
  assert.strictEqual(r.deleted, 1);
  assert.deepStrictEqual(purge.calls.map((c) => c.uid), ['old-guest']);
  assert.deepStrictEqual(purge.calls[0].opts, { guest: true });
  assert.deepStrictEqual(r.uids, ['old-guest']);
  assert.deepStrictEqual(auth.updates, [['old-guest', { disabled: true }]], 'disabled before the purge');
});

test('a provider added between selection and the delete is skipped', async () => {
  // Linked after the list was read, before the first re-check.
  const auth = fakeAuth([guest('g1', { createdDaysAgo: 60 })], {
    onGet: (uid, n, byId) => { if (n === 1) byId.set(uid, { ...byId.get(uid), providerData: [{ providerId: 'google.com' }] }); },
  });
  const purge = fakePurge(auth);
  const r = await purgeGuests({ db: fakeDb(), auth, purge, log: quiet }, { apply: true, now: NOW });
  assert.strictEqual(r.deleted, 0);
  assert.strictEqual(r.skipped.linked, 1);
  assert.strictEqual(purge.calls.length, 0);
  assert.deepStrictEqual(auth.updates, [], 'never disabled');
});

test('a provider that lands just as the account is disabled is skipped and the account re-enabled', async () => {
  const auth = fakeAuth([guest('g2', { createdDaysAgo: 60 })], {
    onGet: (uid, n, byId) => { if (n === 2) byId.set(uid, { ...byId.get(uid), providerData: [{ providerId: 'password' }] }); },
  });
  const purge = fakePurge(auth);
  const r = await purgeGuests({ db: fakeDb(), auth, purge, log: quiet }, { apply: true, now: NOW });
  assert.strictEqual(r.skipped.linked, 1);
  assert.strictEqual(purge.calls.length, 0);
  assert.deepStrictEqual(auth.updates, [['g2', { disabled: true }], ['g2', { disabled: false }]]);
});

test('a guest who opened the app since the list was read is skipped', async () => {
  const auth = fakeAuth([guest('g3', { createdDaysAgo: 60 })], {
    onGet: (uid, n, byId) => { byId.set(uid, { ...byId.get(uid), metadata: { ...byId.get(uid).metadata, lastRefreshTime: new Date().toUTCString() } }); },
  });
  const r = await purgeGuests({ db: fakeDb(), auth, purge: fakePurge(auth), log: quiet }, { apply: true, now: NOW });
  assert.strictEqual(r.skipped.active, 1);
  assert.strictEqual(r.deleted, 0);
});

test('a profile marked convertedFromGuest is never touched', async () => {
  const auth = fakeAuth([guest('g4', { createdDaysAgo: 60 })]);
  const purge = fakePurge(auth);
  const r = await purgeGuests({ db: fakeDb({ g4: { convertedFromGuest: true } }), auth, purge, log: quiet }, { apply: true, now: NOW });
  assert.strictEqual(r.skipped.converted, 1);
  assert.strictEqual(purge.calls.length, 0);
});

test('the cap is respected, longest inactive first', async () => {
  const users = Array.from({ length: 7 }, (_, i) => guest(`g${i}`, { createdDaysAgo: 40 + i * 10 }));
  const auth = fakeAuth(users, { pageSize: 3 });
  const purge = fakePurge(auth);
  const r = await purgeGuests({ db: fakeDb(), auth, purge, log: quiet }, { apply: true, cap: 3, now: NOW });
  assert.strictEqual(r.found, 7);
  assert.strictEqual(r.selected, 3);
  assert.strictEqual(r.deleted, 3);
  assert.deepStrictEqual(purge.calls.map((c) => c.uid), ['g6', 'g5', 'g4']);
});

test('dry run (the default) deletes and disables nothing, and lists what it would delete', async () => {
  const auth = fakeAuth([guest('g5', { createdDaysAgo: 60 }), guest('g6', { createdDaysAgo: 45 })]);
  const purge = fakePurge(auth);
  const r = await purgeGuests({ db: fakeDb(), auth, purge, log: quiet }, { now: NOW });
  assert.strictEqual(r.mode, 'dry-run');
  assert.strictEqual(r.wouldDelete, 2);
  assert.strictEqual(r.deleted, 0);
  assert.strictEqual(purge.calls.length, 0);
  assert.deepStrictEqual(auth.updates, []);
  assert.deepStrictEqual(r.uids, ['g5', 'g6']);
  assert.ok(!summaryLine(r).includes('g5'), 'the summary line has counts only');
});

test('a purge that leaves the Auth user is counted as failed, and the run goes on', async () => {
  const auth = fakeAuth([guest('bad', { createdDaysAgo: 90 }), guest('good', { createdDaysAgo: 80 })]);
  const purge = async (deps, uid) => (uid === 'bad' ? { authUserDeleted: false, errors: ['authUser: boom'] } : { authUserDeleted: true, errors: [] });
  const lines = [];
  const r = await purgeGuests({ db: fakeDb(), auth, purge, log: (l) => lines.push(l) }, { apply: true, now: NOW });
  assert.strictEqual(r.failed, 1);
  assert.strictEqual(r.deleted, 1);
  assert.match(lines.join('\n'), /bad failed: authUser: boom/);
});

test('the daily job is a dry run unless GUEST_PURGE_APPLY=true, and is scheduled daily', () => {
  const root = path.join(__dirname, '..', '..');
  const bg = fs.readFileSync(path.join(root, 'netlify/functions/guest-purge-background.js'), 'utf8');
  assert.match(bg, /String\(process\.env\.GUEST_PURGE_APPLY \|\| ''\)\.toLowerCase\(\) === 'true'/);
  assert.match(bg, /claimJobTrigger\(db, event, 'guest-purge'\)/, 'only runs for its own nonce');
  assert.match(fs.readFileSync(path.join(root, 'netlify.toml'), 'utf8'), /\[functions\."guest-purge"\]\n\s+schedule = "\d+ \d+ \* \* \*"/);
});

test('the backlog script is a dry run unless --apply, and never shortens the window', () => {
  assert.deepStrictEqual(parseArgs([]), { apply: false, limit: 200, days: 30 });
  assert.strictEqual(parseArgs(['--apply']).apply, true);
  assert.strictEqual(parseArgs(['--limit', '500']).limit, 500);
  assert.throws(() => parseArgs(['--days', '7']), /at least 30/);
  assert.throws(() => parseArgs(['--force']), /Unknown argument/);
});

test('Admin → Users gets guest, last active and purge-due from the same helper (5.60.67)', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', '..', 'netlify/functions/admin-list-auth-users.js'), 'utf8');
  assert.match(src, /require\('\.\/lib\/guestPurge'\)/);
  assert.match(src, /guest: isGuest\(u\)/);
  assert.match(src, /purgeDue: isDue\(u\)/);
  assert.match(src, /lastActiveAt: toIso\(lastActiveMs\(u\)\)/);
});

run('Guest purge (lib/guestPurge.js)');
