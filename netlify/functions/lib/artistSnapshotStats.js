// netlify/functions/lib/artistSnapshotStats.js
//
// Band-wide song stats for the public band and song pages: times played,
// first and last played, current gap, average gap, longest gap ever (and
// the two shows either side of it), most played, the most overdue songs
// split into originals and covers, the originals not played in years, and
// the biggest bust-outs. Computed once per snapshot run, from every show a
// source has for one artist.
//
// ── The gap math is lib/songIndex.js's, ported ────────────────────────
//
// buildSongIndex (5.3.0's song pages) already defines how this app counts
// a song: a song played twice in one show (a sandwich, a reprise) is one
// show played, gaps are measured in shows over the artist's own
// chronological timeline, the current gap is (total shows - 1) - the index
// of the last show it was played at, and a gap between two performances is
// the number of shows strictly between them. This module uses exactly those
// rules so a "current gap" means the same thing on a public band page as
// on a signed-in user's own song page.
//
// It cannot import lib/songIndex.js: that is an ES module with `@/`
// imports, and one of them (lib/wishlist.js) pulls in the Firebase client
// SDK. So the arithmetic exists twice, the same way bandSetlistMergeRule.js
// mirrors lib/bandSetlistMerge.js, and lib/__tests__/artistSnapshotStatsParity.test.js
// runs both over the same shows and fails on any disagreement.
//
// Gaps are therefore "shows since": 0 means it was played at the most
// recent show. phish.net counts a song played at the last show as a gap of
// 1; the pages label the number "shows since last played" so the two
// conventions can't be confused.
//
// ── One deliberate difference: gaps between two performances ──────────
//
// songIndex's longest gap is the shows strictly between two performances.
// Here it counts the show the song came back at too, which is how
// phish.net and the Songfish sites print a bust-out ("the first Fuck Your
// Face since April 29, 1987 (1,426 shows)"), and those are the numbers a
// fan checks a public page against. So longestGap and averageGap here are
// songIndex's plus one, and the parity test pins exactly that. It is also
// the current gap a song had going into its bust-out show, plus that show.
//
// Input shows, from publicArtistSources.js, already normalized:
//   { id, date: 'YYYY-MM-DD', order, venue, city, state, country, url,
//     songs: [{ key, slug, name, original, originalArtist }] }
//
// `original` is true, false or null (the source doesn't say). It comes out
// as `isOriginal`, and a null song is left out of both gap lists and the
// bust-outs rather than guessed into one.

const RECENT_SHOWS = 10;
const MOST_PLAYED = 25;
const GAP_LEADERS = 10;
const GAP_LEADER_MIN_PLAYS = 5;
const BUST_OUTS = 10;
// A song back after fewer shows than this is a rotation gap, not a
// bust-out. Below every native-source band's top ten by far; it keeps a
// band whose own songs barely exist on setlist.fm (Dead & Company: one
// eight-show jam) from listing those. BUST_OUT_MIN_GAP is lib/songFacts.js's.
const { BUST_OUT_MIN_GAP, isSongTitle } = require('../../../lib/songFacts');
// A long-running band's longest current gaps are its retired songs
// (Umphrey's McGee's were all last played in 1998-99), so the "overdue"
// lists take only songs played in the last RETIRED_YEARS, and the rest go
// to "not played in 5+ years". Counted back from the band's most recent
// show, not today: the Grateful Dead's overdue songs are the ones in
// rotation before 1995, not none at all.
const RETIRED_YEARS = 5;

// Setlist entries the archives list as songs that aren't: an unnamed jam, a
// solo, Drums and Space, a placeholder for a song nobody identified.
// They keep their song pages and their place in "most played", but a gap
// list led by "Jam" says nothing, so they're left out of the gap lists and
// the bust-outs. Whole titles only: Big Ball Jam, Spanish Jam and
// Interlude I are songs.
// The list itself is lib/songFacts.js's, shared with "new for you".
const isSong = (s) => isSongTitle(s.name);
const RECENT_PERFORMANCES = 10;

// A song page for a song played fewer times than this is thin: it still
// exists and is linked from the band's song index, but it carries
// `noindex, follow`, stays out of the sitemaps and out of every song's
// related songs (publicArtistPages.js, sitemap.js). The one place this
// threshold lives.
const SEO_MIN_PLAYS_FOR_INDEX = 3;
// Related songs per song page: the indexable songs most often played at
// the same shows (relatedSongs below).
const RELATED_SONGS = 6;
const isIndexable = (s) => s.timesPlayed >= SEO_MIN_PLAYS_FOR_INDEX;

