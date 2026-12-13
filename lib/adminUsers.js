/**
 * Admin Users tab (v5.44.0): one row per account, registered or guest, plus
 * the filters, sorts and totals the tab and the Stats tab run over them.
 *
 * Pure functions, no Firestore — AdminView loads the collections once and
 * everything here runs client-side over what it loaded.
 *
 * Where each column comes from:
 *   - Accounts are userProfiles/{uid}, plus guests Auth has that never
 *     wrote a profile.
 *   - Registered or guest (5.60.67): a guest is the native app's anonymous
 *     account, and nothing else decides it: `guest` from
 *     admin-list-auth-users, which is true only when the account has no
 *     provider at all (isAnonymousAuthUser). Until Auth has answered, or if
 *     it fails, every profile counts as registered. Guests carry
 *     `lastActiveAt` and `purgeDue` (lib/guestPurge.js, 30 days inactive).
 *   - The website's guest trials (guestSessions, no account at all) are not
 *     rows here; they have their own tab. A trial that signed up shows up
 *     as `converted` on the account.
 *   - Signup date: Firebase Auth's creationTime when the admin function
 *     returned it (netlify/functions/admin-list-auth-users.js), else the
 *     profile's createdAt, else null ("Unknown"). Not "today": the old
 *     `|| new Date()` fallback put every undated account in every range.
 *   - Last active: the latest of Auth's last refresh, sign-in and creation.
 *   - Invited by: invitedBy* on the profile (both invite paths write it
 *     as of 5.44.0), else an accepted invite addressed to their email.
 *   - Invites sent: invites docs whose inviterUid is this user.
 *   - Test user: userProfiles.isTestUser, admin-set.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

function toDate(value) {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value.toDate === 'function') return value.toDate();
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** 'YYYY-MM-DD' for a Date, on the local calendar. */
export function isoDay(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * The from/to pair for a preset. Ranges are inclusive and end today, so
 * "7 days" is today and the six before it. 'all' clears both ends.
 */
export function presetRange(preset, today = new Date()) {
  const days = { '7d': 7, '30d': 30, '90d': 90 }[preset];
  if (!days) return { from: '', to: '' };
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (days - 1));
  return { from: isoDay(start), to: isoDay(today) };
}

/** Which preset (if any) a from/to pair is, so its button can show as active. */
export function matchPreset(from, to, today = new Date()) {
  if (!from && !to) return 'all';
  for (const p of ['7d', '30d', '90d']) {
    const r = presetRange(p, today);
    if (r.from === from && r.to === to) return p;
  }
  return null;
}

/**
 * authUsers: uid → the admin-list-auth-users entry ({ createdAt, guest,
 * lastActiveAt, purgeDue, … }). authDates (uid → createdAt) is the older
 * shape and still accepted.
 */
export function buildUserRows({ profiles = [], guestSessions = [], invites = [], authUsers = {}, authDates = {} } = {}) {
  const sessionByUser = {};
  for (const s of guestSessions) {
    if (s.converted && s.convertedUserId) sessionByUser[s.convertedUserId] = s;
  }

  const acceptedByEmail = {};
  const sentByUid = {};
  for (const inv of invites) {
    const email = (inv.inviteeEmail || '').toLowerCase();
    if (inv.status === 'accepted' && email) acceptedByEmail[email] = inv;
    if (inv.inviterUid) sentByUid[inv.inviterUid] = (sentByUid[inv.inviterUid] || 0) + 1;
  }

  const profileById = {};
  for (const p of profiles) profileById[p.id] = p;

  const authFields = (uid) => {
    const a = authUsers[uid] || {};
    const guest = a.guest === true;
    return {
      kind: guest ? 'guest' : 'registered',
      lastActive: toDate(a.lastActiveAt),
      purgeDue: guest && a.purgeDue === true,
      authCreatedAt: a.createdAt || authDates[uid] || null,
    };
  };

  const profileRows = profiles.map((p) => {
    const session = sessionByUser[p.id];
    const inv = acceptedByEmail[(p.email || '').toLowerCase()];
    const inviterUid = p.invitedByUid || inv?.inviterUid || null;
    const inviterProfile = inviterUid ? profileById[inviterUid] : null;
    const invitedBy = inviterUid || inv
      ? {
          uid: inviterUid,
          name: p.invitedByName || inv?.inviterName || inviterProfile?.displayName || inviterProfile?.firstName || '',
          email: p.invitedByEmail || inv?.inviterEmail || inviterProfile?.email || '',
        }
      : null;
    const converted = !!(p.convertedFromGuest || session);
    const { authCreatedAt, ...auth } = authFields(p.id);
    return {
      id: p.id,
      ...auth,
      name: p.displayName || p.firstName || '',
      email: p.email || '',
      signupDate: toDate(authCreatedAt) || toDate(p.createdAt),
      showCount: p.showCount || 0,
      invitesSent: sentByUid[p.id] || 0,
      invitedBy,
      converted,
      convertedAt: converted ? (toDate(p.guestConvertedAt) || toDate(session?.convertedAt)) : null,
      isTestUser: p.isTestUser === true,
      profile: p,
    };
  });

  // Guests who never wrote a profile still count, and still get purged.
  const authOnlyGuests = Object.entries(authUsers)
    .filter(([uid, a]) => a && a.guest === true && !profileById[uid])
    .map(([uid]) => {
      const { authCreatedAt, ...auth } = authFields(uid);
      return {
        id: uid,
        ...auth,
        name: '',
        email: '',
        signupDate: toDate(authCreatedAt),
        showCount: 0,
        invitesSent: 0,
        invitedBy: null,
        converted: false,
        convertedAt: null,
        isTestUser: false,
        profile: null,
      };
    });

  return [...profileRows, ...authOnlyGuests];
}

