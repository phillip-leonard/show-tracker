// lib/exportData.js — a person's own data as files they can keep (5.60.74,
// Stage 2 C-1): shows.csv, songs.csv and everything.json.
//
// Pure: netlify/functions/export-my-data.js reads the documents, and this
// turns them into text. CommonJS, required by the function.
//
// Every field is picked by name. A field added to a document later is left
// out until someone decides it belongs here, so another person's name or a
// push token can't reach a file by accident.
//
// ── What a setlist source allows ──────────────────────────────────────
// setlist.fm and phish.net don't let us store or redistribute their
// setlists (docs/setlistfm-compliance.md). For those shows the files hold
// the songs the person rated, wrote about or added, which are their own
// record, and the link to the setlist. A setlist typed by the person, or
// from a source that permits it (El Goose, the Internet Archive), is whole.
// A source this file doesn't know is treated as one that doesn't permit it.

const { toIsoDate } = require('./showDate');
const { groupSongsBySet } = require('./setGroups');
const { SETLIST_SOURCES, sourceLabel } = require('./setlistSources');

const EXPORT_FILES = ['shows.csv', 'songs.csv', 'everything.json'];
const NOT_STORABLE = new Set(['setlistfm', 'phishnet']);
const SETLISTFM_HOME = 'https://www.setlist.fm/';

const text = (v) => (v == null ? '' : String(v).trim());
const number = (v) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null);

/** A Firestore Timestamp, Date, ISO string or milliseconds as ISO, or null. */
function moment(v) {
  if (v == null || v === '') return null;
  const d = typeof v.toDate === 'function' ? v.toDate() : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** The object without its empty entries, so the JSON has no rows of nulls. */
function filled(obj) {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== null && v !== undefined && v !== ''
    && !(Array.isArray(v) && !v.length)));
}

// ── CSV ───────────────────────────────────────────────────────────────

/**
 * One cell. A cell that starts with = + - @, a tab or a carriage return
 * would run as a formula in Excel or Sheets, so it gets a leading
 * apostrophe, which both show as text. The import takes it off again
 * (lib/importSheet.js `cell`). A number is written as it is.
 */
function csvCell(value) {
  if (typeof value === 'number') return String(value);
  let s = value == null ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r\t]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Rows as CSV text with a UTF-8 byte order mark, so Excel reads accents. */
function toCsv(headers, rows) {
  return `\uFEFF${[headers, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n')}\r\n`;
}

// ── Setlists ──────────────────────────────────────────────────────────

/** 'setlistfm', a band source's id, or null for a setlist the person typed. */
function setlistSourceId(show) {
  return show.setlistSource || (show.setlistfmId ? 'setlistfm' : null);
}

function mayExportWhole(show) {
  const id = setlistSourceId(show);
  if (!id) return true;
  if (NOT_STORABLE.has(id)) return false;
  return id === 'archive' || !!SETLIST_SOURCES[id];
}