/**
 * Each song's related songs, as slugs: the indexable songs (not itself,
 * not a non-song like Jam) played at the most of the same shows, scored by
 * cosine similarity, shared shows / sqrt(plays of each). A raw count would
 * give every song the same handful of staples; this favors songs that turn
 * up with this one in particular. Ties go to more shared shows, then name.
 * Fewer than RELATED_SONGS when the song shared shows with fewer
 * candidates; the page tops the list up from the A–Z list.
 *
 * @param {string[][]} showKeys  each show's distinct song keys
 * @param {object[]} songs       built songs (key, slug, name, timesPlayed)
 */
function relatedSongs(showKeys, songs) {
  const byKey = new Map(songs.map((s) => [s.key, s]));
  const candidate = (key) => { const s = byKey.get(key); return !!s && isIndexable(s) && isSong(s); };
  const shared = new Map(); // key -> Map(other key -> shows together)
  for (const keys of showKeys) {
    const targets = keys.filter(candidate);
    if (!targets.length) continue;
    for (const a of keys) {
      if (!byKey.has(a)) continue;
      let row = shared.get(a);
      if (!row) { row = new Map(); shared.set(a, row); }
      for (const b of targets) if (b !== a) row.set(b, (row.get(b) || 0) + 1);
    }
  }
  const out = new Map();
  for (const song of songs) {
    const row = shared.get(song.key) || new Map();
    const ranked = [...row].map(([key, together]) => {
      const other = byKey.get(key);
      return { other, together, score: together / Math.sqrt(song.timesPlayed * other.timesPlayed) };
    }).sort((x, y) => y.score - x.score || y.together - x.together || x.other.name.localeCompare(y.other.name) || x.other.slug.localeCompare(y.other.slug));
    out.set(song.key, ranked.slice(0, RELATED_SONGS).map((r) => r.other.slug));
  }
  return out;
}

function chronological(shows) {
  return shows.slice().sort((a, b) =>
    a.date.localeCompare(b.date)
    || (a.order || 0) - (b.order || 0)
    || String(a.id).localeCompare(String(b.id)));
}

function showRef(show) {
  return {
    date: show.date,
    venue: show.venue || '',
    city: [show.city, show.state || show.country].filter(Boolean).join(', '),
    url: show.url || '',
  };
}

// Lowercase, hyphenated, [a-z0-9-] only. Source slugs (Songfish, phish.net)
// already look like this; the pass is for the odd one that doesn't and for
// titles with no source slug at all.
function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// One slug per song, unique within the artist. Assigned in a fixed order
// (first played, then source key) so a collision always resolves the same
// way on every run: the older song keeps the plain slug.
function assignSlugs(songs) {
  const taken = new Set();
  const ordered = songs.slice().sort((a, b) =>
    a.firstIndex - b.firstIndex || String(a.key).localeCompare(String(b.key)));
  for (const song of ordered) {
    const base = slugify(song.sourceSlug) || slugify(song.name) || slugify(song.key) || 'song';
    let slug = base;
    for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
    taken.add(slug);
    song.slug = slug;
  }
}

/**
 * @param {object[]} shows  normalized shows (any order)
 * @returns {{ band: object, songs: object[] }}
 */