/** The Registered | Guests | All filter's keys (5.60.67). */
export const ACCOUNT_TYPES = ['registered', 'guest', 'all'];

/**
 * from/to are 'YYYY-MM-DD' (either may be ''), inclusive, local time. A
 * row with no known signup date is left out whenever either end is set —
 * it cannot be shown to fall inside the range — and kept for all time.
 */
export function filterRows(rows, { from = '', to = '', accountType = 'all', testFilter = 'real', search = '' } = {}) {
  const fromMs = from ? new Date(`${from}T00:00:00`).getTime() : null;
  const toMs = to ? new Date(`${to}T00:00:00`).getTime() + DAY_MS : null;
  const q = search.trim().toLowerCase();

  return rows.filter((r) => {
    if (accountType !== 'all' && r.kind !== accountType) return false;
    if (testFilter === 'real' && r.isTestUser) return false;
    if (testFilter === 'test' && !r.isTestUser) return false;
    if (fromMs != null || toMs != null) {
      if (!r.signupDate) return false;
      const t = r.signupDate.getTime();
      if (fromMs != null && t < fromMs) return false;
      if (toMs != null && t >= toMs) return false;
    }
    if (q && !(r.name.toLowerCase().includes(q) || r.email.toLowerCase().includes(q) || (r.kind === 'guest' && r.id.toLowerCase().includes(q)))) return false;
    return true;
  });
}

/**
 * The tab's "Registered: N · Guests: N": every other filter applied, the
 * account type ignored, so both numbers always show.
 */
export function countByType(rows, filters = {}) {
  const matching = filterRows(rows, { ...filters, accountType: 'all' });
  let registered = 0;
  let guests = 0;
  for (const r of matching) {
    if (r.kind === 'guest') guests++;
    else registered++;
  }
  return { registered, guests };
}

export const SORT_KEYS = ['signupDate', 'lastActive', 'showCount', 'invitesSent', 'invitedBy', 'converted'];

/**
 * dir 'desc' is newest / most / yes first; 'asc' the reverse. Rows with
 * no signup date sort last either way, and ties fall back to newest
 * signup first so the order is stable across clicks.
 */
export function sortRows(rows, { key = 'signupDate', dir = 'desc' } = {}) {
  const sign = dir === 'asc' ? 1 : -1;
  const time = (r) => r.signupDate?.getTime() ?? null;
  const byNewest = (a, b) => {
    const ta = time(a);
    const tb = time(b);
    if (ta == null && tb == null) return 0;
    if (ta == null) return 1;
    if (tb == null) return -1;
    return tb - ta;
  };
  const value = {
    lastActive: (r) => r.lastActive?.getTime() ?? 0,
    showCount: (r) => r.showCount,
    invitesSent: (r) => r.invitesSent,
    invitedBy: (r) => (r.invitedBy ? 1 : 0),
    converted: (r) => (r.converted ? 1 : 0),
  }[key];

  return [...rows].sort((a, b) => {
    if (key === 'signupDate') {
      const ta = time(a);
      const tb = time(b);
      if (ta == null || tb == null) return byNewest(a, b);
      return sign * (ta - tb) || 0;
    }
    if (!value) return byNewest(a, b);
    const diff = sign * (value(a) - value(b));
    if (diff) return diff;
    if (key === 'converted' && a.converted && b.converted) {
      return sign * ((a.convertedAt?.getTime() || 0) - (b.convertedAt?.getTime() || 0)) || byNewest(a, b);
    }
    return byNewest(a, b);
  });
}

/**
 * The Stats tab's totals, summed from each profile's stored counters.
 * Registered accounts only (5.60.67): `guestIds` is the set of guest uids
 * from Auth, left out of every figure; `guests` is how many there are,
 * profile or not.
 */
export function computeTotals(profiles = [], { includeTestUsers = false, guestIds = new Set() } = {}) {
  const registered = profiles.filter((p) => !guestIds.has(p.id));
  const counted = includeTestUsers ? registered : registered.filter((p) => p.isTestUser !== true);
  return {
    totalUsers: counted.length,
    totalShows: counted.reduce((acc, p) => acc + (p.showCount || 0), 0),
    totalSongs: counted.reduce((acc, p) => acc + (p.songCount || 0), 0),
    totalRated: counted.reduce((acc, p) => acc + (p.ratedSongCount || 0), 0),
    testUsers: registered.length - registered.filter((p) => p.isTestUser !== true).length,
    guests: guestIds.size,
  };
}
