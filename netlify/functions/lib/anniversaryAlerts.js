/**
 * anniversaryAlerts — the daily "X years ago today…" job, minus the
 * network. netlify/functions/anniversary-notifications.js supplies
 * Firestore, Resend and FCM; tests/notifications/anniversaries.test.js
 * supplies fakes.
 *
 * ONE PER DAY (5.60.71). Each user gets at most one anniversary email and
 * one push a day, covering everything on their list. The list is
 * lib/anniversaryDigest.js's buildAnniversaryDigest, the one rule both
 * channels and the inbox read: shows on today's month and day, and a
 * multi-day festival as one item on the earliest day the user attended.
 * Before, each show was its own email and push, and a three-day festival
 * reached you on three days.
 *
 * TODAY is the user's local day: alertSettings/{uid}.timezone where it is
 * set, the UTC date otherwise (lib/anniversaryMatch.js localIsoDateIn).
 *
 * NOBODY IS TOLD TWICE. anniversarySends/{uid}_{localDate} holds one
 * record per channel, `email` and `push`. A send is claimed in a
 * transaction first (status 'sending'), the way the welcome email is, and
 * recorded after: 'sent', 'skipped' (opted out, no address, no live
 * device) or 'failed'. A rerun on the same day sends nothing unless that
 * channel failed, and retries a failure at most MAX_ATTEMPTS times in all.
 * The channels are claimed separately, so a failed push never holds back
 * the email, nor makes it go twice. A 'sending' left by a run that died
 * mid-send stays as it is: never sending is the safe way to fail.
 *
 * THE INBOX. One notification per item, id
 * anniversary_{uid}_{showId}_{year}, written with create() so a rerun
 * adds nothing. A festival's hangs on its first show (firstShowId), so the
 * apps open it and clear it the way they open any show reminder
 * (lib/anniversaryRead.js; the native NotificationRules follows the same
 * id). It also carries festivalId, for an app that learns to open the
 * festival.
 *
 * WHERE A TAP GOES. One show: the show (/shows/?show=). One festival: the
 * festival (/festivals/?festival=<attendance id>). Several: the Shows tab
 * (/shows/), where "Relive this night" is; no app has an "on this day"
 * list yet. All are universal links (public/.well-known), so they open
 * the app where it's installed and the website otherwise.
 *
 * Push and email are switched separately (notificationPrefs.anniversaries
 * .push / .email); `enabled` off means nothing at all, not even the inbox.
 */

const { escapeHtml, wrapEmail } = require('./emailLayout');
const { prefFor, pushToDevices } = require('./pushDelivery');
const { localIsoDateIn } = require('./anniversaryMatch');
const { buildAnniversaryDigest, digestFestivalIds } = require('../../../lib/anniversaryDigest');
const { festivalHref } = require('../../../lib/festivalGrouping');
const { joinedFestival } = require('../../../lib/festivalCatalog');
const { groupSongsBySet } = require('../../../lib/setGroups');
const { toIsoDate } = require('../../../lib/showDate');

const SITE_URL = 'https://mysetlists.net';
const SENDS = 'anniversarySends';
const MAX_ATTEMPTS = 3;

// ── Links ────────────────────────────────────────────────────────────

/** The show in the app (lib/showRouting.js's showHref), as a universal link. */
function showLink(showId) {
  return `${SITE_URL}/shows/?show=${encodeURIComponent(showId)}`;
}

/** The festival (lib/festivalGrouping.js's festivalHref), as a universal link. */
function festivalLink(festivalId) {
  return `${SITE_URL}${festivalHref(festivalId)}`;
}

const SHOWS_LINK = `${SITE_URL}/shows/`;

function itemLink(item) {
  return item.type === 'festival' ? festivalLink(item.festivalId) : showLink(item.showId);
}

// ── Words ────────────────────────────────────────────────────────────

const yearsLabel = (n) => `${n} year${n === 1 ? '' : 's'}`;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** "Saturday, June 15, 2024" for a stored show date; the raw text if unreadable. */
function longShowDate(value) {
  const iso = toIsoDate(value);
  if (!iso) return value == null ? '' : String(value);
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC',
  });
}

