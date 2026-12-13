/**
 * friends — every write that puts someone into another user's friends
 * list, plus finding a user by email. (5.59.7, S-04 and S-01.)
 *
 * WHY THIS IS A FUNCTION. Being someone's friend lets you read their
 * shows (firestore.rules, users/{uid}/shows). Until 5.59.7 the rules let
 * any signed-in user write users/{X}/friends/{me}, i.e. add themselves to
 * anyone's friends list, because accepting a request, an email invite and
 * a referral link all did that from the browser. The rules now let a
 * client write only its own list (and remove itself from someone else's);
 * the edge in the other person's list is written here, and only after
 * checking the thing that justifies it:
 *
 *   accept        { requestId }  a pending friendRequests doc to the caller
 *   claimInvites  {}             a pending invite to the caller's own
 *                                (token) email address (the client then
 *                                asks send-email for the friend-joined
 *                                email)
 *   referral      { ref }        a signed referral token (lib/referralToken.js);
 *                                a bare uid from an old link becomes a
 *                                friend request instead
 *   referralLink  {}             the caller's own signed referral link
 *   lookupByEmail { email }      the account behind an address: uid and
 *                                display name only. Replaces reading every
 *                                profile's email in the browser (S-01).
 *
 * And, since 5.60.11 (pre-native server moves Part 6), the friend features
 * that read or write someone else's documents, so the app no longer does:
 *   remove             { friendUid }   both sides of a friendship
 *   showsTogether      { friendUid }   the shows the two of you were both at:
 *                                      your show and the friend's (event,
 *                                      rating and setlist only), never the
 *                                      friend's whole history
 *   showsTogetherCounts { friendUids } how many, per friend (the Friends page)
 *   suggestionScan     { showId? }     "were you there together?": creates the
 *                                      showSuggestions for one show of yours,
 *                                      or for all of them
 * Both reads need the friendship to be mutual, which is what let the app
 * read a friend's shows (firestore.rules); a block between the two ends
 * it.
 *
 * And, since 5.60.27 (Stage 2, C-7), blocking, so no app writes another
 * user's documents to do it:
 *   block    { targetUid }  adds them to the caller's userBlocks list, then
 *                           ends everything between the two: the
 *                           friendship (both sides), friend requests either
 *                           way, show tags either way, and the target on the
 *                           caller's upcoming shows' "who's going" lists
 *                           (taggedFriendUids). Records the block
 *                           for the moderation queue (lib/blockNotice.js),
 *                           best-effort. Never tells the blocked user.
 *   unblock  { targetUid }  takes them off the list. The friendship isn't
 *                           restored: that goes back through a request.
 * And, since 5.60.28 (Stage 3, 2a), the rest of the friend writes the
 * browser used to make itself, so the native app makes none:
 *   request       { toUid }      a friend request. Accepts theirs if they
 *                                already asked you. Across a block it
 *                                answers "requested" and writes nothing, so
 *                                the block isn't revealed
 *   decline       { requestId }  a pending request to the caller
 *   cancel        { requestId }  a request the caller sent
 *   invite        { email }      an email invite: the invites document,
 *                                then the email (lib/emailAuthorization.js
 *                                builds it, lib/notificationDelivery.js
 *                                sends it with send-email's limits)
 *   resendInvite  { inviteId }   the email again, at most once a day per
 *                                address; stamps lastSentAt. The rules
 *                                refuse client updates of an invite, so
 *                                the web's resend failed from 5.59.7 until
 *                                this
 *   cancelInvite  { inviteId }   the caller's own invite
 *   lookupByHandle { handle }    an exact, claimed handle → uid and name
 *                                (Stage 3, C-6). Shares lookupByEmail's
 *                                daily limit
 * The rules still allow the old client writes (friendRequests create,
 * decline and delete; invites create and delete) for iOS builds before
 * 5.60.28 (docs/ios-native/GATED-CLEANUPS.md).
 *
 * Since 5.60.29 (Stage 3, 3a), tags and suggestion answers too, in
 * lib/showSocialActions.js: tag, respondTag, revokeTag,
 * refreshUpcomingTags and respondSuggestion. A tag carries the tagger's
 * own stored show, never the request's. The rules still allow the old
 * client writes (showTags and pendingEmailTags create and update,
 * showSuggestions update) for iOS builds before 3.13.45.
 *
 * The rules still let the app write its own userBlocks document and remove
 * itself from someone's friends list, because iOS 3.13.42 and earlier
 * block that way; tightening waits for minSupportedIosVersion
 * (docs/ios-native/GATED-CLEANUPS.md). The rules still let a friend read your shows directly: iOS builds
 * up to 3.13.26 do these reads themselves. Closing that waits for
 * minSupportedIosVersion (docs/ios-native/GATED-CLEANUPS.md).
 *
 * Since 5.60.38 (Stage 6, call B), the activity feed (lib/activityLog.js):
 *   activity  { before? }  the newest entries of the caller's mutual
 *                          friends, blocks and opted-out friends left out:
 *                          { items, next }
 *   rated     { showId }   the "rated" entry for the caller's stored show
 *   shareActivity { on }   "Show my activity to friends": saves it and
 *                          hides or restores the caller's past entries
 * The rules still let an account read userActivity and write its own,
 * because iOS 3.13.53 and earlier do; tightening waits for
 * minSupportedIosVersion (docs/ios-native/GATED-CLEANUPS.md).
 *
 * Auth header: Authorization: Bearer {idToken}
 */

