/**
 * admin-friendships (5.60.61): the admin-only, read-only data for Admin →
 * Friendships, against the in-memory Firestore. Refuses everyone but an
 * admin, writes nothing, returns each pair once with only the people it
 * names, and a request accepted through friends.js shows as friends on the
 * next load.
 *
 *   node tests/security/adminFriendships.test.js
 */

const { test, run } = require('../email/harness');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { createFakeDb, createFakeAuth } = require('../email/fakeFirestore');
const { __setTestFirebase } = require('../../netlify/functions/lib/firebaseAdmin');
const adminFriendships = require('../../netlify/functions/admin-friendships');
const friends = require('../../netlify/functions/friends');

const ADMIN = { uid: 'adminUid000001', email: 'admin@example.com', admin: true };
const ALICE = { uid: 'aliceUid000001', email: 'alice@example.com' };
const BOB = { uid: 'bobUid00000001', email: 'bob@example.com' };
const CAROL = { uid: 'carolUid000001', email: 'carol@example.com' };
const DAN = { uid: 'danUid00000001', email: 'dan@example.com' };
const GUEST = { uid: 'guestUid000001' };
// The allowlisted address without email_verified is not an admin.
const UNVERIFIED = { uid: 'unverified0001', email: 'phillip.leonard@gmail.com', email_verified: false };

let db;
function setup() {
  db = createFakeDb();
  const account = (u) => ({ ...u, providerData: [{ providerId: 'password' }] });
  const users = [account(ADMIN), account(ALICE), account(BOB), account(CAROL), account(DAN), { ...GUEST, providerData: [] }];
  const fakeAuth = createFakeAuth({
    tokens: { 'admin-token': ADMIN, 'alice-token': ALICE, 'bob-token': BOB, 'unverified-token': UNVERIFIED },
    users,
  });
  fakeAuth.listUsers = async () => ({ users, pageToken: undefined });
  __setTestFirebase({ db, auth: fakeAuth });
  db._put(`userProfiles/${ALICE.uid}`, { displayName: 'Alice', photoURL: 'https://example.com/a.jpg', handle: 'alice', bio: 'private-ish' });
  db._put(`userProfiles/${BOB.uid}`, { firstName: 'Bob' });
  db._put(`userProfiles/${CAROL.uid}`, { displayName: 'Carol' });
  db._put(`userProfiles/${DAN.uid}`, { displayName: 'Dan' });
  const friendOf = (a, b) => db._put(`users/${a}/friends/${b}`, { friendUid: b, friendName: 'x', friendEmail: 'leak@example.com', addedAt: new Date('2026-03-01T12:00:00Z') });
  friendOf(ALICE.uid, BOB.uid);
  friendOf(BOB.uid, ALICE.uid);
  friendOf(DAN.uid, ALICE.uid); // one-sided
  db._put('friendRequests/r1', { from: CAROL.uid, to: ALICE.uid, fromName: 'Carol', toName: 'Alice', status: 'pending', createdAt: new Date('2026-04-01T12:00:00Z') });
}

const get = (token, method = 'GET') => adminFriendships.handler({
  httpMethod: method,
  headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), origin: 'https://mysetlists.net' },
});
const json = (res) => JSON.parse(res.body);

test('refuses anyone who is not an admin', async () => {
  setup();
  assert.strictEqual((await get(null)).statusCode, 401);
  assert.strictEqual((await get('not-a-token')).statusCode, 401);
  const alice = await get('alice-token');
  assert.strictEqual(alice.statusCode, 403);
  assert.ok(!/alice|bob|carol/i.test(alice.body), 'a refusal carries no data');
  assert.strictEqual((await get('unverified-token')).statusCode, 403);
  assert.strictEqual((await get('admin-token', 'POST')).statusCode, 405);
});