/** Where the setlist can be read, as the app links it. */
function sourceLink(show) {
  const id = setlistSourceId(show);
  if (id === 'setlistfm') {
    return /^https:\/\/(www\.)?setlist\.fm\//.test(show.setlistfmUrl || '') ? show.setlistfmUrl : SETLISTFM_HOME;
  }
  if (!id) return '';
  if (/^https:\/\//.test(show.sourcePermalink || '')) return show.sourcePermalink;
  return id === 'archive' && show.sourceShowId ? `https://archive.org/details/${encodeURIComponent(show.sourceShowId)}` : '';
}

const isTheirs = (song) => number(song.rating) !== null || !!text(song.comment) || song.manuallyAdded === true;

/** { songs, leftOut }: position is the song's place in the whole setlist. */
function exportSongs(show) {
  const whole = mayExportWhole(show);
  const all = groupSongsBySet((show.setlist || []).filter((s) => s && text(s.name)))
    .flatMap(({ label, songs }) => songs.map((song) => ({ set: label, song })));
  const songs = all
    .map(({ set, song }, i) => ({ set, position: i + 1, song }))
    .filter(({ song }) => whole || isTheirs(song))
    .map(({ set, position, song }) => ({
      set, position, song: text(song.name), rating: number(song.rating), note: text(song.comment),
      addedByYou: song.manuallyAdded === true || null,
    }));
  return { songs, leftOut: all.length - songs.length };
}

// ── Shows ─────────────────────────────────────────────────────────────

/** Every show, oldest first. `festivalNames`: attendance id → name. */
function exportShows(shows, festivalNames = {}) {
  const day = (show) => toIsoDate(show.date) || '';
  return [...(shows || [])].sort((a, b) => (day(a) < day(b) ? -1 : day(a) > day(b) ? 1 : 0)).map((show) => {
    const id = setlistSourceId(show);
    const { songs, leftOut } = exportSongs(show);
    return {
      date: toIsoDate(show.date) || text(show.date),
      band: text(show.artist),
      venue: text(show.venue),
      city: text(show.city),
      state: text(show.state),
      country: text(show.country),
      tour: text(show.tour),
      festival: text(festivalNames[show.festivalId]),
      rating: number(show.rating),
      venueRating: number(show.venueRating),
      note: text(show.comment),
      setlistSource: id ? sourceLabel(id) : (songs.length ? 'You' : ''),
      sourceLink: sourceLink(show),
      addedAt: moment(show.createdAt),
      songs,
      songsNotIncluded: leftOut,
    };
  });
}

// Headers the import recognizes (lib/importSheet.js HEADER_PATTERNS). Tour
// comes before Festival: both match its "tour" column and the first wins.
const SHOW_HEADERS = ['Date', 'Band', 'Venue', 'City', 'State', 'Country', 'Tour', 'Festival', 'Rating',
  'Venue rating', 'Notes', 'Setlist source', 'Source link'];
const SONG_HEADERS = ['Show date', 'Band', 'Set', 'Position', 'Song', 'Your rating', 'Your note'];

function showsCsv(shows) {
  return toCsv(SHOW_HEADERS, shows.map((s) => [s.date, s.band, s.venue, s.city, s.state, s.country, s.tour, s.festival,
    s.rating, s.venueRating, s.note, s.setlistSource, s.sourceLink]));
}

function songsCsv(shows) {
  return toCsv(SONG_HEADERS, shows.flatMap((s) => s.songs.map((x) => [s.date, s.band, x.set, x.position, x.song, x.rating, x.note])));
}

// ── Everything else ───────────────────────────────────────────────────

/**
 * everything.json. `data` is what the function read; each list is the
 * person's own documents. Not indented: spaces nearly double the size.
 */
function everythingJson(shows, data = {}, { now = new Date() } = {}) {
  const p = data.profile || {};
  const list = (items, pick) => (items || []).map(pick).map(filled);
  const home = data.alertSettings || {};
  return JSON.stringify({
    about: 'Your data from MySetlists (https://mysetlists.net). Ratings are out of 10.',
    exportedAt: now.toISOString(),
    setlists: 'For shows from setlist.fm and phish.net, only the songs you rated, wrote about or added are here, with a link to the setlist. songsNotIncluded says how many songs were left out.',
    profile: filled({
      name: text(p.displayName),
      handle: text(p.handle),
      email: text(data.email),
      photoUrl: text(p.photoURL),
      memberSince: moment(p.createdAt),
    }),
    settings: {
      publicProfile: p.publicProfile === true,
      showActivityToFriends: p.shareActivity !== false,
      showOnLeaderboard: p.showOnLeaderboard !== false,
      allEmailsOff: p.emailOptOut === true,
      announcementEmailsOff: p.announcementsOptOut === true,
      alerts: p.notificationPrefs || {},
      ...filled({ homeCity: text(home.homeLocation && home.homeLocation.label), alertRadiusMiles: number(home.alertRadiusMiles), timeZone: text(home.timezone) }),
    },
    shows: shows.map((s) => ({ ...filled(s), songs: s.songs.map(filled) })),
    upcomingShows: list(data.upcoming, (u) => ({
      date: toIsoDate(u.date) || text(u.date), time: text(u.time), band: text(u.artist), venue: text(u.venue), city: text(u.city),
      note: text(u.notes), ticketUrl: text(u.ticketUrl), addedAt: moment(u.createdAt),
    })),
    festivals: list(data.festivals, (f) => ({
      name: text(f.name), startDate: text(f.startDate), endDate: text(f.endDate), location: text(f.location),
      rating: number(f.rating), note: text(f.notes), yourLineup: (f.myLineup || []).map((x) => text(x && x.name ? x.name : x)).filter(Boolean),
    })),
    followedBands: list(p.favoriteArtists, (b) => (typeof b === 'string' ? { name: b } : { name: text(b && b.name), followedAt: moment(b && b.addedAt) })),
    songWishlist: list(data.wishlists, (w) => ({
      band: text(w.artistName),
      songs: Object.values(w.songs || {}).map((s) => filled({ song: text(s && s.title), addedAt: moment(s && s.addedAt) })),
    })),
    bucketList: list(data.bucketList, (b) => ({
      band: text(b.artist), venue: text(b.venue), city: text(b.city), state: text(b.state), date: text(b.date), ticketUrl: text(b.ticketUrl), addedAt: moment(b.addedAt),
    })),
    bucketListVenues: list(data.bucketListVenues, (v) => ({
      venue: text(v.venueName), city: text(v.venueCity), state: text(v.venueState), addedAt: moment(v.addedAt),
    })),
    favoriteTours: list(Object.values((data.favoriteTours && data.favoriteTours.tours) || {}), (t) => ({
      tour: text(t && t.tourName), band: text(t && t.artistName), addedAt: moment(t && t.addedAt),
    })),
    venueReviews: list(data.venueRatings, (v) => ({
      venue: text(v.venueDisplayName || v.venueName), city: text(v.venueCityDisplay || v.venueCity),
      starsOutOf5: number(v.overallRating), review: text(v.review), updatedAt: moment(v.updatedAt),
      details: Object.fromEntries(['soundQuality', 'sightlines', 'atmosphere', 'accessibility', 'foodDrinks']
        .map((k) => [k, number(v.subRatings && v.subRatings[k])]).filter(([, n]) => n !== null)),
    })),
    yourComments: list([...(data.showComments || []), ...(data.meetupComments || [])], (c) => ({
      text: text(c.text), band: text(c.artist), venue: text(c.venue), date: text(c.date), writtenAt: moment(c.createdAt),
    })),
    yourPhotos: list([...(data.showPhotos || []), ...(data.venuePhotos || [])], (x) => ({
      url: text(x.url), caption: text(x.caption), band: text(x.artist), venue: text(x.venue || x.venueName), date: text(x.date), addedAt: moment(x.createdAt),
    })),
    savedSearches: list(data.savedSearches, (s) => {
      // A search by friend holds that friend's id, which is theirs.
      const { friendUid: _friend, ...filters } = s.filters || {};
      return { name: text(s.name), filters: filled(filters) };
    }),
  });
}

module.exports = {
  EXPORT_FILES, SHOW_HEADERS, SONG_HEADERS, csvCell, toCsv, mayExportWhole, exportShows, showsCsv, songsCsv, everythingJson,
};
