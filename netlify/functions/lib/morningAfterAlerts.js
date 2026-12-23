/**
 * morningAfterAlerts — the morning after a show (5.60.73), minus the
 * network. netlify/functions/morning-after.js supplies Firestore, Resend,
 * FCM and the setlist sources; tests/notifications/morningAfter.test.js
 * supplies fakes. Who, when and the words are lib/morningAfter.js; "new for
 * you" is lib/songFacts.js.
 *
 * NEVER TWICE. morningAfterSends/{uid}_{localDate} holds a record per
 * channel (`inbox`, `email`, `push`), claimed in a transaction before the
 * send, exactly as the anniversary job does (its claimChannel). One night is
 * one message, so a user who confirms the show after "Did you make it…" is
 * not told again. A channel that failed is retried at the next checking
 * hour, never after the last one.
 *
 * NOTHING IS DECIDED FOR THE USER. An upcoming show is never moved to their
 * shows here. The one thing written to a show is a setlist onto a confirmed
 * show that has none, through setlistOps (the ratings guard included), the
 * same write the 6-hourly scan makes.
 *
 * NO INDEX. Only users whose local hour is a checking hour are looked at,
 * each by two single-field queries on their own shows and upcoming shows.
 */

const { escapeHtml, wrapEmail } = require('./emailLayout');
const { prefFor, pushToDevices } = require('./pushDelivery');
const { claimChannel, recordChannel, showLink, festivalLink, SHOWS_LINK, isAlreadyExists, readFestivals } = require('./anniversaryAlerts');
const { nightSetlist, fillSetlist } = require('./setlistOps');
const { newForYou } = require('../../../lib/songFacts');
const { localClock, dayBefore, storedDates, lastNight, whatNow, morningAfterMessage, CHECK_HOURS } = require('../../../lib/morningAfter');

const PREF_KEY = 'morningAfter';
/** Users planned at once: a run has the function's 30 seconds for all of them. */
const PLAN_TOGETHER = 15;
const SITE_URL = 'https://mysetlists.net';

/** The upcoming show in the app (lib/showRouting.js upcomingShowHref), "I went" ready. */
const upcomingLink = (id) => `${SITE_URL}/shows/?upcoming=${encodeURIComponent(id)}`;

function targetLink(target) {
  if (target.kind === 'show') return showLink(target.id);
  if (target.kind === 'upcoming') return upcomingLink(target.id);
  if (target.kind === 'festival') return festivalLink(target.id);
  return SHOWS_LINK;
}

const inboxId = (uid, today) => `morning_after_${uid}_${today}`;

/** The push for one message. */
function morningAfterPush(message, { uid, today } = {}) {
  return {
    title: message.title,
    body: message.body,
    link: targetLink(message.target),
    threadId: 'morning-after',
    notificationId: uid && today ? inboxId(uid, today) : '',
  };
}

/** { subject, html }: the same words as the push, one row per show. */
function morningAfterEmail(message, shows) {
  const rows = shows.map((s) => `<div class="ms-panel" style="border:1px solid #e5e7eb;border-left:4px solid #34D399;border-radius:8px;padding:16px 20px;margin:0 0 12px;background:#f9fafb">
            <p style="margin:0;font-weight:700;color:#111827;font-size:17px"><strong>${escapeHtml(s.artist)}</strong></p>
            <p class="ms-muted" style="margin:4px 0 0;color:#6b7280;font-size:14px">${escapeHtml([s.venue, s.city].filter(Boolean).join(', '))}</p>
          </div>`).join('');
  const asks = message.target.kind === 'upcoming';
  const content = `<h2 style="color:#059669;margin:0 0 16px;font-size:22px">${escapeHtml(message.title)}</h2>
          <p style="margin:0 0 16px">${escapeHtml(message.body)}</p>
          ${rows}
          <p style="margin:28px 0 8px;text-align:center">
            <a href="${escapeHtml(targetLink(message.target))}" style="background:#34D399;color:#ffffff;padding:14px 28px;border-radius:8px;text-decoration:none;font-weight:600;display:inline-block;font-size:15px">${asks ? 'I went' : 'See your night'} &rarr;</a>
          </p>`;
  return { subject: message.title, html: wrapEmail(content, { darkMode: true, preheader: message.body }) };
}

