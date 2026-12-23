// lib/songFacts.js
//
// What a night was, song by song: how many songs were new for you, how many
// were bust-outs, how many are jam-chart versions. One definition, for the
// morning-after push (lib/morningAfter.js), the recap card on a show and its
// share image. The native app computes the same in ShowCardFacts.swift;
// fixtures/song-facts/ pins both.
//
// NEW FOR YOU: a song whose first sighting in your own shows of that band is
// this show. A band is matched loosely ("Goose (US)" is Goose, stats/keys.js
// bandKey), titles go through the band's aliases ("SOS" is "Same Old
// Shenanigans", config/song-title-aliases.json), and a song played twice in
// one night is one song. Jams, solos, Drums and Space aren't songs. Your
// first show of a band counts every song.
//
// BUST-OUT: a song that came back after BUST_OUT_MIN_GAP shows or more. Only
// phish.net stores a gap on the show (`sourceGap`), so every other source
// says nothing, which is not the same as none.
//
// Every number that isn't known, or is zero, is null: a caller leaves the
// line out rather than printing a 0 as if it were a fact.
//
// CommonJS, no '@/' imports: the server requires it (CLAUDE.md).

const { bandKey, artistNameKey, normalizeSongTitle, songKey } = require('./stats/keys');
const { buildSongIndex } = require('./songIndex');
const { configBandFor } = require('./publicBands');
const { titleAliasesFor } = require('./bandSetlistMerge');
const { toIsoDate } = require('./showDate');

const BUST_OUT_MIN_GAP = 50;

// Setlist entries that aren't songs: an unnamed jam, a solo, Drums and
// Space, a placeholder. Whole titles only: "Big Ball Jam" is a song.
const NON_SONG = /^(jam|drums|space|unknown|dueling drums|(bass|drum|drums|guitar|keys|keyboard|piano|organ|percussion) solo)$/i;

/** True for a setlist title that is a song. */
function isSongTitle(name) {
  return !NON_SONG.test(String(name == null ? '' : name).trim());
}

const setlistOf = (show) => (Array.isArray(show && show.setlist) ? show.setlist.filter((s) => s && String(s.name || '').trim()) : []);

/** normalized alias → the title it stands for, for one band. */
function aliasMap(artist) {
  const name = configBandFor(artist)?.name || artist;
  const out = new Map();
  for (const [from, to] of Object.entries(titleAliasesFor(artistNameKey(name)) || {})) {
    const f = normalizeSongTitle(from);
    const t = normalizeSongTitle(to);
    if (f && t && f !== t) out.set(f, to);
  }
  return out;
}

/** newForYou(shows) → { showId: count }; a show with nothing new is absent. */
function newForYou(shows) {
  const aliases = new Map();
  const renamed = [];
  for (const show of shows || []) {
    const band = bandKey(show && show.artist);
    if (!band) continue;
    if (!aliases.has(band)) aliases.set(band, aliasMap(show.artist));
    const map = aliases.get(band);
    renamed.push({
      ...show,
      artist: band, // one timeline per band, whatever the spelling
      setlist: setlistOf(show)
        .filter((s) => isSongTitle(s.name))
        .map((s) => ({ ...s, name: map.get(normalizeSongTitle(s.name)) || s.name })),
    });
  }
  const counts = {};
  for (const entry of Object.values(buildSongIndex(renamed))) {
    counts[entry.firstSeen.showId] = (counts[entry.firstSeen.showId] || 0) + 1;
  }
  return counts;
}

const orNull = (n) => (n > 0 ? n : null);

/** Bust-outs at a show, or null. */
function bustoutCount(show) {
  return orNull(setlistOf(show).filter((s) => (Number(s.sourceGap) || 0) >= BUST_OUT_MIN_GAP).length);
}

/** Jam-chart versions at a show, a song counted once, or null. */
function jamchartCount(show) {
  return orNull(new Set(setlistOf(show).filter((s) => s.jamchart).map((s) => songKey(s.name))).size);
}

/** How many times you'd seen the band by the end of this show's day, this one included. */
function timesSeen(show, shows) {
  const band = bandKey(show && show.artist);
  const date = toIsoDate(show && show.date);
  if (!band || !date) return null;
  return orNull((shows || []).filter((s) => {
    const d = toIsoDate(s && s.date);
    return d && d <= date && bandKey(s.artist) === band;
  }).length);
}

/**
 * showRecap(show, shows) → { songs, newForYou, bustouts, jamcharts, timesSeen }
 * Each a positive number, or null when it's zero or not known.
 */
function showRecap(show, shows) {
  return {
    songs: orNull(setlistOf(show).length),
    newForYou: orNull(newForYou(shows)[show.id] || 0),
    bustouts: bustoutCount(show),
    jamcharts: jamchartCount(show),
    timesSeen: timesSeen(show, shows),
  };
}

module.exports = { BUST_OUT_MIN_GAP, NON_SONG, isSongTitle, newForYou, bustoutCount, jamchartCount, timesSeen, showRecap };
