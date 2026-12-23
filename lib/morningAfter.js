// lib/morningAfter.js
//
// The morning after a show (5.60.73): who hears about last night, when, and
// in what words. Pure, so the hourly job
// (netlify/functions/lib/morningAfterAlerts.js), the admin preview and the
// tests read one rule.
//
// WHO. A user with a show dated yesterday, their own local day, that is
//   - in their shows ("confirmed"), or
//   - in their upcoming shows and not moved to their shows ("unconfirmed").
// Never both for one night: an upcoming show whose band and day are already
// in their shows is dropped. Nothing here ever marks a show attended; the
// push asks and the user answers.
//
// WHEN. About 10 am local, if every setlist is in. If one isn't, the job
// looks again at each CHECK_HOURS and sends as soon as they all are, or at
// LAST_HOUR without the song facts. Never after that, and never the next
// day. A user with no stored time zone is on a fixed UTC-7 clock, which
// puts 10 am at 17:00 UTC.
//
// CommonJS, no '@/' imports: the server requires it (CLAUDE.md).

const { bandKey } = require('./stats/keys');
const { toIsoDate, daysBetweenDates } = require('./showDate');

const CHECK_HOURS = [10, 12, 14, 16, 17];
const LAST_HOUR = 17;
const DEFAULT_OFFSET_HOURS = -7;

const two = (n) => String(n).padStart(2, '0');
const utcDay = (d) => `${d.getUTCFullYear()}-${two(d.getUTCMonth() + 1)}-${two(d.getUTCDate())}`;

/** { date: 'YYYY-MM-DD', hour: 0-23 } on the user's clock. */
function localClock(timeZone, now = new Date()) {
  if (timeZone && typeof timeZone === 'string') {
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
      }).formatToParts(now);
      const get = (type) => parts.find((p) => p.type === type)?.value;
      return { date: `${get('year')}-${get('month')}-${get('day')}`, hour: Number(get('hour')) };
    } catch { /* a zone Intl doesn't know: the default clock */ }
  }
  const shifted = new Date(now.getTime() + DEFAULT_OFFSET_HOURS * 3600 * 1000);
  return { date: utcDay(shifted), hour: shifted.getUTCHours() };
}

/** The calendar day before an ISO date. */
function dayBefore(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return utcDay(new Date(Date.UTC(y, m - 1, d - 1)));
}

/** The ways one day can be stored on a show (lib/showDate.js): ISO, and the legacy DD-MM-YYYY. */
function storedDates(iso) {
  const [y, m, d] = iso.split('-');
  return [iso, `${d}-${m}-${y}`];
}

/** Last night's shows: { confirmed: [show], unconfirmed: [upcoming] }, for the day `night`. */
function lastNight({ shows = [], upcoming = [], night }) {
  const onNight = (s) => s && String(s.artist || '').trim() && toIsoDate(s.date) === night;
  const confirmed = shows.filter(onNight);
  const seen = new Set(confirmed.map((s) => bandKey(s.artist)));
  const unconfirmed = [];
  for (const u of upcoming.filter(onNight)) {
    const key = bandKey(u.artist);
    if (seen.has(key)) continue;
    seen.add(key);
    unconfirmed.push(u);
  }
  return { confirmed, unconfirmed };
}

/** 'send' | 'wait' | 'no', for an hour of the user's day and whether every setlist is in. */
function whatNow({ hour, allSetlistsIn }) {
  if (!CHECK_HOURS.includes(hour)) return 'no';
  return allSetlistsIn || hour === LAST_HOUR ? 'send' : 'wait';
}

// ── Words ────────────────────────────────────────────────────────────

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** "Goose", "Goose and Phish", "Goose, Phish and 3 more". A band that played twice is named once. */
function bandList(shows) {
  const names = [];
  const seen = new Set();
  for (const s of shows) {
    const key = bandKey(s.artist) || s.artist;
    if (seen.has(key)) continue;
    seen.add(key);
    names.push(String(s.artist).trim());
  }
  if (names.length <= 2) return names.join(' and ');
  return `${names[0]}, ${names[1]} and ${names.length - 2} more`;
}

/**
 * morningAfterMessage({ confirmed, unconfirmed, festivalName }) →
 *   { title, body, target: { kind: 'show'|'upcoming'|'festival'|'shows', id? } }
 *   confirmed    [{ show, setlistIn, newForYou }]   newForYou a number or null
 *   unconfirmed  [{ show, setlistIn }]
 *   festivalName set when every confirmed show is one festival's
 * One message for the whole night.
 */
function morningAfterMessage({ confirmed = [], unconfirmed = [], festivalName = '' }) {
  const all = [...confirmed, ...unconfirmed].map((e) => e.show);
  if (!all.length) return null;
  const many = all.length > 1;
  const setlistsIn = [...confirmed, ...unconfirmed].every((e) => e.setlistIn);
  const fresh = setlistsIn ? confirmed.reduce((n, e) => n + (e.newForYou || 0), 0) : 0;

  if (!confirmed.length) {
    return {
      title: `Did you make it to ${bandList(all)} last night?`,
      body: setlistsIn
        ? (many ? 'The setlists are in. Add them to your shows.' : 'The setlist is in. Add it to your shows.')
        : (many ? 'Add them to your shows.' : 'Add it to your shows.'),
      target: many ? { kind: 'shows' } : { kind: 'upcoming', id: all[0].id },
    };
  }

  if (unconfirmed.length) {
    return {
      title: `How was ${bandList(confirmed.map((e) => e.show))} last night?`,
      body: `Rate the night, and add ${bandList(unconfirmed.map((e) => e.show))} if you made it.`,
      target: { kind: 'shows' },
    };
  }

  const festivalId = festivalName && confirmed[0].show.festivalId;
  const name = festivalId ? festivalName : bandList(all);
  const venue = String(confirmed[0].show.venue || '').trim();
  const where = !many && venue ? `${name} at ${venue}` : name;
  const target = festivalId ? { kind: 'festival', id: festivalId } : many ? { kind: 'shows' } : { kind: 'show', id: all[0].id };
  const see = many ? 'See the setlists and rate the night.' : 'See the setlist and rate the night.';
  if (fresh) return { title: `${where}: ${plural(fresh, 'song')} new to you`, body: see, target };
  if (setlistsIn) return { title: `${where}: the ${many ? 'setlists are' : 'setlist is'} in`, body: see, target };
  return { title: `How was ${name} last night?`, body: 'Rate the night while you remember it.', target };
}

// ── The card on the show ─────────────────────────────────────────────

const CARD_DAYS = 7;

/** True from the day after a show through the seventh day: the recap card's life. */
function recapCardDue(show, today) {
  const date = toIsoDate(show && show.date);
  if (!date || !today) return false;
  const days = daysBetweenDates(date, today);
  return days >= 1 && days <= CARD_DAYS;
}

module.exports = {
  CHECK_HOURS, LAST_HOUR, CARD_DAYS, localClock, dayBefore, storedDates, lastNight, whatNow, bandList, morningAfterMessage, recapCardDue,
};
