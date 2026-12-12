/**
 * lib/adminFriendships.js — Admin → Friendships (5.60.61): every friend
 * connection as one row per pair, the summary tiles, and the tab's search,
 * filter, sort and CSV. CommonJS and dependency-free: built on the server by
 * netlify/functions/admin-friendships.js, filtered and sorted in the browser.
 *
 * Where friendships live (netlify/functions/friends.js):
 *   users/{uid}/friends/{friendUid}  one document per direction. A friendship
 *                                    is both; makeFriends writes them in one
 *                                    batch. Owners may still create their own
 *                                    edge (firestore.rules), so one side alone
 *                                    can exist: shown as 'one-sided'.
 *   friendRequests/{id}              { from, to, status, createdAt, acceptedAt? }
 *   userBlocks/{uid}                 { blockedUserIds }. A block deletes the
 *                                    friendship and the requests, so blocked
 *                                    pairs are not rows; a pair that is blocked
 *                                    and still connected is flagged.
 *
 * Nothing records how a friendship started, so there is no column for it.
 * Read-only: nothing here writes, and nothing fixes an odd record.
 */

const STATUS_LABELS = { friends: 'Friends', pending: 'Pending', 'one-sided': 'One-sided' };

// Records that shouldn't exist, shown on the row so the admin can see them.
const ISSUE_LABELS = {
  'one-sided': 'Only one side lists the other',
  duplicate: 'Duplicate friend documents',
  'id-mismatch': 'Document id is not the friend’s uid',
  self: 'Lists themselves',
  blocked: 'Blocked, but still connected',
  'missing-account': 'An account no longer exists',
  'duplicate-pending': 'More than one pending request',
  'stale-pending': 'Pending request between friends',
};

const pairKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const minTime = (...ts) => {
  const ok = ts.filter((t) => typeof t === 'number' && Number.isFinite(t));
  return ok.length ? Math.min(...ok) : null;
};

/**
 * edges:    [{ owner, friendUid, docId, addedAt }]   addedAt in ms or null
 * requests: [{ from, to, status, createdAt, acceptedAt }]
 * blocks:   [{ uid, blockedUserIds }]
 * people:   { [uid]: { name, email, photoURL } }      accounts (not guests)
 * totalAccounts: accounts, for the with/without-friends percentages
 *
 * → { rows, summary }. A row: { id, a, b, status, sentBy, since, issues }
 * with a and b uids. For a pending request a is the sender; for a one-sided
 * edge a is the one whose list names b.
 */
function buildFriendships({ edges = [], requests = [], blocks = [], people = {}, totalAccounts = 0 } = {}) {
  const pairs = new Map();
  const pairOf = (x, y) => {
    const k = pairKey(x, y);
    if (!pairs.has(k)) pairs.set(k, { x: x < y ? x : y, y: x < y ? y : x, sides: new Map(), pending: [], acceptedAt: null, issues: new Set() });
    return pairs.get(k);
  };

  for (const e of edges) {
    if (!e || !e.owner) continue;
    const friend = String(e.friendUid || e.docId || '');
    if (!friend) continue;
    const p = pairOf(e.owner, friend);
    const side = p.sides.get(e.owner) || { docs: 0, addedAt: null };
    side.docs += 1;
    side.addedAt = minTime(side.addedAt, e.addedAt);
    p.sides.set(e.owner, side);
    if (e.docId && e.friendUid && e.docId !== e.friendUid) p.issues.add('id-mismatch');
    if (e.owner === friend) p.issues.add('self');
  }

  // Requests only add rows while pending; an accepted one dates a friendship
  // whose edges carry no addedAt.
  for (const r of requests) {
    if (!r || !r.from || !r.to) continue;
    const k = pairKey(r.from, r.to);
    if (r.status === 'pending') pairOf(r.from, r.to).pending.push(r);
    else if (r.status === 'accepted' && pairs.has(k)) {
      const p = pairs.get(k);
      p.acceptedAt = minTime(p.acceptedAt, r.acceptedAt);
    }
  }

  const blocked = new Set();
  for (const b of blocks) {
    for (const t of (b && Array.isArray(b.blockedUserIds) ? b.blockedUserIds : [])) blocked.add(pairKey(b.uid, String(t)));
  }

  const rows = [];
  for (const [k, p] of pairs) {
    const issues = p.issues;
    const self = p.x === p.y;
    const mutual = !self && p.sides.size === 2;
    if ([...p.sides.values()].some((s) => s.docs > 1)) issues.add('duplicate');
    if (blocked.has(k)) issues.add('blocked');
    if (!people[p.x] || !people[p.y]) issues.add('missing-account');
    if (p.pending.length > 1) issues.add('duplicate-pending');

    const firstPending = [...p.pending].sort((m, n) => (m.createdAt || 0) - (n.createdAt || 0))[0] || null;
    let row;
    if (mutual) {
      if (p.pending.length) issues.add('stale-pending');
      const added = [...p.sides.values()].map((s) => s.addedAt);
      row = { a: p.x, b: p.y, status: 'friends', sentBy: null, since: minTime(...added) ?? p.acceptedAt };
    } else if (firstPending) {
      if (p.sides.size) issues.add('one-sided');
      row = { a: firstPending.from, b: firstPending.to, status: 'pending', sentBy: firstPending.from, since: firstPending.createdAt || null };
    } else {
      const [owner, side] = [...p.sides.entries()][0];
      if (!self) issues.add('one-sided');
      row = { a: owner, b: owner === p.x ? p.y : p.x, status: 'one-sided', sentBy: null, since: side.addedAt };
    }
    rows.push({ id: k, ...row, issues: [...issues].sort() });
  }

  return { rows, summary: summarize(rows, people, totalAccounts) };
}