/** "Saturday, June 15" — a festival day, whose year the heading already gives. */
function festivalDayLabel(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC',
  });
}

/** "12 sets over 3 days", or "2 sets in one day". */
function festivalSpan(item) {
  const sets = plural(item.setCount, 'set');
  return item.daysAttended > 1 ? `${sets} over ${item.daysAttended} days` : `${sets} in one day`;
}

/** "Goose (2021)", "Bonnaroo (2022)". */
function itemShortLabel(item) {
  return `${item.type === 'festival' ? item.name : item.artist} (${item.year})`;
}

/**
 * The push title, and the email subject:
 *   one show       "5 years ago tonight: Goose at Red Rocks"
 *   one festival   "4 years ago: Bonnaroo 2022"
 *   several        "3 shows on this day" ("anniversaries" when a festival is one of them)
 */
function digestTitle(items) {
  if (items.length === 1) {
    const [i] = items;
    if (i.type === 'festival') return `${yearsLabel(i.yearsAgo)} ago: ${i.title}`;
    return `${yearsLabel(i.yearsAgo)} ago tonight: ${i.artist} at ${i.venue}`;
  }
  const word = items.some((i) => i.type === 'festival') ? 'anniversaries' : 'shows';
  return `${items.length} ${word} on this day`;
}

/**
 *   one show       "Friday, October 29, 2021"
 *   one festival   "You caught 12 sets over 3 days."
 *   several        "Goose (2021), Phish (2019) and 1 more" / "Goose (2021) and Phish (2019)"
 */
function digestPushBody(items) {
  if (items.length === 1) {
    const [i] = items;
    return i.type === 'festival' ? `You caught ${festivalSpan(i)}.` : longShowDate(i.date);
  }
  const labels = items.map(itemShortLabel);
  if (labels.length === 2) return `${labels[0]} and ${labels[1]}`;
  return `${labels[0]}, ${labels[1]} and ${labels.length - 2} more`;
}

/** The inbox line for one item. */
function inboxMessage(item) {
  if (item.type === 'festival') return `${yearsLabel(item.yearsAgo)} ago today: ${item.title}, ${festivalSpan(item)}`;
  return `${yearsLabel(item.yearsAgo)} ago today you saw ${item.artist} at ${item.venue}`;
}

/** The inbox id: anniversary_{uid}_{showId}_{year}; a festival's first show stands for it. */
function inboxId(uid, item, year) {
  return `anniversary_${uid}_${item.type === 'festival' ? item.firstShowId : item.showId}_${year}`;
}

/** { title, body, link, threadId, notificationId } — one push for the whole day. */
function digestPush(items, { uid, year } = {}) {
  const one = items.length === 1;
  return {
    title: digestTitle(items),
    body: digestPushBody(items),
    link: one ? itemLink(items[0]) : SHOWS_LINK,
    threadId: 'anniversary',
    // A tap on a one-item push marks that item read; with several, the
    // inbox clears as each is opened (lib/anniversaryRead.js).
    notificationId: one && uid && year ? inboxId(uid, items[0], year) : '',
  };
}

// ── The email ────────────────────────────────────────────────────────

const MAX_SETLIST_SONGS = 60;
const MAX_NOTE_CHARS = 300;
const MAX_FAVORITES = 3;

