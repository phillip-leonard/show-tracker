'use strict';

/**
 * guestPurge — deletes guest accounts nobody came back to (5.60.66).
 *
 * A guest is a Firebase anonymous account with nothing linked (the native
 * app's "Continue as guest", docs/ios-native/DECISIONS.md). Guests who never
 * sign up used to stay forever, with their shows, follows and push tokens.
 *
 * WHO IS DUE (decided 2026-12-12, flat 30 days):
 *   - only the anonymous provider: providerData is empty (isAnonymousAuthUser).
 *     A guest who signs up keeps the same uid and gains a provider, so a
 *     converted account can never match; one adopted into an existing
 *     account was already deleted by adopt-guest-shows.
 *   - inactive for WINDOW_DAYS: the latest of lastRefreshTime, lastSignInTime
 *     and creationTime. A guest signs in once, when the account is made, so
 *     lastSignInTime alone would make every guest look inactive;
 *     lastRefreshTime moves every hour the app is open.
 *   - not marked convertedFromGuest on the profile (belt and braces).
 *
 * WHAT GOES: everything purgeUserData removes for a full account
 * (lib/userDataPurge.js: shows, upcoming shows, the profile and its follows,
 * push tokens, alert settings, wishlists, bucket lists, notifications, …),
 * then the Auth user. Feedback a guest sent is kept with the link removed
 * (the `feedback` tombstone in the same map).
 *
 * SAFETY:
 *   - dry run unless `apply` (GUEST_PURGE_APPLY=true for the daily job,
 *     --apply for scripts/purge-guests.js): logs what it would delete
 *   - at most `cap` accounts a run (200), the longest inactive first
 *   - each account is read again just before it goes, then disabled (a
 *     disabled account can't link a credential), then read a third time; a
 *     provider appearing at either point skips it (and re-enables it)
 *   - counts per run: found, selected, deleted, skipped (by reason), failed
 */

const { purgeUserData } = require('./userDataPurge');
const { isAnonymousAuthUser } = require('./firebaseAdmin');

const WINDOW_DAYS = 30;
const DEFAULT_CAP = 200;
const DAY_MS = 24 * 60 * 60 * 1000;

const ms = (s) => {
  const t = s ? new Date(s).getTime() : 0;
  return Number.isFinite(t) ? t : 0;
};

/** When this account was last seen, in ms (0 if Auth has no dates at all). */
function lastActiveMs(user) {
  const m = (user && user.metadata) || {};
  return Math.max(ms(m.lastRefreshTime), ms(m.lastSignInTime), ms(m.creationTime));
}

function isGuest(user) {
  return isAnonymousAuthUser(user);
}

/** A guest inactive for at least `windowDays`. */
function isDue(user, { now = Date.now(), windowDays = WINDOW_DAYS } = {}) {
  if (!isGuest(user)) return false;
  const last = lastActiveMs(user);
  return last > 0 && now - last >= windowDays * DAY_MS;
}

/** Every due guest, longest inactive first, from Firebase Auth (1,000 a page). */
async function findDueGuests(auth, { now = Date.now(), windowDays = WINDOW_DAYS } = {}) {
  const due = [];
  let guests = 0;
  let pageToken;
  do {
    const page = await auth.listUsers(1000, pageToken);
    for (const u of page.users || []) {
      if (isGuest(u)) guests++;
      if (isDue(u, { now, windowDays })) due.push(u);
    }
    pageToken = page.pageToken;
  } while (pageToken);
  due.sort((a, b) => lastActiveMs(a) - lastActiveMs(b));
  return { guests, due };
}

async function getUserOrNull(auth, uid) {
  try {
    return await auth.getUser(uid);
  } catch (e) {
    if (e && (e.code === 'auth/user-not-found' || /no user record/i.test(e.message || ''))) return null;
    throw e;
  }
}

/**
 * One run. Returns the counts, and `uids` of the accounts deleted (or, in a
 * dry run, that would be) for the caller's log. A guest has no name or
 * address, so a uid is all there is.
 *
 * @param {object} deps  { db, auth, bucket, purge = purgeUserData, log = console.log }
 * @param {object} opts  { apply = false, cap = 200, windowDays = 30, now, budgetMs }
 */
async function purgeGuests(deps, opts = {}) {
  const { db, auth, bucket = null, purge = purgeUserData, log = console.log } = deps;
  const {
    apply = false, cap = DEFAULT_CAP, windowDays = WINDOW_DAYS, now = Date.now(), budgetMs = Infinity,
  } = opts;
  const started = Date.now();
  const { guests, due } = await findDueGuests(auth, { now, windowDays });
  const selected = due.slice(0, Math.max(0, cap));
  const report = {
    mode: apply ? 'apply' : 'dry-run',
    windowDays,
    cap,
    guests,
    found: due.length,
    selected: selected.length,
    deleted: 0,
    wouldDelete: 0,
    skipped: { linked: 0, active: 0, converted: 0, gone: 0 },
    failed: 0,
    stoppedForTime: false,
    uids: [],
  };

  for (const candidate of selected) {
    if (Date.now() - started > budgetMs) { report.stoppedForTime = true; break; }
    const uid = candidate.uid;
    try {
      // Read again: the list may be minutes old.
      const fresh = await getUserOrNull(auth, uid);
      if (!fresh) { report.skipped.gone++; continue; }
      if (!isGuest(fresh)) { report.skipped.linked++; continue; }
      if (!isDue(fresh, { now: Date.now(), windowDays })) { report.skipped.active++; continue; }
      const profile = await db.doc(`userProfiles/${uid}`).get();
      if (profile.exists && profile.data().convertedFromGuest === true) { report.skipped.converted++; continue; }

      if (!apply) {
        report.wouldDelete++;
        report.uids.push(uid);
        continue;
      }

      // Disable first: a disabled account can't link a credential, so the
      // check below can't be raced.
      await auth.updateUser(uid, { disabled: true });
      const locked = await getUserOrNull(auth, uid);
      if (!locked) { report.skipped.gone++; continue; }
      if (!isGuest(locked)) {
        await auth.updateUser(uid, { disabled: !!fresh.disabled }).catch(() => {});
        report.skipped.linked++;
        continue;
      }

      const result = await purge({ db, auth, bucket }, uid, { guest: true });
      if (result && result.authUserDeleted) {
        report.deleted++;
        report.uids.push(uid);
        if (result.errors && result.errors.length) log(`[guest-purge] ${uid} deleted with leftovers: ${result.errors.join('; ')}`);
      } else {
        report.failed++;
        log(`[guest-purge] ${uid} failed: ${(result && result.errors || []).join('; ') || 'auth user not deleted'}`);
      }
    } catch (e) {
      report.failed++;
      log(`[guest-purge] ${uid} failed: ${e && e.message}`);
    }
  }
  return report;
}

/** The one log line a run ends with: counts, never uids. */
function summaryLine(report) {
  const { uids, ...counts } = report;
  return `[guest-purge] ${JSON.stringify(counts)}`;
}

module.exports = {
  WINDOW_DAYS, DEFAULT_CAP, lastActiveMs, isGuest, isDue, findDueGuests, purgeGuests, summaryLine,
};
