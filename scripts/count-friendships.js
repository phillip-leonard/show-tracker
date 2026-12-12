#!/usr/bin/env node
/**
 * count-friendships — the Part 1 audit for the admin Friendships tab.
 * Read-only; prints counts only, never an id, a name or an address.
 *
 *   node scripts/count-friendships.js
 *
 * Reads FIREBASE_PRIVATE_KEY, FIREBASE_CLIENT_EMAIL and FIREBASE_PROJECT_ID
 * from .env / .env.local or the environment, as count-festival-records.js does.
 *
 * Where friendships live (netlify/functions/friends.js):
 *   users/{uid}/friends/{friendUid}   one edge per direction; a friendship is
 *                                     both edges (makeFriends writes them in
 *                                     one batch). Owners may still create
 *                                     their own edge (firestore.rules), so a
 *                                     one-sided edge can exist.
 *   friendRequests/{id}               { from, to, status: pending|accepted|declined, createdAt, acceptedAt? }
 *   invites/{id}                      { inviterUid, inviteeEmail, status, acceptedByUid?, acceptedAt? }
 *   userBlocks/{uid}                  { blockedUserIds: [] }
 *   userProfiles/{uid}.invitedByUid   set by an accepted invite or a signed referral link
 */

const path = require('path');
const fs = require('fs');

