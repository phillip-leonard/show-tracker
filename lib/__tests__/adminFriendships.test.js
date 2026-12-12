/**
 * lib/adminFriendships.js (5.60.61): Admin → Friendships. One row per pair
 * whichever side the records are on, the odd records flagged and never
 * dropped, and tiles that are counts of the same rows.
 *
 *   node lib/__tests__/adminFriendships.test.js
 */

const assert = require('assert');
const {
  buildFriendships, filterFriendships, sortFriendships, friendshipsCsv,
} = require('../adminFriendships');

let passed = 0;
let failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log(`  ✓ ${name}`); } catch (e) { failed++; console.error(`  ✗ ${name}\n    ${e.message}`); }
}

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 0, 10, 12);
const people = {
  alice: { name: 'Alice', email: 'alice@example.com', photoURL: '' },
  bob: { name: 'Bob', email: 'bob@example.com', photoURL: '' },
  carol: { name: 'Carol', email: 'carol@example.com', photoURL: '' },
  dan: { name: 'Dan', email: 'dan@example.com', photoURL: '' },
  erin: { name: 'Erin', email: 'erin@example.com', photoURL: '' },
};
const edge = (owner, friendUid, addedAt = null, docId = friendUid) => ({ owner, friendUid, docId, addedAt });

function fixture() {
  return buildFriendships({
    edges: [
      edge('alice', 'bob', T0 + 2 * DAY), edge('bob', 'alice', T0 + DAY), // friends since the earlier side
      edge('alice', 'carol', T0), edge('carol', 'alice', null), // friends
      edge('dan', 'alice', T0 + 3 * DAY), // one-sided: Alice never listed Dan
    ],
    requests: [
      { from: 'erin', to: 'bob', status: 'pending', createdAt: T0 + 5 * DAY },
      { from: 'carol', to: 'bob', status: 'declined', createdAt: T0 },
      { from: 'carol', to: 'alice', status: 'accepted', createdAt: T0 - DAY, acceptedAt: T0 - DAY },
    ],
    people,
    totalAccounts: 5,
  });
}

console.log('\nAdmin friendships (lib/adminFriendships.js)');

test('each pair once, whichever side holds the records', () => {
  const { rows } = fixture();
  assert.deepStrictEqual(rows.map((r) => r.id).sort(), ['alice|bob', 'alice|carol', 'alice|dan', 'bob|erin']);
  const ab = rows.find((r) => r.id === 'alice|bob');
  assert.strictEqual(ab.status, 'friends');
  assert.strictEqual(ab.since, T0 + DAY, 'the earlier of the two addedAt');
  assert.deepStrictEqual(ab.issues, []);
});

test('a declined request is no row; an accepted one only dates a friendship', () => {
  const { rows } = fixture();
  assert.ok(!rows.some((r) => r.id === 'bob|carol'));
  assert.strictEqual(rows.find((r) => r.id === 'alice|carol').since, T0, 'addedAt wins over acceptedAt');
  const undated = buildFriendships({
    edges: [edge('x', 'y'), edge('y', 'x')],
    requests: [{ from: 'x', to: 'y', status: 'accepted', acceptedAt: T0 }],
    people: { x: {}, y: {} },
  });
  assert.strictEqual(undated.rows[0].since, T0, 'acceptedAt when neither edge has addedAt');
});

test('pending: the sender is User A and sentBy, dated by the request', () => {
  const r = fixture().rows.find((x) => x.id === 'bob|erin');
  assert.strictEqual(r.status, 'pending');
  assert.strictEqual(r.a, 'erin');
  assert.strictEqual(r.b, 'bob');
  assert.strictEqual(r.sentBy, 'erin');
  assert.strictEqual(r.since, T0 + 5 * DAY);
});

test('one-sided edges are rows, flagged, with the lister as User A', () => {
  const r = fixture().rows.find((x) => x.id === 'alice|dan');
  assert.strictEqual(r.status, 'one-sided');
  assert.strictEqual(r.a, 'dan');
  assert.deepStrictEqual(r.issues, ['one-sided']);
});

test('accepting moves a pair from pending to friends', () => {
  const before = buildFriendships({ requests: [{ from: 'x', to: 'y', status: 'pending', createdAt: T0 }], people: { x: {}, y: {} } });
  assert.strictEqual(before.rows[0].status, 'pending');
  const after = buildFriendships({
    edges: [edge('x', 'y', T0 + DAY), edge('y', 'x', T0 + DAY)],
    requests: [{ from: 'x', to: 'y', status: 'accepted', createdAt: T0, acceptedAt: T0 + DAY }],
    people: { x: {}, y: {} },
  });
  assert.strictEqual(after.rows.length, 1);
  assert.strictEqual(after.rows[0].status, 'friends');
});

test('odd records are flagged, never dropped', () => {
  const { rows } = buildFriendships({
    edges: [
      edge('a', 'b'), edge('b', 'a'), edge('a', 'b', null, 'autoId123'), // duplicate + id mismatch
      edge('c', 'd'), edge('d', 'c'), // blocked but still connected
      edge('e', 'e'), // lists themselves
      edge('f', 'gone'), edge('gone', 'f'), // the other account was deleted
      edge('h', 'i'), edge('i', 'h'), // friends with a stale pending request
      edge('j', 'k'), // one-sided with a pending request: pending
    ],
    requests: [
      { from: 'h', to: 'i', status: 'pending', createdAt: T0 },
      { from: 'j', to: 'k', status: 'pending', createdAt: T0 },
      { from: 'k', to: 'j', status: 'pending', createdAt: T0 + DAY },
    ],
    blocks: [{ uid: 'c', blockedUserIds: ['d'] }],
    people: Object.fromEntries('abcdefhijk'.split('').map((u) => [u, { name: u }])),
  });
  const issues = (id) => rows.find((r) => r.id === id).issues;
  assert.deepStrictEqual(issues('a|b'), ['duplicate', 'id-mismatch']);
  assert.deepStrictEqual(issues('c|d'), ['blocked']);
  assert.deepStrictEqual(issues('e|e'), ['self']);
  assert.deepStrictEqual(issues('f|gone'), ['missing-account']);
  assert.deepStrictEqual(issues('h|i'), ['stale-pending']);
  const jk = rows.find((r) => r.id === 'j|k');
  assert.strictEqual(jk.status, 'pending');
  assert.strictEqual(jk.sentBy, 'j', 'the earlier request');
  assert.deepStrictEqual(jk.issues, ['duplicate-pending', 'one-sided']);
  assert.strictEqual(rows.length, 6);
});

