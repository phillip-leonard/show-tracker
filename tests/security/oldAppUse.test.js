/**
 * Old app use (5.60.91): who still runs the Capacitor app, recorded beside
 * any wrapped function and counted for the admin.
 *
 *   node tests/security/oldAppUse.test.js
 */

const { test, run } = require('../email/harness');
const assert = require('node:assert');
const { createFakeDb, createFakeAuth } = require('../email/fakeFirestore');
const { __setTestFirebase } = require('../../netlify/functions/lib/firebaseAdmin');
const { withAppCheck } = require('../../netlify/functions/lib/appCheck');
const { noteOldApp, __reset } = require('../../netlify/functions/lib/oldAppUse');
const admin = require('../../netlify/functions/admin-old-app-use');

const DAY = 24 * 60 * 60 * 1000;
const OLD = 'capacitor://localhost';
const tokens = {
  alice: { uid: 'alice', email: 'a@example.com', firebase: { sign_in_provider: 'password', identities: { email: ['a@example.com'] } } },
  guest: { uid: 'guest', firebase: { sign_in_provider: 'anonymous', identities: {} } },
  boss: { uid: 'boss', email: 'b@example.com', admin: true },
};
const event = (token, origin, httpMethod = 'POST') => ({
  httpMethod, headers: { ...(token && { authorization: `Bearer ${token}` }), ...(origin && { origin }) },
});
const ok = async () => ({ statusCode: 200, body: 'ok' });

let db;
function setup() {
  db = createFakeDb();
  __reset();
  __setTestFirebase({ db, auth: createFakeAuth({ tokens }) });
}
const ids = () => db._list('oldAppUse').map((d) => d.id).sort();

test('the old app is recorded: the account, and the latest request of all', async () => {
  setup();
  const res = await withAppCheck('friends', ok)(event('alice', OLD));
  assert.strictEqual(res.body, 'ok');
  assert.deepStrictEqual(ids(), ['_any', 'alice']);
  assert.deepStrictEqual(Object.keys(db._get('oldAppUse/alice')).sort(), ['lastSeenAt', 'uid']);
  assert.deepStrictEqual(Object.keys(db._get('oldAppUse/_any')), ['lastSeenAt'], 'no user on it');
});

test('the website and the native app are not, nor is a preflight', async () => {
  setup();
  const h = withAppCheck('friends', ok);
  await h(event('alice', 'https://mysetlists.net'));
  await h(event('alice'));
  await h(event('alice', OLD, 'OPTIONS'));
  assert.deepStrictEqual(ids(), []);
});

test('signed out, a guest or a bad token: only the latest request', async () => {
  for (const token of [null, 'guest', 'forged']) {
    setup();
    await noteOldApp(event(token, OLD), 'friends');
    assert.deepStrictEqual(ids(), ['_any'], String(token));
  }
});

test('deleting an account records nothing', async () => {
  setup();
  await withAppCheck('delete-account', ok)(event('alice', OLD));
  assert.deepStrictEqual(ids(), []);
});

test('an account is written once a day, and again the next', async () => {
  setup();
  const now = Date.now();
  const writes = () => db._writes.filter(([, p]) => p === 'oldAppUse/alice').length;
  await noteOldApp(event('alice', OLD), 'friends', { now });
  await noteOldApp(event('alice', OLD), 'friends', { now: now + DAY / 2 });
  assert.strictEqual(writes(), 1);
  await noteOldApp(event('alice', OLD), 'friends', { now: now + DAY });
  assert.strictEqual(writes(), 2);
});

test('a failed or stuck write never fails the request; a failing handler still fails', async () => {
  const warn = console.warn;
  console.warn = () => {};
  try {
    for (const set of [async () => { throw new Error('down'); }, () => new Promise(() => {})]) {
      setup();
      __setTestFirebase({ db: { collection: () => ({ doc: () => ({ set }) }) }, auth: createFakeAuth({ tokens }) });
      const started = Date.now();
      assert.strictEqual((await withAppCheck('friends', ok)(event('alice', OLD))).statusCode, 200);
      assert.ok(Date.now() - started < 3000);
    }
    setup();
    await assert.rejects(withAppCheck('friends', async () => { throw new Error('handler'); })(event('alice', OLD)), /handler/);
  } finally { console.warn = warn; }
});

test('admin only: 401 signed out, 403 for anyone else', async () => {
  setup();
  assert.strictEqual((await admin.handler(event(null, null, 'GET'))).statusCode, 401);
  assert.strictEqual((await admin.handler(event('alice', null, 'GET'))).statusCode, 403);
});

test('the counts: 7 and 30 days, you marked, no ids', async () => {
  setup();
  const ask = async () => JSON.parse((await admin.handler(event('boss', null, 'GET'))).body);
  assert.deepStrictEqual(await ask(), { last7: { accounts: 0, includesYou: false }, last30: { accounts: 0, includesYou: false }, lastRequestAt: null });
  const ago = (days) => new Date(Date.now() - days * DAY);
  const latest = ago(0.5);
  db._put('oldAppUse/_any', { lastSeenAt: latest });
  db._put('oldAppUse/alice', { uid: 'alice', lastSeenAt: ago(2) });
  db._put('oldAppUse/boss', { uid: 'boss', lastSeenAt: ago(10) });
  db._put('oldAppUse/carol', { uid: 'carol', lastSeenAt: ago(31) });
  assert.deepStrictEqual(await ask(), {
    last7: { accounts: 1, includesYou: false }, last30: { accounts: 2, includesYou: true }, lastRequestAt: latest.getTime(),
  });
});

run('Old app use');
