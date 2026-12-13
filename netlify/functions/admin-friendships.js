/**
 * admin-friendships — read-only data for Admin → Friendships (5.60.61).
 *
 * Every friend connection, one row per pair (lib/adminFriendships.js):
 * mutual friendships, pending requests and edges only one side holds, with
 * the records that shouldn't exist flagged rather than hidden. Nothing is
 * written anywhere, and no rule changes: users still can't read anyone
 * else's friends list.
 *
 * GET → {
 *   rows:    [{ id, a, b, status, sentBy, since (ms|null), issues }]
 *   people:  { [uid]: { name, email, photoURL } }   accounts only, the fields
 *            the Users tab already shows (name, email) plus the avatar
 *   summary: the tiles (lib/adminFriendships.js summarize)
 *   generatedAt
 * }
 * Everything in one response: a few thousand pairs at most for now. If that
 * stops being true, page by pair key.
 *
 * Auth header: Authorization: Bearer {idToken}   401 without, 403 unless isAdmin.
 */

const { withAppCheck } = require('./lib/appCheck');
const { withCors } = require('./lib/cors');
const { getDb, getAdminAuth, verifyUser, isAdmin, isAnonymousAuthUser } = require('./lib/firebaseAdmin');
const { buildFriendships } = require('../../lib/adminFriendships');

const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
};
const reply = (statusCode, body) => ({ statusCode, headers: CORS_HEADERS, body: JSON.stringify(body) });

const EDGE_PATH = /^users\/([^/]+)\/friends\/([^/]+)$/;

function ms(t) {
  if (!t) return null;
  if (t instanceof Date) return t.getTime();
  if (typeof t.toMillis === 'function') return t.toMillis();
  if (typeof t.toDate === 'function') return t.toDate().getTime();
  return null;
}

/** Every account that isn't a guest: uid → email, and how many. */
async function listAccounts(auth) {
  const emails = new Map();
  let pageToken;
  do {
    const page = await auth.listUsers(1000, pageToken);
    for (const u of page.users || []) {
      if (!isAnonymousAuthUser(u)) emails.set(u.uid, u.email || '');
    }
    pageToken = page.pageToken;
  } while (pageToken);
  return emails;
}

async function loadFriendships(db, auth) {
  const [edgeSnap, requestSnap, blockSnap, profileSnap, accounts] = await Promise.all([
    db.collectionGroup('friends').get(),
    db.collection('friendRequests').get(),
    db.collection('userBlocks').get(),
    db.collection('userProfiles').select('displayName', 'firstName', 'photoURL').get(),
    listAccounts(auth),
  ]);

  const edges = [];
  for (const d of edgeSnap.docs) {
    const m = EDGE_PATH.exec(d.ref.path);
    if (!m) continue; // a `friends` collection somewhere else
    const data = d.data() || {};
    edges.push({ owner: m[1], docId: m[2], friendUid: data.friendUid ? String(data.friendUid) : null, addedAt: ms(data.addedAt) });
  }
  const requests = requestSnap.docs.map((d) => {
    const r = d.data() || {};
    return { from: r.from, to: r.to, status: r.status, createdAt: ms(r.createdAt), acceptedAt: ms(r.acceptedAt) };
  });
  const blocks = blockSnap.docs.map((d) => ({ uid: d.id, blockedUserIds: (d.data() || {}).blockedUserIds }));

  const profiles = new Map(profileSnap.docs.map((d) => [d.id, d.data() || {}]));
  const people = {};
  for (const [uid, email] of accounts) {
    const p = profiles.get(uid) || {};
    people[uid] = { name: String(p.displayName || p.firstName || ''), email, photoURL: String(p.photoURL || '') };
  }

  const { rows, summary } = buildFriendships({ edges, requests, blocks, people, totalAccounts: accounts.size });
  // Only the people the table names.
  const named = {};
  for (const r of rows) for (const uid of [r.a, r.b]) if (people[uid]) named[uid] = people[uid];
  return { rows, people: named, summary };
}

exports.handler = async function (event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: CORS_HEADERS, body: '' };
  if (event.httpMethod !== 'GET') return reply(405, { error: 'Method not allowed' });

  const decoded = await verifyUser(event);
  if (!decoded) return reply(401, { error: 'Unauthorized' });
  if (!isAdmin(decoded)) return reply(403, { error: 'Forbidden' });

  try {
    const result = await loadFriendships(getDb(), getAdminAuth());
    return reply(200, { ...result, generatedAt: new Date().toISOString() });
  } catch (e) {
    console.error('[admin-friendships] error:', e);
    return reply(500, { error: 'Could not load friendships' });
  }
};

exports.loadFriendships = loadFriendships;

// CORS allowlist on every response (lib/cors.js).
module.exports.handler = withCors(withAppCheck('admin-friendships', module.exports.handler));