const { withAppCheck } = require('./lib/appCheck');
const { getDb, getAdminAuth, verifyUser, isAnonymous, isAdmin, isAnonymousAuthUser } = require('./lib/firebaseAdmin');
const { authorizeEmail } = require('./lib/emailAuthorization');
const { deliverAuthorized } = require('./lib/notificationDelivery');
const { normalizeEmail, isValidEmail } = require('./lib/unsubscribeToken');
const { signReferral, readReferral } = require('./lib/referralToken');
const { corsHeaders: baseCors } = require('./lib/cors');
const { takeDailyQuota } = require('./lib/rateLimit');
const { showMatchKey } = require('../../lib/showIdentity');
const { suggestionDocId, suggestionDoc, planSuggestions } = require('./lib/showSuggestions');
const { recordBlockNotice } = require('./lib/blockNotice');
const showSocialActions = require('./lib/showSocialActions');
// True if either has blocked the other (userBlocks/{uid}.blockedUserIds).
const { blockedBetween } = require('./lib/blocks');
const { recordActivity, readFriendActivity, setActivityVisibility } = require('./lib/activityLog');

const APP_URL = 'https://mysetlists.net';
// A referral or invite names its inviter on the new account's profile
// only if the account is this new (the referrer is parked in storage
// until the next sign-in, and an existing user who once opened a friend's
// link was not invited by them).
const NEW_ACCOUNT_MS = 24 * 60 * 60 * 1000;
// lookupByEmail answers at most this many times per user per day
// (rateLimits/friend_lookup_{uid}_{day}, lib/rateLimit.js).
const LOOKUPS_PER_DAY = 50;
// Shows Together and suggestion scans read two accounts' shows each; these
// keep a script from turning them into a crawler (per user per UTC day).
const TOGETHER_PER_DAY = 500;
const SUGGESTION_SCANS_PER_DAY = 300;
// Friend requests per user per UTC day (a request names its sender to the
// recipient, so a script mustn't be able to spray them).
const REQUESTS_PER_DAY = 100;
// The activity feed: reads and rating entries per user per UTC day.
const ACTIVITY_READS_PER_DAY = 600;
const SHARE_TOGGLES_PER_DAY = 50;
const RATED_PER_DAY = 1000;
// The handle rule moderate-content.js claims with (3–20 of a-z, 0-9, _).
const HANDLE_RE = /^[a-z0-9_]{3,20}$/;

const corsHeaders = (event) => baseCors(event, { methods: 'POST, OPTIONS' });

class Refusal extends Error {
  constructor(status, message, code = null) { super(message); this.status = status; this.code = code; }
}
const refuse = (status, message, code = null) => { throw new Refusal(status, message, code); };

function profileName(p, fallback) {
  return String((p && (p.displayName || p.firstName)) || fallback).slice(0, 80);
}

async function getProfile(db, uid) {
  const snap = await db.doc(`userProfiles/${uid}`).get();
  return snap.exists ? snap.data() : {};
}

async function authEmail(auth, uid) {
  try {
    const u = await auth.getUser(uid);
    return u && u.email ? normalizeEmail(u.email) : '';
  } catch {
    return '';
  }
}


/** The friend-list entry `owner` keeps for `friendUid`. */
async function friendEntry(db, auth, friendUid) {
  const p = await getProfile(db, friendUid);
  return {
    friendUid,
    friendName: profileName(p, 'Friend'),
    friendEmail: await authEmail(auth, friendUid),
    friendPhotoURL: String(p.photoURL || ''),
    addedAt: new Date(),
  };
}

/**
 * Writes the edge both ways (a batch, so never half a friendship).
 * Returns false if they were already friends.
 */
async function makeFriends(db, auth, a, b) {
  const refA = db.doc(`users/${a}/friends/${b}`);
  const refB = db.doc(`users/${b}/friends/${a}`);
  const [hasA, hasB] = await Promise.all([refA.get(), refB.get()]);
  if (hasA.exists && hasB.exists) return false;
  const batch = db.batch();
  if (!hasA.exists) batch.set(refA, await friendEntry(db, auth, b));
  if (!hasB.exists) batch.set(refB, await friendEntry(db, auth, a));
  await batch.commit();
  return true;
}