/**
 * Lookups shared by everyone who saw the same band on the same night, one
 * at a time: users are planned together, the sources are not asked together.
 */
function memoDeps(deps) {
  let last = Promise.resolve();
  const queued = (fn, params) => {
    const next = last.then(() => fn(params));
    last = next.catch(() => {});
    return next;
  };
  const memo = (fn) => {
    const seen = new Map();
    return (params) => {
      const key = JSON.stringify(params);
      if (!seen.has(key)) seen.set(key, queued(fn, params));
      return seen.get(key);
    };
  };
  return { bandSetlist: memo(deps.bandSetlist), searchSetlists: memo(deps.searchSetlists) };
}

async function onNight(db, uid, collection, night) {
  const snap = await db.collection(`users/${uid}/${collection}`).where('date', 'in', storedDates(night)).get();
  return snap.docs.map((d) => ({ ...d.data(), id: d.id }));
}

const hasSetlist = (show) => Array.isArray(show.setlist) && show.setlist.length > 0;
const channelsOf = (data) => ['inbox', 'email', 'push'].map((c) => data && data[c]).filter(Boolean);

/**
 * What one user should hear now: { message, shows } to send, or
 * { skip: reason }.
 */
async function planFor({ db, uid, now, timeZone, deps, lookUp, write }) {
  const { date: today, hour } = localClock(timeZone, now);
  if (!CHECK_HOURS.includes(hour)) return { skip: 'hour' };
  const sent = await db.collection('morningAfterSends').doc(`${uid}_${today}`).get();
  const channels = sent.exists ? channelsOf(sent.data()) : [];
  if (channels.length && !channels.some((c) => c.status === 'failed')) return { skip: 'handled' };

  const night = dayBefore(today);
  const [shows, upcoming] = await Promise.all([onNight(db, uid, 'shows', night), onNight(db, uid, 'upcomingShows', night)]);
  const { confirmed, unconfirmed } = lastNight({ shows, upcoming, night });
  if (!confirmed.length && !unconfirmed.length) return { skip: 'no-show' };

  const setlistFor = async (show) => {
    if (!lookUp()) return null;
    try {
      const found = await nightSetlist(show, deps);
      return found.via ? found : null;
    } catch (err) {
      console.warn('[morning-after] setlist lookup failed', err.message);
      return null;
    }
  };

  const confirmedNow = [];
  for (const show of confirmed) {
    let current = show;
    if (!hasSetlist(show)) {
      const found = await setlistFor(show);
      if (found && write) {
        const r = await fillSetlist(db, uid, show.id, found, { now: () => now });
        if (r.ok && r.fields) current = { ...show, ...r.fields };
      }
    }
    confirmedNow.push({ show: current, setlistIn: hasSetlist(current), newForYou: null });
  }
  const unconfirmedNow = [];
  for (const show of unconfirmed) unconfirmedNow.push({ show, setlistIn: !!(await setlistFor(show)) });

  const allSetlistsIn = [...confirmedNow, ...unconfirmedNow].every((e) => e.setlistIn);
  if (whatNow({ hour, allSetlistsIn }) !== 'send') return { skip: 'waiting' };

  if (confirmedNow.some((e) => e.setlistIn)) {
    // Only this user's own shows, and only now that there's something to say.
    const all = (await db.collection(`users/${uid}/shows`).get()).docs.map((d) => ({ ...d.data(), id: d.id }));
    const counts = newForYou(all);
    confirmedNow.forEach((e) => { if (e.setlistIn) e.newForYou = counts[e.show.id] || null; });
  }

  // Two or more shows, all one festival's: the festival is the night.
  let festivalName = '';
  const fid = confirmedNow.length > 1 && confirmedNow[0].show.festivalId;
  if (fid && !unconfirmedNow.length && confirmedNow.every((e) => e.show.festivalId === fid)) {
    try { festivalName = (await readFestivals(db, uid, [fid]))[fid]?.name || ''; } catch { festivalName = ''; }
  }

  const message = morningAfterMessage({ confirmed: confirmedNow, unconfirmed: unconfirmedNow, festivalName });
  return { today, hour, message, shows: [...confirmedNow, ...unconfirmedNow].map((e) => e.show) };
}

