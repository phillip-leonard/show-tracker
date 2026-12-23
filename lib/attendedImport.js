// lib/attendedImport.js — a setlist.fm account's attended shows, on their
// way into My Shows (the account import, every band).
//
//   setlist.fm's page  ->  rows (attendedPage)
//   every page's rows  ->  what the user may add (reviewAttended)
//   what they ticked   ->  normalize-show inputs, in batches (attendedInput,
//                          attendedBatches)
//
// A row carries no songs: setlist.fm's terms don't let us keep a setlist,
// so an imported show stores the band, date, venue, city, tour, setlist.fm
// id and link, and a setlist only where the band has its own archive that
// permits it (lib/normalizeShow.js, kind 'setlistfm-attended';
// docs/setlistfm-compliance.md).
//
// CommonJS, shared by netlify/functions/setlistfm-attended.js and the app.

const { fromSetlistfmDate, toIsoDate, showYear } = require('./showDate');
const { classifyDuplicate } = require('./showIdentity');
const { attendedBandLookup } = require('./normalizeShow');

const text = (v) => (typeof v === 'string' ? v.trim() : '');

/** One attended setlist as a row; null without an id, a band or a date. */
function attendedRow(sl) {
  const venue = (sl && sl.venue) || {};
  const city = venue.city || {};
  const row = {
    setlistfmId: text(sl && sl.id),
    url: text(sl && sl.url),
    date: fromSetlistfmDate(sl && sl.eventDate) || '',
    artist: text(sl && sl.artist && sl.artist.name),
    artistMbid: text(sl && sl.artist && sl.artist.mbid),
    venue: text(venue.name),
    city: text(city.name),
    state: text(city.stateCode),
    country: text(city.country && city.country.name),
    tour: text(sl && sl.tour && sl.tour.name) || null,
  };
  return row.setlistfmId && row.artist && row.date ? row : null;
}

/**
 * setlist.fm's /user/{name}/attended page -> { total, itemsPerPage, count,
 * rows, unreadable }. `count` is what the page held, for the progress line;
 * `unreadable` the entries with no band or date, which can't be added.
 */
function attendedPage(data) {
  const list = Array.isArray(data && data.setlist) ? data.setlist : [];
  const rows = list.map(attendedRow).filter(Boolean);
  return {
    total: Number(data && data.total) || 0,
    itemsPerPage: Number(data && data.itemsPerPage) || 20,
    count: list.length,
    rows,
    unreadable: list.length - rows.length,
  };
}

/** Every page's rows, each setlist once (a list that grew between pages repeats one). */
function uniqueRows(rows) {
  const seen = new Set();
  return (rows || []).filter((r) => {
    if (!r || seen.has(r.setlistfmId)) return false;
    seen.add(r.setlistfmId);
    return true;
  });
}

const nightKey = (s) => `${String(s.artist || '').trim().toLowerCase()}|${toIsoDate(s.date)}`;

/**
 * reviewAttended(rows, existingShows, { today }) -> [{ status, lookup, existing? }]
 * One answer per row, in order. The rule is classifyDuplicate's; this only
 * narrows what it compares, so 1,000 rows against 1,000 shows is quick.
 *
 *   'new'       can be added
 *   'possible'  the same band and day at a venue spelled differently is in
 *               My Shows: unticked, the user decides
 *   'logged'    already in My Shows
 *   'repeat'    the same band, venue and day as another row (an early and a
 *               late show): one show a night at a venue is kept
 *   'future'    after `today`, the device's own day
 * `lookup` is true when saving it asks the band's own archive for a setlist.
 */
function reviewAttended(rows, existingShows, { today = '' } = {}) {
  const byId = new Map();
  const byNight = new Map();
  for (const s of existingShows || []) {
    if (s.setlistfmId) byId.set(String(s.setlistfmId), s);
    const k = nightKey(s);
    if (!byNight.has(k)) byNight.set(k, []);
    byNight.get(k).push(s);
  }
  const accepted = new Map();
  return rows.map((row) => {
    const lookup = attendedBandLookup({ name: row.artist, mbid: row.artistMbid });
    if (today && toIsoDate(row.date) > today) return { status: 'future', lookup };
    const k = nightKey(row);
    const near = [byId.get(String(row.setlistfmId)), ...(byNight.get(k) || [])].filter(Boolean);
    const match = classifyDuplicate(near, row);
    const existing = match && { id: match.show.id, venue: match.show.venue || '', city: match.show.city || '' };
    if (match && match.rule !== 'possible') return { status: 'logged', lookup, existing };
    const others = accepted.get(k) || [];
    const again = classifyDuplicate(others, row);
    if (again && again.rule !== 'possible') return { status: 'repeat', lookup };
    accepted.set(k, [...others, row]);
    return match ? { status: 'possible', lookup, existing } : { status: 'new', lookup };
  });
}

/**
 * A ticked row as a normalize-show input. A second show the same day is
 * confirmed: the user has seen both rows and ticked them.
 */
function attendedInput(row, showId) {
  const { setlistfmId, url, date, artist, artistMbid, venue, city, country, tour } = row;
  return {
    kind: 'setlistfm-attended',
    row: { setlistfmId, url, date, artist, artistMbid, venue, city, country, tour },
    confirmPossible: true,
    ...(showId ? { showId } : {}),
  };
}

// normalize-show has 10 seconds and takes 25 inputs. A row that asks a
// band's archive takes about a second, so five of those fill a request.
const BATCH_WEIGHT = 25;
const LOOKUP_WEIGHT = 5;

/** The rows in order, cut into what one request can save. */
function attendedBatches(rows) {
  const batches = [];
  let batch = [];
  let weight = 0;
  for (const row of rows) {
    const w = row.lookup ? LOOKUP_WEIGHT : 1;
    if (batch.length && weight + w > BATCH_WEIGHT) { batches.push(batch); batch = []; weight = 0; }
    batch.push(row);
    weight += w;
  }
  if (batch.length) batches.push(batch);
  return batches;
}

/** [{ year, rows }], newest year first, newest show first within it. */
function groupByYear(rows) {
  const years = new Map();
  for (const row of [...rows].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))) {
    const y = String(showYear(row.date) || '');
    if (!years.has(y)) years.set(y, []);
    years.get(y).push(row);
  }
  return [...years].map(([year, list]) => ({ year, rows: list }));
}

module.exports = { attendedRow, attendedPage, uniqueRows, reviewAttended, attendedInput, attendedBatches, groupByYear };