// ── Blocking (5.60.27) ────────────────────────────────────────────────

/** The other person in a block or unblock: a uid, never the caller. */
function blockTarget(uid, body) {
  const target = String(body.targetUid || '');
  if (!target || target === uid || target.includes('/') || target.length > 128) refuse(400, 'Who should be blocked?');
  return target;
}

/** Adds or removes `target` on `uid`'s block list, in a transaction. True if it changed. */
async function setBlocked(db, uid, target, blocked) {
  const ref = db.doc(`userBlocks/${uid}`);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const list = snap.exists && Array.isArray(snap.data().blockedUserIds) ? snap.data().blockedUserIds : [];
    const has = list.includes(target);
    if (has === blocked) return false;
    const next = blocked ? [...list, target] : list.filter((id) => id !== target);
    tx.set(ref, { userId: uid, blockedUserIds: next, updatedAt: new Date() }, { merge: true });
    return true;
  });
}

/**
 * Everything a block ends between `a` (the blocker) and `b`: the
 * friendship both ways, friend requests either way (any status), show tags
 * either way, and `b` on `a`'s upcoming shows. Each step is independent,
 * so a failure in one doesn't keep the others. Returns how many of each.
 */
async function clearBetween(db, a, b) {
  const pairs = (collection, from, to) => [
    db.collection(collection).where(from, '==', a).where(to, '==', b),
    db.collection(collection).where(from, '==', b).where(to, '==', a),
  ];
  const removeAll = async (queries) => {
    let n = 0;
    for (const q of queries) {
      try {
        const snap = await q.get();
        if (!snap.docs.length) continue;
        const batch = db.batch();
        snap.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
        n += snap.docs.length;
      } catch (e) {
        console.warn('[friends] block: could not clear', e.message);
      }
    }
    return n;
  };
  const refA = db.doc(`users/${a}/friends/${b}`);
  const refB = db.doc(`users/${b}/friends/${a}`);
  const [hadA, hadB] = await Promise.all([refA.get(), refB.get()]);
  const batch = db.batch();
  batch.delete(refA);
  batch.delete(refB);
  await batch.commit();
  let upcomingShows = 0;
  try {
    const snap = await db.collection(`users/${a}/upcomingShows`).where('taggedFriendUids', 'array-contains', b).get();
    for (const d of snap.docs) {
      const tagged = Array.isArray(d.data().taggedFriendUids) ? d.data().taggedFriendUids : [];
      await d.ref.update({ taggedFriendUids: tagged.filter((id) => id !== b) });
      upcomingShows += 1;
    }
  } catch (e) {
    console.warn('[friends] block: could not update upcoming shows', e.message);
  }
  return {
    friendship: hadA.exists || hadB.exists,
    friendRequests: await removeAll(pairs('friendRequests', 'from', 'to')),
    showTags: await removeAll(pairs('showTags', 'fromUid', 'toUid')),
    upcomingShows,
  };
}

// ── Friend reads (5.60.11) ────────────────────────────────────────────

/** True when both lists name the other: what let one read the other's shows. */
async function mutualFriends(db, a, b) {
  if (!a || !b || a === b) return false;
  const [ab, ba] = await Promise.all([db.doc(`users/${a}/friends/${b}`).get(), db.doc(`users/${b}/friends/${a}`).get()]);
  return ab.exists && ba.exists && !(await blockedBetween(db, a, b));
}