async function deliver({ db, uid, plan, pref, profile, devices, createdAt, now, sendEmail, sendPush, out }) {
  const { today, message, shows } = plan;
  const ref = db.collection('morningAfterSends').doc(`${uid}_${today}`);

  const channel = async (name, send) => {
    const claim = await claimChannel(db, ref, { uid, today, channel: name, now });
    if (!claim.claim) { out.duplicates++; return; }
    let status = 'failed';
    let error = null;
    try {
      status = await send();
    } catch (err) {
      error = String(err.message || err).slice(0, 300);
      console.warn(`[morning-after] ${name} failed for`, uid, error);
    }
    if (status === 'sent') out[name]++;
    if (status === 'failed') out.failed++;
    await recordChannel(ref, name, { status, attempts: claim.attempts, ...(error ? { error } : {}) }, now);
  };

  await channel('inbox', async () => {
    const { kind, id } = message.target;
    try {
      await db.collection('notifications').doc(inboxId(uid, today)).create({
        uid,
        type: 'morning_after',
        message: message.title,
        ...(kind === 'show' ? { showId: id } : {}),
        ...(kind === 'upcoming' ? { upcomingShowId: id } : {}),
        ...(kind === 'festival' ? { festivalId: id } : {}),
        date: dayBefore(today),
        artist: shows[0].artist,
        venue: shows[0].venue || '',
        read: false,
        createdAt,
      });
    } catch (err) {
      if (!isAlreadyExists(err)) throw err;
    }
    return 'sent';
  });

  if (pref.email && sendEmail) {
    await channel('email', async () => {
      const { subject, html } = morningAfterEmail(message, shows);
      return sendEmail({ uid, email: profile.email || null, subject, html, type: 'morning_after' });
    });
  }
  if (pref.push && devices.length && sendPush) {
    await channel('push', async () => {
      const r = await pushToDevices({ db, devices, sendPush, msg: morningAfterPush(message, { uid, today }), tag: 'morning-after' });
      out.deadTokens += r.dead;
      return r.reached ? 'sent' : devices.length === 0 ? 'skipped' : 'failed';
    });
  }
}

/**
 * One hourly run over `profiles` (Map uid → userProfiles doc).
 *   live false   a dry run: plans everything, writes and sends nothing
 *   budgetMs     setlist lookups stop after this long; the rest wait for the
 *                next check (or go out without song facts at the last hour)
 */
async function runMorningAfter({
  db, profiles, timeZones = new Map(), loadTokens, deps, now = new Date(), createdAt, sendEmail, sendPush, live = true, budgetMs = 15000, clock = Date.now,
}) {
  const out = { checked: 0, waiting: 0, users: 0, inbox: 0, email: 0, push: 0, duplicates: 0, deadTokens: 0, failed: 0 };
  const started = clock();
  const shared = memoDeps(deps);
  const plans = [];
  const planOne = async ([uid, profile]) => {
    const pref = prefFor(profile, PREF_KEY);
    if (!pref.enabled) return;
    try {
      const plan = await planFor({
        db, uid, now, timeZone: timeZones.get(uid), deps: shared, lookUp: () => clock() - started < budgetMs, write: live,
      });
      if (plan.skip !== 'hour') out.checked++;
      if (plan.skip === 'waiting') out.waiting++;
      if (plan.message) plans.push({ uid, profile, pref, plan });
    } catch (err) {
      out.failed++;
      console.error('[morning-after] planning failed for', uid, err.message);
    }
  };
  // Anyone whose local hour isn't a checking hour costs no read at all.
  const due = [...profiles].filter(([uid]) => CHECK_HOURS.includes(localClock(timeZones.get(uid), now).hour));
  for (let i = 0; i < due.length; i += PLAN_TOGETHER) await Promise.all(due.slice(i, i + PLAN_TOGETHER).map(planOne));
  out.users = plans.length;
  if (!live || !plans.length) return out;

  const tokens = await loadTokens(new Map(plans.map((p) => [p.uid, p.profile])));
  for (const { uid, profile, pref, plan } of plans) {
    try {
      await deliver({ db, uid, plan, pref, profile, devices: tokens.get(uid) || [], createdAt, now, sendEmail, sendPush, out });
    } catch (err) {
      out.failed++;
      console.error('[morning-after] delivery failed for', uid, err.message);
    }
  }
  return out;
}

module.exports = { PREF_KEY, runMorningAfter, planFor, morningAfterPush, morningAfterEmail, targetLink, inboxId };