function ratingNumber(r) {
  const n = Number(r);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * What a one-show email shows from the stored show (5.60.57): your rating,
 * your note, your best-rated songs that night and the setlist by set. Each
 * part is left out when there's nothing for it.
 */
function anniversaryDetails(show = {}) {
  const setlist = Array.isArray(show.setlist) ? show.setlist.filter((s) => s && String(s.name || '').trim()) : [];
  const favorites = setlist
    .map((s, i) => ({ name: String(s.name).trim(), rating: ratingNumber(s.rating), i }))
    .filter((s) => s.rating != null)
    .sort((a, b) => b.rating - a.rating || a.i - b.i)
    .slice(0, MAX_FAVORITES)
    .map(({ name, rating }) => ({ name, rating }));
  let left = MAX_SETLIST_SONGS;
  const sets = [];
  for (const group of groupSongsBySet(setlist)) {
    if (left <= 0) break;
    const songs = group.songs.slice(0, left).map((s) => ({ name: String(s.name).trim(), segue: s.tape === true }));
    left -= songs.length;
    sets.push({ label: group.label, songs });
  }
  const note = typeof show.comment === 'string' ? show.comment.trim() : '';
  return {
    rating: ratingNumber(show.rating),
    note: note.length > MAX_NOTE_CHARS ? `${note.slice(0, MAX_NOTE_CHARS - 1).trimEnd()}…` : note,
    favorites,
    sets,
    songCount: setlist.length,
    moreSongs: Math.max(0, setlist.length - MAX_SETLIST_SONGS),
  };
}

const label = (text) => `<p class="ms-muted" style="margin:24px 0 8px;color:#6b7280;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase">${text}</p>`;
const heading = (text) => `<h2 style="color:#059669;margin:0 0 16px;font-size:22px">${escapeHtml(text)}</h2>`;
const panelStyle = 'border:1px solid #e5e7eb;border-left:4px solid #34D399;border-radius:8px;padding:16px 20px;margin:0 0 12px;background:#f9fafb';
const button = (href, text) => `<p style="margin:28px 0 8px;text-align:center">
            <a href="${escapeHtml(href)}" style="background:#34D399;color:#ffffff;padding:14px 28px;border-radius:8px;text-decoration:none;font-weight:600;display:inline-block;font-size:15px">${text} &rarr;</a>
          </p>`;

function setlistHtml(details) {
  if (!details.sets.length) return '';
  const rows = details.sets.map((set) => {
    const songs = set.songs.map((song, i) => {
      const sep = i === set.songs.length - 1 ? '' : (song.segue ? ' <span style="color:#059669;font-weight:700">&gt;</span> ' : ', ');
      return `${escapeHtml(song.name)}${sep}`;
    }).join('');
    return `<p style="margin:0 0 10px;font-size:14px;line-height:1.6;color:#374151"><strong style="color:#059669;font-size:12px;letter-spacing:.04em">${escapeHtml(set.label.toUpperCase())}</strong><br>${songs}</p>`;
  }).join('');
  const more = details.moreSongs ? `<p class="ms-muted" style="margin:0;color:#6b7280;font-size:13px">and ${details.moreSongs} more</p>` : '';
  return `${label(`Setlist · ${details.songCount} song${details.songCount === 1 ? '' : 's'}`)}${rows}${more}`;
}

function showPanel(item, { link = false } = {}) {
  const loc = item.city ? `, ${escapeHtml(item.city)}` : '';
  const name = link
    ? `<a class="ms-link" href="${escapeHtml(showLink(item.showId))}" style="color:#111827;text-decoration:none">${escapeHtml(item.artist)}</a>`
    : escapeHtml(item.artist);
  const when = link ? `${escapeHtml(longShowDate(item.date))} · ${yearsLabel(item.yearsAgo)} ago` : escapeHtml(longShowDate(item.date));
  const view = link
    ? `<p style="margin:8px 0 0;font-size:14px"><a class="ms-link" href="${escapeHtml(showLink(item.showId))}" style="color:#059669;font-weight:600;text-decoration:none">View show &rarr;</a></p>`
    : '';
  return `<div class="ms-panel" style="${panelStyle}">
            <p style="margin:0;font-weight:700;color:#111827;font-size:17px"><strong>${name}</strong></p>
            <p class="ms-muted" style="margin:4px 0 0;color:#6b7280;font-size:14px">${escapeHtml(item.venue)}${loc}</p>
            <p class="ms-muted" style="margin:4px 0 0;color:#6b7280;font-size:14px">${when}</p>
            ${view}
          </div>`;
}

function festivalPanel(item, { link = false } = {}) {
  const title = link
    ? `<a class="ms-link" href="${escapeHtml(festivalLink(item.festivalId))}" style="color:#111827;text-decoration:none">${escapeHtml(item.title)}</a>`
    : escapeHtml(item.title);
  const days = item.days.map((d) => `<p style="margin:10px 0 0;font-size:14px;line-height:1.5;color:#374151"><strong style="color:#059669;font-size:12px;letter-spacing:.04em">${escapeHtml(festivalDayLabel(d.date).toUpperCase())}</strong><br>${d.artists.map(escapeHtml).join(', ')}</p>`).join('');
  const view = link
    ? `<p style="margin:10px 0 0;font-size:14px"><a class="ms-link" href="${escapeHtml(festivalLink(item.festivalId))}" style="color:#059669;font-weight:600;text-decoration:none">View festival &rarr;</a></p>`
    : '';
  const ago = link ? ` · ${yearsLabel(item.yearsAgo)} ago` : '';
  return `<div class="ms-panel" style="${panelStyle}">
            <p style="margin:0;font-weight:700;color:#111827;font-size:17px"><strong>${title}</strong></p>
            <p class="ms-muted" style="margin:4px 0 0;color:#6b7280;font-size:14px">${escapeHtml(festivalSpan(item))}${ago}</p>
            ${days}
            ${view}
          </div>`;
}

/** One show: the show, your rating and note, your favorites and the setlist (5.60.57). */
function oneShowHtml(item) {
  const details = anniversaryDetails(item.show);
  const ratingLine = details.rating != null
    ? `<p style="margin:12px 0 0;font-size:15px;color:#374151">You rated it <strong style="color:#059669">★ ${escapeHtml(String(details.rating))}/10</strong></p>`
    : '';
  const noteBlock = details.note
    ? `${label('Your note')}<p class="ms-panel" style="margin:0;padding:12px 16px;border-left:3px solid #34D399;background:#f9fafb;border-radius:6px;color:#374151;font-size:14px;font-style:italic;white-space:pre-line">${escapeHtml(details.note)}</p>`
    : '';
  const favoritesBlock = details.favorites.length
    ? `${label('Your favorites that night')}${details.favorites.map((f) => `<p style="margin:0 0 6px;font-size:14px;color:#111827"><strong style="color:#059669;display:inline-block;min-width:48px">★ ${escapeHtml(String(f.rating))}</strong>${escapeHtml(f.name)}</p>`).join('')}`
    : '';
  return `${heading(`${yearsLabel(item.yearsAgo)} ago tonight`)}
          ${showPanel(item)}
          ${ratingLine}
          ${noteBlock}
          ${favoritesBlock}
          ${setlistHtml(details)}
          ${button(showLink(item.showId), 'Relive this show')}`;
}

/** One festival: every day you were there and who you saw. */
function oneFestivalHtml(item) {
  return `${heading(`${yearsLabel(item.yearsAgo)} ago: ${item.title}`)}
          <p style="margin:0 0 16px">You caught ${escapeHtml(festivalSpan(item))}.</p>
          ${festivalPanel(item)}
          ${button(festivalLink(item.festivalId), 'Relive this festival')}`;
}

/** Several: one row per item, each linking to its show or festival. */
function severalHtml(items) {
  const rows = items.map((i) => (i.type === 'festival' ? festivalPanel(i, { link: true }) : showPanel(i, { link: true }))).join('');
  return `${heading(digestTitle(items))}
          ${rows}`;
}

/** { subject, html } — one email for the whole day. The subject is the push title. */
function digestEmail(items) {
  const one = items.length === 1 ? items[0] : null;
  const content = !one ? severalHtml(items) : one.type === 'festival' ? oneFestivalHtml(one) : oneShowHtml(one);
  return {
    subject: digestTitle(items),
    html: wrapEmail(content, { darkMode: true, preheader: digestPushBody(items) }),
  };
}

// ── Planning: who has what today ─────────────────────────────────────

/**
 * planDigests({ shows, timeZones, now, readFestivals }) → [{ uid, today, year, items }]
 * for every user with something today.
 *   shows          [{ uid, showId, show }] — every user's shows
 *   timeZones      Map uid → IANA zone (alertSettings), optional
 *   readFestivals  async (uid, attendanceIds) → { attendanceId: { name } }, optional
 */
async function planDigests({ shows, timeZones = new Map(), now = new Date(), readFestivals = null }) {
  const byUid = new Map();
  for (const { uid, showId, show } of shows || []) {
    if (!uid || !showId || !show) continue;
    if (!byUid.has(uid)) byUid.set(uid, []);
    byUid.get(uid).push({ ...show, id: showId });
  }
  const plans = [];
  for (const [uid, userShows] of byUid) {
    const today = localIsoDateIn(timeZones.get(uid), now);
    let items = buildAnniversaryDigest({ shows: userShows, today });
    if (!items.length) continue;
    const ids = digestFestivalIds(items);
    if (ids.length && readFestivals) {
      let festivals = {};
      try { festivals = (await readFestivals(uid, ids)) || {}; } catch (err) {
        console.warn('[anniversary] festival names unavailable for', uid, err.message);
      }
      items = buildAnniversaryDigest({ shows: userShows, festivals, today });
    }
    plans.push({ uid, today, year: Number(today.slice(0, 4)), items });
  }
  return plans;
}

/** attendance id → the joined festival (lib/festivalCatalog.js), for one user's festivals. */
async function readFestivals(db, uid, attendanceIds) {
  const out = {};
  await Promise.all(attendanceIds.map(async (id) => {
    const snap = await db.doc(`users/${uid}/festivals/${id}`).get();
    if (!snap.exists) return;
    const attendance = snap.data();
    let canonical;
    if (attendance.festivalId) {
      const c = await db.doc(`festivals/${attendance.festivalId}`).get();
      canonical = c.exists ? c.data() : null;
    }
    out[id] = joinedFestival(id, attendance, canonical, uid);
  }));
  return out;
}

// ── Claims ───────────────────────────────────────────────────────────

/**
 * May this run send on `channel`? Pure, so the transaction and the tests
 * read the same rule.
 *   existing — the day's record for that channel, or undefined
 * → { claim: true, attempts } | { claim: false, reason }
 */
function decideClaim(existing) {
  if (!existing) return { claim: true, attempts: 1 };
  const attempts = Number(existing.attempts) || 1;
  if (existing.status === 'failed' && attempts < MAX_ATTEMPTS) return { claim: true, attempts: attempts + 1 };
  return { claim: false, reason: existing.status === 'failed' ? 'max_attempts' : 'already_handled' };
}

async function claimChannel(db, ref, { uid, today, channel, now }) {
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const decision = decideClaim(snap.exists ? snap.data()?.[channel] : undefined);
    if (decision.claim) {
      tx.set(ref, { uid, date: today, [channel]: { status: 'sending', attempts: decision.attempts, at: now } }, { merge: true });
    }
    return decision;
  });
}