function buildArtistStats(shows) {
  const timeline = chronological(shows.filter((s) => s && s.date));
  const total = timeline.length;

  // ── Every song, the distinct shows it was played at, in order ─────────
  const byKey = new Map();
  const showKeys = [];
  timeline.forEach((show, index) => {
    const seenThisShow = new Set();
    showKeys.push(seenThisShow);
    for (const song of show.songs || []) {
      if (!song || !song.key || !song.name) continue;
      if (seenThisShow.has(song.key)) continue; // a sandwich is one show played
      seenThisShow.add(song.key);
      if (!byKey.has(song.key)) {
        byKey.set(song.key, {
          key: song.key,
          name: song.name,
          sourceSlug: song.slug || '',
          original: typeof song.original === 'boolean' ? song.original : null,
          originalArtist: song.originalArtist || '',
          sourceUrl: song.sourceUrl || '',
          indices: [],
        });
      }
      byKey.get(song.key).indices.push(index);
    }
  });

  const songs = [...byKey.values()].map((agg) => {
    const { indices } = agg;
    const first = indices[0];
    const last = indices[indices.length - 1];

    // The first of equal longest gaps wins, as in songIndex. A gap counts
    // the show the song came back at (see the header).
    let longestGap = null;
    let longestAt = -1;
    let gapSum = 0;
    for (let i = 0; i < indices.length - 1; i++) {
      const gap = indices[i + 1] - indices[i];
      gapSum += gap;
      if (longestGap === null || gap > longestGap) { longestGap = gap; longestAt = i; }
    }

    return {
      key: agg.key,
      name: agg.name,
      sourceSlug: agg.sourceSlug,
      firstIndex: first,
      timesPlayed: indices.length,
      firstPlayed: showRef(timeline[first]),
      lastPlayed: showRef(timeline[last]),
      currentGap: (total - 1) - last,
      // Only defined between two performances, like longestGap in songIndex.
      averageGap: indices.length > 1 ? Math.round((gapSum / (indices.length - 1)) * 10) / 10 : null,
      longestGap,
      // The last show before the longest gap, and the show it came back at.
      gapStart: longestAt < 0 ? null : showRef(timeline[indices[longestAt]]),
      gapEnd: longestAt < 0 ? null : showRef(timeline[indices[longestAt + 1]]),
      recentPerformances: indices.slice(-RECENT_PERFORMANCES).reverse().map((i) => showRef(timeline[i])),
      isOriginal: agg.original,
      originalArtist: agg.original === false ? agg.originalArtist : '',
      sourceUrl: agg.sourceUrl,
    };
  });

  assignSlugs(songs);
  songs.forEach((s) => { delete s.firstIndex; delete s.sourceSlug; });
  const related = relatedSongs(showKeys.map((set) => [...set]), songs);
  songs.forEach((s) => { s.related = related.get(s.key) || []; });

  const byPlays = (a, b) => b.timesPlayed - a.timesPlayed || a.name.localeCompare(b.name);
  const summary = (s) => ({ slug: s.slug, name: s.name, isOriginal: s.isOriginal, timesPlayed: s.timesPlayed, currentGap: s.currentGap, lastPlayed: s.lastPlayed.date });
  const gapLeaders = (list) => list
    .filter((s) => s.timesPlayed >= GAP_LEADER_MIN_PLAYS && isSong(s))
    .sort((a, b) => b.currentGap - a.currentGap || byPlays(a, b))
    .slice(0, GAP_LEADERS)
    .map(summary);
  // YYYY-MM-DD, RETIRED_YEARS before the last show: played on or after it
  // is in rotation. ('' with no shows, so everything is.)
  const lastDate = total ? timeline[total - 1].date : '';
  const cutoff = lastDate ? `${String(Number(lastDate.slice(0, 4)) - RETIRED_YEARS).padStart(4, '0')}${lastDate.slice(4)}` : '';
  const inRotation = (s) => s.lastPlayed.date >= cutoff;
  const originals = songs.filter((s) => s.isOriginal === true);

  const band = {
    totalShows: total,
    firstShow: total ? showRef(timeline[0]) : null,
    lastShow: total ? showRef(timeline[total - 1]) : null,
    recentShows: timeline.slice(-RECENT_SHOWS).reverse().map(showRef),
    songCount: songs.length,
    mostPlayed: songs.slice().sort(byPlays).slice(0, MOST_PLAYED).map(summary),
    // Originals and covers together. The pages no longer show it; it stays
    // for anything still reading the version 1 snapshot.
    gapLeaders: gapLeaders(songs),
    // Longest current gaps with retired songs in. The pages show the
    // overdue lists below instead; these stay for older readers of the
    // JSON, like gapLeaders.
    originalGapLeaders: gapLeaders(originals),
    coverGapLeaders: gapLeaders(songs.filter((s) => s.isOriginal === false)),
    // The most overdue: longest current gaps among songs played in the
    // last RETIRED_YEARS.
    overdueOriginals: gapLeaders(originals.filter(inRotation)),
    overdueCovers: gapLeaders(songs.filter((s) => s.isOriginal === false && inRotation(s))),
    // Originals played at least GAP_LEADER_MIN_PLAYS times and not in the
    // last RETIRED_YEARS, longest ago first.
    notPlayedSince: originals
      .filter((s) => s.timesPlayed >= GAP_LEADER_MIN_PLAYS && isSong(s) && !inRotation(s))
      .sort((a, b) => a.lastPlayed.date.localeCompare(b.lastPlayed.date) || byPlays(a, b))
      .slice(0, GAP_LEADERS)
      .map(summary),
    // The longest gaps ever between two performances of an original: the
    // biggest bust-outs. Only meaningful over a band's whole history;
    // publicArtistSnapshot.js drops it for a partial one.
    bustOuts: songs
      .filter((s) => s.isOriginal === true && s.longestGap >= BUST_OUT_MIN_GAP && isSong(s))
      .sort((a, b) => b.longestGap - a.longestGap
        || b.gapEnd.date.localeCompare(a.gapEnd.date)
        || a.name.localeCompare(b.name))
      .slice(0, BUST_OUTS)
      .map((s) => ({ slug: s.slug, name: s.name, timesPlayed: s.timesPlayed, longestGap: s.longestGap, gapStart: s.gapStart, gapEnd: s.gapEnd })),
  };

  songs.sort((a, b) => a.slug.localeCompare(b.slug));
  return { band, songs };
}