async function showsOf(db, uid) {
  const snap = await db.collection(`users/${uid}/shows`).get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

// What a friend sees of their friend's show on Shows Together: the event,
// their rating, and the songs with the friend's ratings and comments, as
// before 5.60.11, minus everything else on the document.
function friendShowView(show) {
  return {
    id: show.id,
    artist: show.artist || '',
    venue: show.venue || '',
    city: show.city || '',
    date: show.date || '',
    setlistfmId: show.setlistfmId || null,
    rating: show.rating == null ? null : show.rating,
    setlist: (Array.isArray(show.setlist) ? show.setlist : []).map((song) => ({
      id: song && song.id, name: (song && song.name) || '', set: (song && song.set) || '',
      ...(song && song.rating != null ? { rating: song.rating } : {}),
      ...(song && song.comment ? { comment: song.comment } : {}),
    })),
  };
}

/** Your shows that the friend was also at, each with the friend's show. */
function matchShows(mine, theirs) {
  const byKey = new Map(theirs.map((s) => [showMatchKey(s), s]));
  return mine.filter((s) => byKey.has(showMatchKey(s))).map((s) => ({ ...s, friendShow: friendShowView(byKey.get(showMatchKey(s))) }));
}


/** Records who invited a brand new account, never overwriting one. */
async function recordInviter(db, auth, uid, inviterUid) {
  let created = 0;
  try {
    const u = await auth.getUser(uid);
    created = Date.parse((u && u.metadata && u.metadata.creationTime) || '') || 0;
  } catch { /* unknown age: treat as not new */ }
  if (!created || Date.now() - created > NEW_ACCOUNT_MS) return false;
  const ref = db.doc(`userProfiles/${uid}`);
  const snap = await ref.get();
  if (snap.exists && snap.data().invitedByUid) return false;
  const inviter = await getProfile(db, inviterUid);
  await ref.set({
    invitedByUid: inviterUid,
    invitedByName: profileName(inviter, ''),
    inviteAcceptedAt: new Date(),
  }, { merge: true });
  return true;
}

/** A pending request from `from` to `to`, unless one exists either way. */
async function requestFriendship(db, from, to) {
  const col = db.collection('friendRequests');
  const [mine, theirs] = await Promise.all([
    col.where('from', '==', from).where('to', '==', to).where('status', '==', 'pending').limit(1).get(),
    col.where('from', '==', to).where('to', '==', from).where('status', '==', 'pending').limit(1).get(),
  ]);
  if (!mine.empty || !theirs.empty) return false;
  const [fromProfile, toProfile] = await Promise.all([getProfile(db, from), getProfile(db, to)]);
  await col.doc().set({
    from, to,
    fromName: profileName(fromProfile, 'Anonymous'),
    toName: profileName(toProfile, ''),
    status: 'pending',
    createdAt: new Date(),
  });
  return true;
}

/** A document id from the body, or a 400. */
function docId(value, what) {
  const id = typeof value === 'string' ? value : '';
  if (!id || id.includes('/') || id.length > 128) refuse(400, `${what} is required`);
  return id;
}

/** The other person in a request: an account (not a guest), never the caller. */
async function requestTarget(auth, uid, body) {
  const to = String(body.toUid || '');
  if (!to || to.includes('/') || to.length > 128) refuse(400, 'Who should the request go to?');
  if (to === uid) refuse(400, 'You can’t send a friend request to yourself.');
  const user = await auth.getUser(to).catch(() => null);
  if (!user || isAnonymousAuthUser(user)) refuse(404, 'No account found.');
  return to;
}

/** The caller's own invite, or a refusal. */
async function ownInvite(db, uid, inviteId) {
  const ref = db.collection('invites').doc(docId(inviteId, 'inviteId'));
  const snap = await ref.get();
  if (!snap.exists) refuse(404, 'Invite not found');
  if (snap.data().inviterUid !== uid) refuse(403, 'Not your invite');
  return { ref, invite: snap.data() };
}

/**
 * Emails an invite the caller owns, as send-email would. Resolves
 * 'sent' | 'already sent' | 'recipient opted out', or throws a Refusal
 * for a limit (429) or a failed send (502/503).
 */
async function emailInvite(db, auth, caller, inviteId) {
  const now = Date.now();
  const decision = await authorizeEmail({ db, auth, now }, caller, { type: 'invite', inviteId });
  if (!decision.ok) refuse(decision.status === 400 ? 400 : 403, 'This invite can’t be emailed.');
  const outcome = await deliverAuthorized({ db, now }, caller, decision);
  if (outcome.sent) return 'sent';
  if (outcome.skipped) return outcome.skipped;
  refuse(outcome.error, outcome.message);
}

const ACTIONS = {
  // Accept a pending friend request sent to the caller.
  async accept({ db, auth, uid, body }) {
    const id = body.requestId;
    if (typeof id !== 'string' || !id || id.includes('/')) refuse(400, 'requestId is required');
    const ref = db.collection('friendRequests').doc(id);
    const snap = await ref.get();
    if (!snap.exists) refuse(404, 'Request not found');
    const req = snap.data();
    if (req.to !== uid) refuse(403, 'Not your request');
    if (req.status !== 'pending') refuse(409, 'Request is no longer pending');
    if (!req.from || req.from === uid) refuse(400, 'Invalid request');
    if (await blockedBetween(db, uid, req.from)) refuse(403, 'Request is no longer available');
    await makeFriends(db, auth, uid, req.from);
    await ref.update({ status: 'accepted', acceptedAt: new Date() });
    return { friendUid: req.from };
  },

  // Email invites to the caller's own address: befriend the newest
  // inviter, mark the invite accepted and record the inviter on the
  // profile. The client then sends { type: 'friend_joined' } to
  // send-email, which finds the inviter from that invitedByUid.
  async claimInvites({ db, auth, uid, email }) {
    if (!email) return { claimed: false };
    const snap = await db.collection('invites')
      .where('inviteeEmail', '==', email).where('status', '==', 'pending').get();
    const millis = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : (t instanceof Date ? t.getTime() : 0));
    const docs = snap.docs
      .filter((d) => d.data().inviterUid && d.data().inviterUid !== uid)
      .sort((a, b) => millis(b.data().createdAt) - millis(a.data().createdAt));
    if (docs.length === 0) return { claimed: false };
    const invite = docs[0];
    const inviterUid = invite.data().inviterUid;
    if (await blockedBetween(db, uid, inviterUid)) return { claimed: false };
    const isNew = await makeFriends(db, auth, uid, inviterUid);
    await invite.ref.update({ status: 'accepted', acceptedAt: new Date(), acceptedByUid: uid });
    // Matches the old client behaviour: the invite names the inviter on
    // the profile whatever the account's age, but never overwrites one.
    const profileRef = db.doc(`userProfiles/${uid}`);
    const own = await profileRef.get();
    if (!own.exists || !own.data().invitedByUid) {
      await profileRef.set({
        invitedByUid: inviterUid,
        invitedByName: profileName(await getProfile(db, inviterUid), ''),
        inviteAcceptedAt: new Date(),
      }, { merge: true });
    }
    return { claimed: true, newFriend: isNew, inviterUid, inviterName: profileName(await getProfile(db, inviterUid), 'your friend') };
  },

  // Someone signed up (or in) from a referral link.
  async referral({ db, auth, uid, body }) {
    const ref = readReferral(body.ref);
    if (!ref || ref.uid === uid) return { result: 'ignored' };
    const referrer = await auth.getUser(ref.uid).catch(() => null);
    if (!referrer) return { result: 'ignored' };
    if (await blockedBetween(db, uid, ref.uid)) return { result: 'ignored' };
    if (!ref.signed) {
      const already = (await db.doc(`users/${uid}/friends/${ref.uid}`).get()).exists;
      if (already) return { result: 'already-friends' };
      const sent = await requestFriendship(db, uid, ref.uid);
      return { result: sent ? 'requested' : 'already-requested', friendUid: ref.uid };
    }
    const isNew = await makeFriends(db, auth, uid, ref.uid);
    if (isNew) await recordInviter(db, auth, uid, ref.uid);
    return { result: isNew ? 'friends' : 'already-friends', friendUid: ref.uid };
  },

  async referralLink({ uid }) {
    return { url: `${APP_URL}?ref=${encodeURIComponent(signReferral(uid))}` };
  },

  // The account behind an address, for "add friend by email".
  async lookupByEmail({ db, auth, uid, body }) {
    const email = normalizeEmail(body.email);
    if (!isValidEmail(email)) refuse(400, 'Enter a valid email address');
    if (!(await takeDailyQuota(db, `friend_lookup_${uid}`, LOOKUPS_PER_DAY, { uid })).allowed) {
      refuse(429, 'Too many lookups today. Please try again tomorrow.');
    }
    let found = null;
    try {
      found = await auth.getUserByEmail(email);
    } catch { /* no account */ }
    if (!found || !found.uid) return { found: false };
    if (found.uid === uid) return { found: false, self: true };
    if (await blockedBetween(db, uid, found.uid)) return { found: false };
    return { found: true, uid: found.uid, displayName: profileName(await getProfile(db, found.uid), '') };
  },
  // Ends a friendship: both lists, in one batch. Removing yourself from
  // someone's list needs no justification.
  async remove({ db, uid, body }) {
    const friendUid = String(body.friendUid || '');
    if (!friendUid || friendUid === uid || friendUid.includes('/')) refuse(400, 'Who should be removed?');
    const batch = db.batch();
    batch.delete(db.doc(`users/${uid}/friends/${friendUid}`));
    batch.delete(db.doc(`users/${friendUid}/friends/${uid}`));
    await batch.commit();
    return { removed: true };
  },

  async block({ db, uid, body }) {
    const target = blockTarget(uid, body);
    await setBlocked(db, uid, target, true);
    // Always cleared, even on a repeat block: a request sent since the first
    // block, or an older build's half-finished block, is ended too.
    const removed = await clearBetween(db, uid, target);
    let notified = false;
    try {
      notified = (await recordBlockNotice(db, { blockerUid: uid, blockedUserId: target })).notified;
    } catch (e) {
      console.error('[friends] block notice failed (the block stands):', e.message);
    }
    return { blocked: true, removed, notified };
  },

  async unblock({ db, uid, body }) {
    const target = blockTarget(uid, body);
    await setBlocked(db, uid, target, false);
    return { blocked: false };
  },

  // ── Requests and invites (5.60.28) ──────────────────────────────

  // A friend request from the caller. `result`: 'requested',
  // 'already-requested', 'already-friends', or 'friends' when the other
  // person had already asked (their request is accepted instead).
  async request({ db, auth, uid, body }) {
    const to = await requestTarget(auth, uid, body);
    if (!(await takeDailyQuota(db, `friend_request_${uid}`, REQUESTS_PER_DAY, { uid })).allowed) {
      refuse(429, 'Too many friend requests today. Please try again tomorrow.');
    }
    // Across a block: the same answer as a sent request, and nothing written.
    if (await blockedBetween(db, uid, to)) return { result: 'requested' };
    const [mineEdge, theirEdge] = await Promise.all([
      db.doc(`users/${uid}/friends/${to}`).get(),
      db.doc(`users/${to}/friends/${uid}`).get(),
    ]);
    if (mineEdge.exists && theirEdge.exists) return { result: 'already-friends', friendUid: to };
    const theirs = await db.collection('friendRequests')
      .where('from', '==', to).where('to', '==', uid).where('status', '==', 'pending').limit(1).get();
    if (!theirs.empty) {
      await makeFriends(db, auth, uid, to);
      await theirs.docs[0].ref.update({ status: 'accepted', acceptedAt: new Date() });
      return { result: 'friends', friendUid: to };
    }
    const sent = await requestFriendship(db, uid, to);
    return { result: sent ? 'requested' : 'already-requested', friendUid: to };
  },

  // The recipient says no. The sender isn't told; the request stays, declined.
  async decline({ db, uid, body }) {
    const ref = db.collection('friendRequests').doc(docId(body.requestId, 'requestId'));
    const snap = await ref.get();
    if (!snap.exists) refuse(404, 'Request not found');
    const req = snap.data();
    if (req.to !== uid) refuse(403, 'Not your request');
    if (req.status !== 'pending') refuse(409, 'Request is no longer pending');
    await ref.update({ status: 'declined', declinedAt: new Date() });
    return { declined: true };
  },

  // The sender takes a request back.
  async cancel({ db, uid, body }) {
    const ref = db.collection('friendRequests').doc(docId(body.requestId, 'requestId'));
    const snap = await ref.get();
    if (!snap.exists) return { cancelled: true }; // already gone
    if (snap.data().from !== uid) refuse(403, 'Not your request');
    await ref.delete();
    return { cancelled: true };
  },

  // An email invite to join. One pending invite per address per inviter.
  // `emailed`: 'sent', 'already sent' (that address had one from you in
  // the last day) or 'recipient opted out'.
  async invite({ db, auth, uid, email, caller, body }) {
    const to = normalizeEmail(body.email);
    if (!isValidEmail(to)) refuse(400, 'Enter a valid email address');
    if (email && to === email) refuse(400, 'You can’t invite yourself.');
    const existing = await db.collection('invites')
      .where('inviterUid', '==', uid).where('inviteeEmail', '==', to).where('status', '==', 'pending').limit(1).get();
    if (!existing.empty) {
      refuse(409, 'You already have a pending invite for this email. You can resend it from the Invites tab.');
    }
    const ref = db.collection('invites').doc();
    await ref.set({
      inviterUid: uid,
      inviterName: profileName(await getProfile(db, uid), 'A friend'),
      inviteeEmail: to,
      status: 'pending',
      createdAt: new Date(),
    });
    let emailed;
    try {
      emailed = await emailInvite(db, auth, caller, ref.id);
    } catch (e) {
      // Over a limit: no invite either, so trying again tomorrow is clean.
      if (e instanceof Refusal && e.status === 429) await ref.delete().catch(() => {});
      throw e;
    }
    if (emailed === 'sent') await ref.update({ lastSentAt: new Date() });
    return { inviteId: ref.id, emailed };
  },

  // The invite email again. `resent` false with a `reason` when it can't go.
  async resendInvite({ db, auth, uid, caller, body }) {
    const { ref, invite } = await ownInvite(db, uid, body.inviteId);
    if (invite.status !== 'pending') refuse(409, 'This invite has already been accepted.');
    const emailed = await emailInvite(db, auth, caller, ref.id);
    if (emailed !== 'sent') return { resent: false, reason: emailed };
    await ref.update({ lastSentAt: new Date() });
    return { resent: true };
  },

  async cancelInvite({ db, uid, body }) {
    const ref = db.collection('invites').doc(docId(body.inviteId, 'inviteId'));
    const snap = await ref.get();
    if (!snap.exists) return { cancelled: true }; // already gone
    if (snap.data().inviterUid !== uid) refuse(403, 'Not your invite');
    await ref.delete();
    return { cancelled: true };
  },

  // The account with exactly this claimed handle ("@" optional, any case).
  async lookupByHandle({ db, auth, uid, body }) {
    const handle = String(body.handle || '').trim().replace(/^@/, '').toLowerCase();
    if (!HANDLE_RE.test(handle)) refuse(400, 'Enter a handle: 3–20 letters, numbers or underscores.');
    if (!(await takeDailyQuota(db, `friend_lookup_${uid}`, LOOKUPS_PER_DAY, { uid })).allowed) {
      refuse(429, 'Too many lookups today. Please try again tomorrow.');
    }
    const claim = await db.doc(`handles/${handle}`).get();
    const owner = claim.exists ? String(claim.data().uid || '') : '';
    if (!owner) return { found: false };
    if (owner === uid) return { found: false, self: true };
    const profile = await getProfile(db, owner);
    // Claimed means the profile carries it too (moderate-content writes both).
    if (String(profile.handleLower || '').toLowerCase() !== handle) return { found: false };
    const user = await auth.getUser(owner).catch(() => null);
    if (!user || isAnonymousAuthUser(user)) return { found: false };
    if (await blockedBetween(db, uid, owner)) return { found: false };
    return { found: true, uid: owner, displayName: profileName(profile, ''), handle: String(profile.handle || handle) };
  },

  async showsTogether({ db, uid, body }) {
    const friendUid = String(body.friendUid || '');
    if (!(await takeDailyQuota(db, `together_${uid}`, TOGETHER_PER_DAY, { uid })).allowed) refuse(429, 'Too many requests today. Please try again tomorrow.');
    if (!(await mutualFriends(db, uid, friendUid))) refuse(403, 'You can only compare shows with a friend.');
    const [mine, theirs] = await Promise.all([showsOf(db, uid), showsOf(db, friendUid)]);
    return { shows: matchShows(mine, theirs) };
  },

  async showsTogetherCounts({ db, uid, body }) {
    const friendUids = Array.isArray(body.friendUids) ? [...new Set(body.friendUids.map(String))].slice(0, 200) : [];
    if (!(await takeDailyQuota(db, `together_${uid}`, TOGETHER_PER_DAY, { uid })).allowed) refuse(429, 'Too many requests today. Please try again tomorrow.');
    const mine = await showsOf(db, uid);
    const counts = {};
    for (const friendUid of friendUids) {
      if (!(await mutualFriends(db, uid, friendUid))) continue;
      const theirKeys = new Set((await showsOf(db, friendUid)).map(showMatchKey));
      // Your shows the friend was at: the length of showsTogether's list
      // (two of your shows on one night count twice there, so here too).
      counts[friendUid] = mine.filter((s) => theirKeys.has(showMatchKey(s))).length;
    }
    return { counts };
  },

  // "Were you there together?" For one of the caller's shows (showId), or
  // all of them: every mutual friend who has the same night gets a
  // showSuggestions document with both of you, unless one already exists.
  async suggestionScan({ db, uid, body }) {
    if (!(await takeDailyQuota(db, `suggestscan_${uid}`, SUGGESTION_SCANS_PER_DAY, { uid })).allowed) refuse(429, 'Too many requests today. Please try again tomorrow.');
    const mine = body.showId
      ? (await showsOf(db, uid)).filter((s) => s.id === String(body.showId))
      : await showsOf(db, uid);
    if (!mine.length) return { created: 0 };
    const friendsSnap = await db.collection(`users/${uid}/friends`).get();
    const myName = profileName(await getProfile(db, uid), 'Someone');
    let created = 0;
    for (const f of friendsSnap.docs) {
      const friendUid = f.id;
      if (!(await mutualFriends(db, uid, friendUid))) continue;
      const friendShows = await showsOf(db, friendUid);
      const friendName = f.data().friendName || profileName(await getProfile(db, friendUid), 'Friend');
      // A night the two are already tagged together on needs no question
      // (lib/showSuggestions.js).
      for (const p of planSuggestions({ myUid: uid, myShows: mine, friendUid, friendShows })) {
        if (p.skipped) continue;
        const ref = db.collection('showSuggestions').doc(p.docId);
        if ((await ref.get()).exists) continue;
        await ref.set(suggestionDoc({ a: uid, b: friendUid, names: { [uid]: myName, [friendUid]: friendName }, show: p.show, key: p.key }));
        created++;
      }
    }
    return { created };
  },

  // ── The activity feed (5.60.38, Stage 6 call B) ─────────────────────
  // The newest entries of the caller's mutual friends (lib/activityLog.js):
  // blocks either way and friends who turned "Show my activity" off left
  // out. `before` (ms) pages back. Replaces the browser reading
  // userActivity itself, which the rule let any account do for anyone.
  async activity({ db, uid, body }) {
    if (!(await takeDailyQuota(db, `activity_read_${uid}`, ACTIVITY_READS_PER_DAY, { uid })).allowed) refuse(429, 'Too many requests today. Please try again tomorrow.');
    const { items, next } = await readFriendActivity(db, uid, { before: body.before });
    return { items, next };
  },

  // "Show my activity to friends" (TestFlight 2026-11-30): saves the
  // setting and moves the caller's past entries out of userActivity (off)
  // or back (on), so builds that read userActivity directly stop seeing
  // them too (lib/activityLog.js). The apps also write the field
  // themselves first; this makes it take effect everywhere.
  async shareActivity({ db, uid, body }) {
    if (typeof body.on !== 'boolean') refuse(400, 'On or off?');
    if (!(await takeDailyQuota(db, `activity_share_${uid}`, SHARE_TOGGLES_PER_DAY, { uid })).allowed) refuse(429, 'Too many changes today. Please try again tomorrow.');
    await db.doc(`userProfiles/${uid}`).set({ shareActivity: body.on }, { merge: true });
    const moved = await setActivityVisibility(db, uid, body.on);
    return { shareActivity: body.on, moved };
  },

  // "X rated Phish 9/10": the entry for a rating the caller just saved,
  // from their stored show, never the request. Nothing for a show without
  // a rating; the entry is rewritten when the rating changes.
  async rated({ db, uid, body }) {
    const showId = typeof body.showId === 'string' ? body.showId : '';
    if (!showId || showId.includes('/') || showId.length > 128) refuse(400, 'Which show?');
    if (!(await takeDailyQuota(db, `activity_rated_${uid}`, RATED_PER_DAY, { uid })).allowed) return { written: false, reason: 'limit' };
    const snap = await db.doc(`users/${uid}/shows/${showId}`).get();
    if (!snap.exists) refuse(404, 'Show not found');
    const show = snap.data();
    if (typeof show.rating !== 'number') return { written: false, reason: 'no-rating' };
    const result = await recordActivity(db, uid, 'rated_show', {
      id: `rated_show_${uid}_${showId}`, showId, artist: show.artist, venue: show.venue, rating: show.rating,
    });
    return { written: result.written };
  },
};