async function recordChannel(ref, channel, fields, now) {
  try {
    await ref.set({ [channel]: { ...fields, at: now } }, { merge: true });
  } catch (err) {
    console.error('[anniversary] could not record', channel, ref.path, err.message);
  }
}

// ── Delivery ─────────────────────────────────────────────────────────

async function writeInbox(db, plan, createdAt, out) {
  for (const item of plan.items) {
    const id = inboxId(plan.uid, item, plan.year);
    const festival = item.type === 'festival';
    try {
      await db.collection('notifications').doc(id).create({
        uid: plan.uid,
        type: 'anniversary',
        message: inboxMessage(item),
        showId: festival ? item.firstShowId : item.showId,
        ...(festival
          ? { festivalId: item.festivalId, festivalName: item.title, date: item.date }
          : { concertKey: normalizeShowKey(item.show), artist: item.artist, venue: item.venue, date: item.show.date }),
        read: false,
        createdAt,
      });
      out.inbox++;
    } catch (err) {
      if (isAlreadyExists(err)) continue;
      out.failed++;
      console.error('[anniversary] notification write failed', id, err.message);
    }
  }
}

function normalizeShowKey(show) {
  const norm = (v) => (v || '').trim().toLowerCase();
  return show.setlistfmId || `${norm(show.artist)}|${norm(show.venue)}|${norm(show.date)}`;
}