/**
 * Every show with its setlist, for the "Songs I've heard" tool
 * (heardRecord.js, /api/artist-shows): the per-show half of the snapshot,
 * which the band pages only ever needed as aggregates.
 *
 * Compact on purpose (Umphrey's is ~3,000 shows and ~48,000 performances):
 * each song, venue and tour is listed once and referred to by index, show
 * URLs drop their common prefix, and a performance is [song index, gap].
 *
 *   songs:   [{ slug, name, isOriginal, originalArtist, timesPlayed }]
 *   venues:  [[name, city]]
 *   tours:   [name]
 *   urlBase: 'https://elgoose.net/setlists/'
 *   shows:   [{ id, date, venue, tour, url, sets }]   oldest first
 *            venue and tour are indexes (tour -1 for none), url is
 *            relative to urlBase, sets is [[label, [[song, gap], ...]], ...]
 *
 * `gap` uses the same timeline and the same convention as longestGap
 * above: the shows since the song's previous performance, counting the
 * show it came back at, so a performance with gap >= BUST_OUT_MIN_GAP is a
 * bust-out by the band page's own rule. null is the first performance the
 * archive knows of (a debut); 0 is the song again later in the same show
 * (a reprise or a sandwich), which counts as one show played.
 *
 * Shows with no known setlist are listed too, with no sets: someone may
 * have been there, and they count in every gap.
 */
function buildShowList(shows, songs) {
  const timeline = chronological(shows.filter((s) => s && s.date));
  const indexOf = new Map(songs.map((s, i) => [s.key, i]));
  const lastSeen = new Map();
  const venues = [];
  const venueIndex = new Map();
  const tours = [];
  const tourIndex = new Map();
  const intern = (list, index, key, value) => {
    if (!index.has(key)) { index.set(key, list.length); list.push(value); }
    return index.get(key);
  };

  const urls = timeline.map((s) => s.url || '');
  const urlBase = commonPrefix(urls.filter(Boolean)).replace(/[^/]*$/, '');

  const list = timeline.map((show, index) => {
    const sets = [];
    for (const song of show.songs || []) {
      if (!song || !song.key || !indexOf.has(song.key)) continue;
      const last = lastSeen.get(song.key);
      const gap = last === undefined ? null : index - last;
      lastSeen.set(song.key, index);
      const label = song.set || 'Set I';
      if (!sets.length || sets[sets.length - 1][0] !== label) sets.push([label, []]);
      sets[sets.length - 1][1].push([indexOf.get(song.key), gap]);
    }
    const city = [show.city, show.state || show.country].filter(Boolean).join(', ');
    const venue = intern(venues, venueIndex, `${show.venue}|${city}`, [show.venue || '', city]);
    const tour = show.tour ? intern(tours, tourIndex, show.tour, show.tour) : -1;
    const url = urls[index].startsWith(urlBase) ? urls[index].slice(urlBase.length) : urls[index];
    return { id: String(show.id), date: show.date, venue, tour, url, sets };
  });

  return {
    songs: songs.map((s) => ({ slug: s.slug, name: s.name, isOriginal: s.isOriginal, originalArtist: s.originalArtist, timesPlayed: s.timesPlayed })),
    venues,
    tours,
    urlBase,
    shows: list,
  };
}

function commonPrefix(values) {
  if (!values.length) return '';
  let prefix = values[0];
  for (const v of values) {
    let i = 0;
    while (i < prefix.length && prefix[i] === v[i]) i++;
    prefix = prefix.slice(0, i);
  }
  return prefix;
}

module.exports = { buildArtistStats, buildShowList, slugify, isSong, isIndexable, GAP_LEADER_MIN_PLAYS, BUST_OUT_MIN_GAP, RETIRED_YEARS, SEO_MIN_PLAYS_FOR_INDEX, RELATED_SONGS };