test('admin: each pair once, statuses, tiles that match the rows', async () => {
  setup();
  const res = await get('admin-token');
  assert.strictEqual(res.statusCode, 200, res.body);
  const { rows, summary } = json(res);
  const key = (r) => [r.a, r.b].sort().join('|');
  assert.strictEqual(rows.length, 3);
  assert.strictEqual(new Set(rows.map(key)).size, rows.length, 'no pair twice');
  const byPair = Object.fromEntries(rows.map((r) => [key(r), r]));
  assert.strictEqual(byPair[[ALICE.uid, BOB.uid].sort().join('|')].status, 'friends');
  const pending = byPair[[ALICE.uid, CAROL.uid].sort().join('|')];
  assert.strictEqual(pending.status, 'pending');
  assert.strictEqual(pending.sentBy, CAROL.uid);
  const oneSided = byPair[[ALICE.uid, DAN.uid].sort().join('|')];
  assert.strictEqual(oneSided.status, 'one-sided');
  assert.deepStrictEqual(oneSided.issues, ['one-sided']);
  assert.strictEqual(summary.friendships, rows.filter((r) => r.status === 'friends').length);
  assert.strictEqual(summary.pending, 1);
  assert.strictEqual(summary.oneSided, 1);
  assert.strictEqual(summary.totalAccounts, 5, 'the guest is not an account');
  assert.strictEqual(summary.usersWithFriends, 2);
  assert.strictEqual(summary.usersWithoutFriends, 3);
});

test('people: only those the table names, and only name, email, avatar', async () => {
  setup();
  const { people } = json(await get('admin-token'));
  assert.deepStrictEqual(Object.keys(people).sort(), [ALICE.uid, BOB.uid, CAROL.uid, DAN.uid].sort());
  assert.deepStrictEqual(people[ALICE.uid], { name: 'Alice', email: 'alice@example.com', photoURL: 'https://example.com/a.jpg' });
  assert.strictEqual(people[BOB.uid].name, 'Bob', 'firstName when there is no displayName');
  assert.ok(!JSON.stringify(json(await get('admin-token'))).includes('leak@example.com'), 'friend-entry fields stay put');
});

test('read-only: nothing is written', async () => {
  setup();
  const before = db._writes.length;
  await get('admin-token');
  assert.strictEqual(db._writes.length, before);
});

test('a request accepted through friends.js is friends on the next load', async () => {
  setup();
  const res = await friends.handler({
    httpMethod: 'POST',
    headers: { authorization: 'Bearer alice-token', origin: 'https://mysetlists.net' },
    body: JSON.stringify({ action: 'accept', requestId: 'r1' }),
  });
  assert.strictEqual(res.statusCode, 200, res.body);
  const { rows, summary } = json(await get('admin-token'));
  const ac = rows.find((r) => [r.a, r.b].sort().join('|') === [ALICE.uid, CAROL.uid].sort().join('|'));
  assert.strictEqual(ac.status, 'friends');
  assert.strictEqual(summary.pending, 0);
  assert.strictEqual(summary.friendships, 2);
});

test('the tab reaches it through apiFetch and the function checks isAdmin', () => {
  const root = path.join(__dirname, '../..');
  const src = fs.readFileSync(path.join(root, 'netlify/functions/admin-friendships.js'), 'utf8');
  assert.ok(/isAdmin\(decoded\)/.test(src));
  // (emails.set is the uid → address Map, not Firestore.)
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/emails\.set\(/g, '');
  assert.ok(!/\.(set|update|delete|add|create)\(|batch\(|runTransaction/.test(code), 'no writes in the function');
  const tab = fs.readFileSync(path.join(root, 'components/admin/FriendshipsTab.jsx'), 'utf8');
  assert.ok(tab.includes("apiFetch('/.netlify/functions/admin-friendships'"));
  assert.ok(!/firebase\/firestore/.test(tab), 'the tab never reads Firestore itself');
});

run('Admin friendships (netlify/functions/admin-friendships.js)');