(function loadDotEnv() {
  for (const name of ['.env', '.env.local']) {
    const file = path.join(__dirname, '..', name);
    if (!fs.existsSync(file)) continue;
    for (const raw of fs.readFileSync(file, 'utf8').split('\n')) {
      const m = raw.trim().match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
      if (!m) continue;
      let value = m[2].trim();
      if (/^(["']).*\1$/.test(value)) value = value.slice(1, -1);
      if (process.env[m[1]] === undefined) process.env[m[1]] = value;
    }
  }
}());

const pairKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const bump = (obj, key, n = 1) => { obj[key] = (obj[key] || 0) + n; };

async function main() {
  const { getApps, initializeApp, cert } = require('firebase-admin/app');
  const { getFirestore } = require('firebase-admin/firestore');
  const { getAuth } = require('firebase-admin/auth');
  // The same guest test the stats jobs use (5.60.13).
  const { isAnonymousAuthUser } = require('../netlify/functions/lib/firebaseAdmin');
  if (!getApps().length) {
    const privateKey = (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n');
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const projectId = process.env.FIREBASE_PROJECT_ID;
    if (!privateKey || !clientEmail || !projectId) {
      console.error('FIREBASE_PRIVATE_KEY, FIREBASE_CLIENT_EMAIL and FIREBASE_PROJECT_ID must be set (in .env or the environment).');
      process.exit(1);
    }
    initializeApp({ credential: cert({ privateKey, clientEmail, projectId }), projectId });
  }
  const db = getFirestore();

  // ── Accounts ────────────────────────────────────────────────────────
  const authUids = new Set();
  let anonymous = 0;
  let pageToken;
  do {
    const page = await getAuth().listUsers(1000, pageToken);
    for (const u of page.users) {
      if (isAnonymousAuthUser(u)) anonymous += 1; else authUids.add(u.uid);
    }
    pageToken = page.pageToken;
  } while (pageToken);
  const profiles = await db.collection('userProfiles').get();
  const profileUids = new Set(profiles.docs.map((d) => d.id));
  const invitedBy = new Map(profiles.docs.filter((d) => d.data().invitedByUid).map((d) => [d.id, d.data().invitedByUid]));

  // ── Friend edges ────────────────────────────────────────────────────
  const edgeDocs = (await db.collectionGroup('friends').get()).docs
    .filter((d) => /^users\/[^/]+\/friends\/[^/]+$/.test(d.ref.path));
  const fields = {};
  const edges = new Map(); // `${owner}>${friend}` -> count of docs naming it
  let idMismatch = 0;
  let selfEdges = 0;
  let noAddedAt = 0;
  for (const d of edgeDocs) {
    const owner = d.ref.parent.parent.id;
    const data = d.data();
    Object.keys(data).forEach((k) => bump(fields, k));
    const friend = String(data.friendUid || d.id);
    if (data.friendUid && data.friendUid !== d.id) idMismatch += 1;
    if (friend === owner) { selfEdges += 1; continue; }
    if (!data.addedAt) noAddedAt += 1;
    bump(edges, `${owner}>${friend}`);
  }
  const duplicateEdges = [...edges.values()].filter((n) => n > 1).length;

  const pairs = new Map(); // pairKey -> { ab, ba }
  for (const key of edges.keys()) {
    const [owner, friend] = key.split('>');
    const k = pairKey(owner, friend);
    const p = pairs.get(k) || { a: owner < friend ? owner : friend, sides: new Set() };
    p.sides.add(owner);
    pairs.set(k, p);
  }
  let mutual = 0;
  let oneSided = 0;
  let toMissingAccount = 0;
  const degree = new Map();
  const mutualKeys = new Set();
  for (const [k, p] of pairs) {
    const [x, y] = k.split('|');
    if (!authUids.has(x) || !authUids.has(y)) toMissingAccount += 1;
    if (p.sides.size === 2) {
      mutual += 1;
      mutualKeys.add(k);
      bump(degree, x); bump(degree, y);
    } else {
      oneSided += 1;
    }
  }

  // ── Blocks ──────────────────────────────────────────────────────────
  const blocks = await db.collection('userBlocks').get();
  let blockEntries = 0;
  const blockedPairs = new Set();
  for (const d of blocks.docs) {
    const list = Array.isArray(d.data().blockedUserIds) ? d.data().blockedUserIds : [];
    blockEntries += list.length;
    list.forEach((t) => blockedPairs.add(pairKey(d.id, t)));
  }
  const blockedButEdge = [...blockedPairs].filter((k) => pairs.has(k)).length;

  // ── Requests and invites ────────────────────────────────────────────
  const requests = await db.collection('friendRequests').get();
  const reqStatus = {};
  const pendingPairs = new Map();
  const acceptedReqPairs = new Set();
  let pendingWhileFriends = 0;
  for (const d of requests.docs) {
    const r = d.data();
    bump(reqStatus, r.status || '(none)');
    if (!r.from || !r.to) continue;
    const k = pairKey(r.from, r.to);
    if (r.status === 'pending') {
      bump(pendingPairs, k);
      if (mutualKeys.has(k)) pendingWhileFriends += 1;
    }
    if (r.status === 'accepted') acceptedReqPairs.add(k);
  }
  const duplicatePending = [...pendingPairs.values()].filter((n) => n > 1).length;

  const invites = await db.collection('invites').get();
  const inviteStatus = {};
  const acceptedInvitePairs = new Set();
  for (const d of invites.docs) {
    const i = d.data();
    bump(inviteStatus, i.status || '(none)');
    if (i.status === 'accepted' && i.inviterUid && i.acceptedByUid) acceptedInvitePairs.add(pairKey(i.inviterUid, i.acceptedByUid));
  }

  // How a mutual friendship started, as far as it can be inferred: nothing
  // on the edge records it.
  const origin = { request: 0, invite: 0, referralOrInvite: 0, unknown: 0 };
  for (const k of mutualKeys) {
    const [x, y] = k.split('|');
    if (acceptedReqPairs.has(k)) origin.request += 1;
    else if (acceptedInvitePairs.has(k)) origin.invite += 1;
    else if (invitedBy.get(x) === y || invitedBy.get(y) === x) origin.referralOrInvite += 1;
    else origin.unknown += 1;
  }

  // ── Shows (the cost of "shows together" for every pair) ─────────────
  const showCount = (await db.collectionGroup('shows').count().get()).data().count;

  const accounts = authUids.size;
  const withFriend = degree.size;
  const degrees = [...degree.values()].sort((a, b) => b - a);
  console.log(JSON.stringify({
    accounts: { nonGuestAuthUsers: accounts, guests: anonymous, userProfiles: profileUids.size },
    friendEdges: {
      docs: edgeDocs.length, fields, idMismatch, selfEdges, noAddedAt, duplicateEdges,
    },
    pairs: { total: pairs.size, mutual, oneSided, toMissingAccount, blockedButEdge },
    usersWithFriend: withFriend,
    usersWithoutFriend: accounts - [...degree.keys()].filter((u) => authUids.has(u)).length,
    avgFriendsAmongConnected: withFriend ? +(degrees.reduce((s, n) => s + n, 0) / withFriend).toFixed(2) : 0,
    topDegrees: degrees.slice(0, 5),
    friendRequests: { docs: requests.size, byStatus: reqStatus, duplicatePending, pendingWhileFriends },
    invites: { docs: invites.size, byStatus: inviteStatus },
    blocks: { docs: blocks.size, entries: blockEntries },
    mutualOrigin: origin,
    showsAllUsers: showCount,
  }, null, 2));
}

main().catch((e) => { console.error(e.message); process.exit(1); });