test('the tiles are counts of the rows', () => {
  const { rows, summary } = fixture();
  assert.strictEqual(summary.friendships, rows.filter((r) => r.status === 'friends').length);
  assert.strictEqual(summary.friendships, 2);
  assert.strictEqual(summary.pending, 1);
  assert.strictEqual(summary.oneSided, 1);
  assert.strictEqual(summary.withIssues, 1);
  // Alice has 2 friends, Bob and Carol 1 each: 3 users with a friend.
  assert.strictEqual(summary.usersWithFriends, 3);
  assert.strictEqual(summary.usersWithFriendsPct, 60);
  assert.strictEqual(summary.usersWithoutFriends, 2);
  assert.strictEqual(summary.usersWithoutFriendsPct, 40);
  assert.strictEqual(summary.avgFriends, 1.3); // (2 + 1 + 1) / 3
  assert.deepStrictEqual(summary.topConnected, [{ uid: 'alice', friends: 2 }, { uid: 'bob', friends: 1 }, { uid: 'carol', friends: 1 }]);
});

test('a deleted friend counts for the person still here, not as a user', () => {
  const { summary } = buildFriendships({ edges: [edge('f', 'gone'), edge('gone', 'f')], people: { f: { name: 'F' } }, totalAccounts: 4 });
  assert.strictEqual(summary.usersWithFriends, 1);
  assert.strictEqual(summary.usersWithoutFriends, 3);
  assert.strictEqual(summary.avgFriends, 1);
  assert.deepStrictEqual(summary.topConnected, [{ uid: 'f', friends: 1 }]);
});

test('no accounts, no friendships: zeros, not NaN', () => {
  const { rows, summary } = buildFriendships({});
  assert.deepStrictEqual(rows, []);
  assert.strictEqual(summary.avgFriends, 0);
  assert.strictEqual(summary.usersWithFriendsPct, 0);
});

test('search either person by name or email; status; "Friends of…"', () => {
  const { rows } = fixture();
  const ids = (list) => list.map((r) => r.id).sort();
  assert.deepStrictEqual(ids(filterFriendships(rows, { search: 'ERIN' }, people)), ['bob|erin']);
  assert.deepStrictEqual(ids(filterFriendships(rows, { search: 'carol@' }, people)), ['alice|carol']);
  assert.deepStrictEqual(ids(filterFriendships(rows, { status: 'friends' }, people)), ['alice|bob', 'alice|carol']);
  assert.deepStrictEqual(ids(filterFriendships(rows, { status: 'issues' }, people)), ['alice|dan']);
  assert.deepStrictEqual(ids(filterFriendships(rows, { focus: 'bob' }, people)), ['alice|bob', 'bob|erin']);
  assert.deepStrictEqual(ids(filterFriendships(rows, { focus: 'bob', status: 'pending' }, people)), ['bob|erin']);
});

test('sort: Since newest first by default, undated last either way', () => {
  const { rows } = fixture();
  const withUndated = [...rows, { id: 'zz|zz', a: 'zz', b: 'zz', status: 'one-sided', since: null, issues: [] }];
  assert.deepStrictEqual(sortFriendships(withUndated, undefined, people).map((r) => r.id), ['bob|erin', 'alice|dan', 'alice|bob', 'alice|carol', 'zz|zz']);
  assert.deepStrictEqual(sortFriendships(withUndated, { key: 'since', dir: 'asc' }, people).map((r) => r.id), ['alice|carol', 'alice|bob', 'alice|dan', 'bob|erin', 'zz|zz']);
  assert.deepStrictEqual(sortFriendships(rows, { key: 'a', dir: 'asc' }, people).map((r) => r.a), ['alice', 'alice', 'dan', 'erin']);
  assert.deepStrictEqual(sortFriendships(rows, { key: 'status', dir: 'asc' }, people).map((r) => r.status), ['friends', 'friends', 'pending', 'one-sided']);
  assert.strictEqual(sortFriendships(rows, { key: 'issues', dir: 'desc' }, people)[0].id, 'alice|dan');
});

test('CSV: the view as shown, quoted, with formulas defused', () => {
  const { rows } = fixture();
  const csv = friendshipsCsv(rows.filter((r) => r.id === 'bob|erin'), people).split('\n');
  assert.strictEqual(csv[0], 'User A,User A email,User B,User B email,Status,Sent by,Since,Issues');
  assert.match(csv[1], /^Erin,erin@example\.com,Bob,bob@example\.com,Pending,Erin,2026-01-1[45],$/);
  const odd = friendshipsCsv([{ id: 'p|q', a: 'p', b: 'q', status: 'friends', since: null, issues: [] }],
    { p: { name: '=HYPERLINK("x")', email: '' }, q: { name: 'Smith, Jo', email: '' } }).split('\n')[1];
  assert.strictEqual(odd, `"'=HYPERLINK(""x"")",,"Smith, Jo",,Friends,,,`);
});

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