/** The tiles: every number here is a count of `rows`, so they agree. */
function summarize(rows, people = {}, totalAccounts = 0) {
  const degree = new Map();
  let friendships = 0;
  let pending = 0;
  let oneSided = 0;
  let withIssues = 0;
  for (const r of rows) {
    if (r.issues.length) withIssues += 1;
    if (r.status === 'pending') pending += 1;
    else if (r.status === 'one-sided') oneSided += 1;
    else {
      friendships += 1;
      degree.set(r.a, (degree.get(r.a) || 0) + 1);
      degree.set(r.b, (degree.get(r.b) || 0) + 1);
    }
  }
  // People are accounts; a friend whose account is gone counts for the
  // person still here, but isn't a user with (or without) friends.
  const connected = [...degree.entries()].filter(([uid]) => people[uid]);
  const usersWithFriends = connected.length;
  const usersWithoutFriends = Math.max(0, totalAccounts - usersWithFriends);
  const pct = (n) => (totalAccounts ? Math.round((n / totalAccounts) * 1000) / 10 : 0);
  const totalDegree = connected.reduce((s, [, n]) => s + n, 0);
  const topConnected = connected
    .sort(([u1, n1], [u2, n2]) => n2 - n1 || nameOf(people, u1).localeCompare(nameOf(people, u2)) || u1.localeCompare(u2))
    .slice(0, 5)
    .map(([uid, friends]) => ({ uid, friends }));
  return {
    friendships,
    pending,
    oneSided,
    withIssues,
    totalAccounts,
    usersWithFriends,
    usersWithFriendsPct: pct(usersWithFriends),
    usersWithoutFriends,
    usersWithoutFriendsPct: pct(usersWithoutFriends),
    avgFriends: usersWithFriends ? Math.round((totalDegree / usersWithFriends) * 10) / 10 : 0,
    topConnected,
  };
}

function nameOf(people, uid) {
  const p = people[uid];
  return (p && p.name) || '';
}

/**
 * The rows the table shows. status: 'all' | 'friends' | 'pending' |
 * 'one-sided' | 'issues'. focus: a uid ("Friends of…"). search matches
 * either person's name or email.
 */
function filterFriendships(rows, { status = 'all', search = '', focus = null } = {}, people = {}) {
  const q = String(search || '').trim().toLowerCase();
  return rows.filter((r) => {
    if (status === 'issues' ? r.issues.length === 0 : status !== 'all' && r.status !== status) return false;
    if (focus && r.a !== focus && r.b !== focus) return false;
    if (!q) return true;
    return [r.a, r.b].some((uid) => {
      const p = people[uid] || {};
      return String(p.name || '').toLowerCase().includes(q) || String(p.email || '').toLowerCase().includes(q);
    });
  });
}

const STATUS_ORDER = { friends: 0, pending: 1, 'one-sided': 2 };

/** sort: { key: 'a' | 'b' | 'status' | 'since' | 'issues', dir: 'asc' | 'desc' }. */
function sortFriendships(rows, { key = 'since', dir = 'desc' } = {}, people = {}) {
  const sign = dir === 'asc' ? 1 : -1;
  const value = (r) => {
    if (key === 'a' || key === 'b') return nameOf(people, r[key]).toLowerCase();
    if (key === 'status') return STATUS_ORDER[r.status] ?? 9;
    if (key === 'issues') return r.issues.length;
    return r.since;
  };
  return [...rows].sort((r1, r2) => {
    const v1 = value(r1);
    const v2 = value(r2);
    // Undated rows (and nameless people) last, whichever way.
    const empty1 = v1 == null || v1 === '';
    const empty2 = v2 == null || v2 === '';
    if (empty1 !== empty2) return empty1 ? 1 : -1;
    if (!empty1 && v1 !== v2) return (v1 < v2 ? -1 : 1) * sign;
    return r1.id.localeCompare(r2.id);
  });
}

function csvCell(v) {
  const s = v == null ? '' : String(v);
  // A leading = + - @ would run as a formula in a spreadsheet.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** YYYY-MM-DD in the admin's own time zone, as the table shows it. */
function localDay(ms) {
  const d = new Date(ms);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** The current view as CSV, with the same fields the table shows. */
function friendshipsCsv(rows, people = {}) {
  const header = ['User A', 'User A email', 'User B', 'User B email', 'Status', 'Sent by', 'Since', 'Issues'];
  const lines = [header];
  for (const r of rows) {
    const who = (uid) => (people[uid] && people[uid].name) || '';
    const mail = (uid) => (people[uid] && people[uid].email) || '';
    lines.push([
      who(r.a), mail(r.a), who(r.b), mail(r.b),
      STATUS_LABELS[r.status] || r.status,
      r.sentBy ? who(r.sentBy) : '',
      r.since ? localDay(r.since) : '',
      r.issues.map((i) => ISSUE_LABELS[i] || i).join('; '),
    ]);
  }
  return lines.map((l) => l.map(csvCell).join(',')).join('\n');
}

module.exports = {
  buildFriendships, summarize, filterFriendships, sortFriendships, friendshipsCsv, pairKey,
  STATUS_LABELS, ISSUE_LABELS,
};