// Tags and suggestion answers (5.60.29): lib/showSocialActions.js, with
// this file's checks.
Object.assign(ACTIONS, showSocialActions({ refuse, docId, blockedBetween, mutualFriends, getProfile, profileName }));

exports.handler = async function (event) {
  const headers = corsHeaders(event);
  const reply = (statusCode, body) => ({ statusCode, headers, body: JSON.stringify(body) });

  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers, body: '' };
  if (event.httpMethod !== 'POST') return reply(405, { error: 'Method not allowed' });

  const decoded = await verifyUser(event);
  if (!decoded) return reply(401, { error: 'Sign in required' });
  let body;
  try { body = JSON.parse(event.body || '{}'); } catch { return reply(400, { error: 'Invalid JSON body' }); }
  // Guests have no friends features (5.60.13, docs/ios-native/DECISIONS.md),
  // and see nobody they'd need to block (D-1).
  if (isAnonymous(decoded)) {
    const blocking = body && (body.action === 'block' || body.action === 'unblock');
    return reply(403, { error: blocking ? 'Create an account to block someone.' : 'Create an account to add friends.', code: 'account_required' });
  }
  if (!body || typeof body !== 'object' || !Object.prototype.hasOwnProperty.call(ACTIONS, body.action)) {
    return reply(400, { error: 'Unknown action' });
  }

  try {
    const result = await ACTIONS[body.action]({
      db: getDb(),
      auth: getAdminAuth(),
      uid: decoded.uid,
      email: normalizeEmail(decoded.email || ''),
      // For the invite email (lib/emailAuthorization.js reads uid and name,
      // lib/notificationDelivery.js uid and isAdmin).
      caller: { uid: decoded.uid, email: decoded.email || null, name: decoded.name || null, isAdmin: isAdmin(decoded) },
      body,
    });
    return reply(200, { success: true, ...result });
  } catch (e) {
    if (e instanceof Refusal) return reply(e.status, e.code ? { error: e.message, code: e.code } : { error: e.message });
    console.error(`[friends] ${body.action} failed:`, e.message);
    return reply(500, { error: 'Something went wrong. Please try again.' });
  }
};

exports.ACTIONS = ACTIONS;
exports.LOOKUPS_PER_DAY = LOOKUPS_PER_DAY;
exports.REQUESTS_PER_DAY = REQUESTS_PER_DAY;
exports.suggestionDocId = suggestionDocId;

// App Check, log-only until APP_CHECK_ENFORCE_FUNCTIONS (lib/appCheck.js, 5.60.65).
exports.handler = withAppCheck('friends', exports.handler);