function isAlreadyExists(err) {
  return err?.code === 6 || err?.code === 'already-exists' || /already exists/i.test(err?.message || '');
}

/**
 * Send each plan's one email and one push. Everything outside this file is
 * injected:
 *   plans      planDigests()
 *   profiles   Map uid → userProfiles doc
 *   tokens     lib/pushDelivery.js loadPushTokens()
 *   sendEmail({ uid, email, subject, html, type }) → 'sent'|'skipped'|'failed'
 *   sendPush(token, { title, body, link, threadId, notificationId })
 *   createdAt  FieldValue.serverTimestamp() in production
 *   now        a Date, for the send records
 * Resolves { users, inbox, emailed, pushed, duplicates, deadTokens, failed }.
 */
async function deliverDigests({ db, plans, profiles, tokens = new Map(), createdAt, now = new Date(), sendEmail, sendPush }) {
  const out = { users: 0, inbox: 0, emailed: 0, pushed: 0, duplicates: 0, deadTokens: 0, failed: 0 };
  for (const plan of plans) {
    const { uid, today, year, items } = plan;
    if (!items.length) continue;
    const profile = profiles.get(uid) || {};
    const pref = prefFor(profile, 'anniversaries');
    if (!pref.enabled) continue;
    out.users++;

    await writeInbox(db, plan, createdAt, out);
    const ref = db.collection('anniversarySends').doc(`${uid}_${today}`);

    // No profile.email needed: the sender finds the address from the uid
    // (5.59.7, S-01), and checks opt-outs and suppressions.
    if (pref.email && sendEmail) {
      const claim = await claimChannel(db, ref, { uid, today, channel: 'email', now });
      if (!claim.claim) {
        out.duplicates++;
      } else {
        let status = 'failed';
        let error = null;
        try {
          const { subject, html } = digestEmail(items);
          const r = await sendEmail({ uid, email: profile.email || null, subject, html, type: 'anniversary' });
          status = r === 'sent' ? 'sent' : r === 'skipped' ? 'skipped' : 'failed';
        } catch (err) {
          error = String(err.message || err).slice(0, 300);
          console.warn('[anniversary] email send failed for', uid, error);
        }
        if (status === 'sent') out.emailed++;
        if (status === 'failed') out.failed++;
        await recordChannel(ref, 'email', { status, attempts: claim.attempts, items: items.length, ...(error ? { error } : {}) }, now);
      }
    }

    const devices = tokens.get(uid) || [];
    if (pref.push && devices.length && sendPush) {
      const claim = await claimChannel(db, ref, { uid, today, channel: 'push', now });
      if (!claim.claim) {
        out.duplicates++;
      } else {
        let status = 'failed';
        let error = null;
        try {
          const msg = digestPush(items, { uid, year });
          const r = await pushToDevices({ db, devices, sendPush, msg, tag: 'anniversary' });
          out.deadTokens += r.dead;
          // Every device dead: nobody to reach, not a failure to retry.
          status = r.reached ? 'sent' : devices.length === 0 ? 'skipped' : 'failed';
        } catch (err) {
          error = String(err.message || err).slice(0, 300);
          console.warn('[anniversary] push failed for', uid, error);
        }
        if (status === 'sent') out.pushed++;
        if (status === 'failed') out.failed++;
        await recordChannel(ref, 'push', { status, attempts: claim.attempts, items: items.length, ...(error ? { error } : {}) }, now);
      }
    }
  }
  return out;
}

module.exports = {
  SENDS,
  MAX_ATTEMPTS,
  planDigests,
  readFestivals,
  deliverDigests,
  decideClaim,
  claimChannel,
  recordChannel,
  normalizeShowKey,
  isAlreadyExists,
  digestTitle,
  digestPushBody,
  digestPush,
  digestEmail,
  inboxId,
  inboxMessage,
  anniversaryDetails,
  longShowDate,
  showLink,
  festivalLink,
  SHOWS_LINK,
};
