/**
 * lib/yearRecapDisplay.js — what a Year in Review recap says, in words.
 *
 * Two pages show a recap: your own (components/yearInReview/YearRecapView.jsx,
 * live) and the public share page /p/<code>/ (renderRecapPage in
 * netlify/functions/lib/yearRecapCard.js, the snapshot stored when you
 * shared). Since 5.60.45 they have the same layout, and the numbers and
 * labels on yours come from here:
 *
 *   recapSharePayload(recap, rarity)  computeYearRecap's output (lib/yearRecap.js)
 *                                     plus the rarity, in the shape the share
 *                                     page stores (cleanRecap's fields). The
 *                                     page posts exactly this to make the card
 *                                     and the share link.
 *   recapDisplay(payload)             the summary line, the four stats, the
 *                                     table rows, the rare ones, the highlights
 *                                     and the data-source note, as plain text.
 *
 * tests/public-pages/yearRecapParity.test.js renders the share page from the
 * same payload and fails if any of this text is missing from it, so the two
 * pages can't drift. The share page itself is left as it is (5.60.45 was not
 * to change it), which is why this module mirrors it rather than feeding it.
 *
 * CommonJS, no Node APIs, nothing from Firebase: the app imports it, the
 * functions and tests require it (CLAUDE.md, shared logic).
 */

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** The share page's closing note, word for word (yearRecapCard.js). */
const DATA_SOURCE_NOTE = "Song counts come from setlists logged on MySetlists, most of them from setlist.fm. Rarest catches and bust-outs come from the full setlist archives for Goose, Phish, Umphrey's McGee and King Gizzard.";

const num = (n) => Number(n).toLocaleString('en-US');
const plural = (n, one, many) => `${num(n)} ${n === 1 ? one : (many || `${one}s`)}`;

/** "Dec 3, 2026" for an ISO day: publicPageHtml.js formatShowDate(…, 'short'). */
function shortDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!m) return '';
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
    .toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/** The payload the card, the share link and this module read. No ids, notes or names. */
function recapSharePayload(recap, rarity) {
  const month = recap.highlights && recap.highlights.busiestMonth;
  const run = recap.highlights && recap.highlights.longestRun;
  return {
    year: recap.year,
    shows: recap.totalShows,
    bands: recap.totalBands,
    venues: recap.totalVenues,
    songsHeard: recap.songsHeard,
    newBands: recap.newBands,
    topBands: recap.topBands,
    topSongs: recap.topSongs,
    rarest: rarity && rarity.rarest ? { name: rarity.rarest.name, band: rarity.rarest.band, timesPlayed: rarity.rarest.timesPlayed } : null,
    bustOuts: ((rarity && rarity.bustOuts) || []).map((b) => ({ name: b.name, band: b.band, gap: b.gap })),
    busiestMonth: month ? { month: month.month, shows: month.shows } : null,
    longestRun: run ? { artist: run.artist, venue: run.venue, nights: run.nights } : null,
    updatedThrough: recap.updatedThrough,
  };
}

/**
 * The text of a recap page, from a payload (recapSharePayload's shape, or a
 * stored share). Sections that would be empty are empty arrays: a page
 * hides them rather than showing a zero.
 */
function recapDisplay(p) {
  const through = shortDate(p.updatedThrough);
  const summary = `${plural(p.shows, 'show')}, ${plural(p.bands, 'band')}, ${plural(p.songsHeard, 'song')} heard${through ? `. Updated through ${through}` : ''}.`;

  const stats = [
    { key: 'shows', value: num(p.shows), label: p.shows === 1 ? 'Show' : 'Shows' },
    { key: 'bands', value: num(p.bands), label: p.bands === 1 ? 'Band' : 'Bands' },
    { key: 'venues', value: num(p.venues), label: p.venues === 1 ? 'Venue' : 'Venues' },
    { key: 'songsHeard', value: num(p.songsHeard), label: p.songsHeard === 1 ? 'Song heard' : 'Songs heard' },
  ];

  const topBands = (p.topBands || []).map((b, i) => ({ rank: i + 1, name: b.name, count: plural(b.shows, 'show') }));
  const topSongs = (p.topSongs || []).map((s) => ({ name: s.name, artist: s.artist || '', count: `${s.count}×` }));

  const rare = [];
  if (p.rarest) rare.push({ kind: 'rarest', label: 'Rarest catch', name: p.rarest.name, band: p.rarest.band, count: `played ${plural(p.rarest.timesPlayed, 'time')} ever` });
  (p.bustOuts || []).forEach((b) => rare.push({ kind: 'bustOut', label: 'Bust-out', name: b.name, band: b.band, count: `after ${plural(b.gap, 'show')}` }));

  const highlights = [];
  if (p.busiestMonth && p.busiestMonth.shows) {
    highlights.push({ key: 'busiestMonth', text: `Busiest month: ${MONTHS[p.busiestMonth.month]} (${plural(p.busiestMonth.shows, 'show')})` });
  }
  if (p.longestRun && p.longestRun.nights >= 2 && p.longestRun.artist) {
    const r = p.longestRun;
    highlights.push({ key: 'longestRun', text: `Longest run: ${r.nights} nights of ${r.artist}${r.venue ? ` at ${r.venue}` : ''}` });
  }

  return {
    eyebrow: 'Year in Review',
    summary,
    stats,
    topBands,
    topSongs,
    rare,
    highlights,
    dataSourceNote: DATA_SOURCE_NOTE,
  };
}

module.exports = { recapSharePayload, recapDisplay, shortDate, plural, DATA_SOURCE_NOTE, MONTHS };
