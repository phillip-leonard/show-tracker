// lib/anniversaryDigest.js
//
// What one user's anniversary email and push say on one day (5.60.71).
// Both channels and the inbox are built from this one list, so they can't
// disagree. netlify/functions/lib/anniversaryAlerts.js sends it; the admin
// preview (components/admin/AnniversaryEmailCard.jsx) renders it.
//
// THE RULES
//   - A show is on today's list when its month and day are today's and its
//     year is earlier (at least one year ago). A Feb 29 show matches only
//     on Feb 29, as the job and "Relive this night" always have.
//   - A FESTIVAL is the user's shows with the same festivalId (the user's
//     attendance id, users/{uid}/festivals/{id}). With two or more of them
//     it is one item, once a year, on the EARLIEST day the user attended.
//     Its shows never appear on their own, on that day or any other. With
//     only one show it is a normal show.
//   - The earliest day is the earliest show date, so a festival from Dec 30
//     to Jan 1 has its anniversary on Dec 30, and the year is that day's.
//   - Nothing is stored to remember a festival was sent: the rule follows
//     from the show dates alone. Adding a show from an earlier day later
//     moves the anniversary to that day.
//   - Shows on the same night (a show and an aftershow) are each an item.
//   - Order: newest first (fewest years ago), then by name.
//
// Dates are read through toIsoDate (lib/showDate.js); a show whose date
// can't be read is never an anniversary and doesn't count toward a
// festival. `today` is the user's local day, 'YYYY-MM-DD'.
//
// CommonJS, no '@/' imports: the server requires it (CLAUDE.md).

const { toIsoDate } = require('./showDate');
const { buildFestivalStats } = require('./festivalGrouping');

/** Years from `iso` to `today` when they share a month and day and `iso` is earlier; else 0. */
function yearsAgoOn(iso, today) {
  if (!iso || !today || iso.slice(5) !== today.slice(5)) return 0;
  const n = Number(today.slice(0, 4)) - Number(iso.slice(0, 4));
  return n > 0 ? n : 0;
}

function showItem(show, iso, yearsAgo) {
  return {
    type: 'show',
    showId: show.id,
    artist: String(show.artist || '').trim(),
    venue: String(show.venue || '').trim(),
    city: String(show.city || '').trim(),
    date: iso,
    year: Number(iso.slice(0, 4)),
    yearsAgo,
    show,
  };
}

/** "Bonnaroo 2022" — the year added unless the name already carries it. */
function festivalTitle(name, year) {
  const n = String(name || '').trim() || 'Festival';
  return new RegExp(`\\b${year}\\b`).test(n) ? n : `${n} ${year}`;
}

function festivalItem(festivalId, shows, festival, yearsAgo) {
  const stats = buildFestivalStats(shows);
  const first = stats.shows[0];
  const date = toIsoDate(first.date);
  const year = Number(date.slice(0, 4));
  const name = String((festival && festival.name) || '').trim() || 'Festival';
  return {
    type: 'festival',
    festivalId,
    name,
    title: festivalTitle(name, year),
    date,
    year,
    yearsAgo,
    daysAttended: stats.dayCount,
    setCount: stats.showCount,
    artists: stats.artists,
    days: stats.groupedByDay
      .filter((d) => d.date)
      .map((d) => ({ date: d.date, artists: d.shows.map((s) => String(s.artist || '').trim()).filter(Boolean) })),
    // The first show of the earliest day: the inbox item hangs on it, so
    // an app that only knows show reminders can still open and clear it.
    firstShowId: first.id,
    showIds: stats.shows.map((s) => s.id),
  };
}

const sortName = (item) => (item.type === 'festival' ? item.name : item.artist).toLowerCase();

/** Newest first (fewest years ago), then by name. */
function compareItems(a, b) {
  return a.yearsAgo - b.yearsAgo || sortName(a).localeCompare(sortName(b));
}

/**
 * buildAnniversaryDigest({ shows, festivals, today }) → items, newest first.
 *   shows      the user's own shows: [{ id, date, artist, venue, city, festivalId?, ... }]
 *   festivals  attendance id → { name } (a joined festival, lib/festivalCatalog.js);
 *              a Map or a plain object. Optional: a missing name reads "Festival".
 *   today      the user's local day, 'YYYY-MM-DD'
 * An empty list means nothing is sent.
 */
function buildAnniversaryDigest({ shows = [], festivals = {}, today } = {}) {
  if (!today) return [];
  const festivalOf = (id) => (festivals instanceof Map ? festivals.get(id) : festivals && festivals[id]);

  const dated = [];
  for (const show of shows || []) {
    if (!show || !show.id) continue;
    const iso = toIsoDate(show.date);
    if (iso) dated.push({ show, iso });
  }

  const byFestival = new Map();
  for (const d of dated) {
    const fid = d.show.festivalId;
    if (!fid) continue;
    if (!byFestival.has(fid)) byFestival.set(fid, []);
    byFestival.get(fid).push(d);
  }

  const items = [];
  const grouped = new Set();
  for (const [fid, group] of byFestival) {
    if (group.length < 2) continue;
    group.forEach((d) => grouped.add(d.show.id));
    const earliest = group.reduce((min, d) => (d.iso < min ? d.iso : min), group[0].iso);
    const yearsAgo = yearsAgoOn(earliest, today);
    if (yearsAgo) items.push(festivalItem(fid, group.map((d) => d.show), festivalOf(fid), yearsAgo));
  }

  for (const { show, iso } of dated) {
    if (grouped.has(show.id)) continue;
    const yearsAgo = yearsAgoOn(iso, today);
    if (yearsAgo) items.push(showItem(show, iso, yearsAgo));
  }

  return items.sort(compareItems);
}

/**
 * The festival ids that could be on today's list, before their names are
 * known: the job reads only these festivals' documents.
 */
function digestFestivalIds(items) {
  return items.filter((i) => i.type === 'festival').map((i) => i.festivalId);
}

module.exports = {
  buildAnniversaryDigest,
  digestFestivalIds,
  festivalTitle,
  yearsAgoOn,
  // The item shapes, for the admin's sample emails (netlify/functions/lib/anniversarySamples.js).
  showItem,
  festivalItem,
  compareItems,
};
