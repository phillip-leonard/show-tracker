/**
 * audit-map-and-jams — the production numbers the show-map and jam-stats
 * audits need. READ ONLY: it reads every user's shows once and writes nothing.
 *
 *   node scripts/audit-map-and-jams.js
 *
 * Prints counts, city names and band names. Never a uid, a person's name,
 * a date or a venue. Credentials come from .env, same as the other scripts.
 *
 * Map: how many shows' cities are found in public/data/cities.json with no
 * guessing. A US or Canadian city with no state counts as found only when
 * one state has a city of that name.
 * Jams: shows and songs with a jam-chart flag, and with a stored gap of 50+.
 */

const fs = require('fs');
const path = require('path');

const ALIASES = { 'new york': 'new york city', manhattan: 'new york city', 'washington dc': 'washington', 'washington d c': 'washington' };
const COUNTRIES = {
  'united states': 'US', 'united states of america': 'US', usa: 'US', us: 'US', 'united kingdom': 'GB', uk: 'GB', england: 'GB', scotland: 'GB', wales: 'GB',
  canada: 'CA', germany: 'DE', france: 'FR', netherlands: 'NL', 'the netherlands': 'NL', ireland: 'IE', spain: 'ES', italy: 'IT', australia: 'AU',
  'new zealand': 'NZ', japan: 'JP', mexico: 'MX', belgium: 'BE', denmark: 'DK', sweden: 'SE', norway: 'NO', switzerland: 'CH', austria: 'AT', portugal: 'PT',
};

function cityKey(city) {
  const s = String(city || '').split(',')[0].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/['’.]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
    .replace(/^st /, 'saint ').replace(/^mt /, 'mount ').replace(/^ft /, 'fort ');
  return ALIASES[s] || s;
}

function buildIndex(rows) {
  const index = new Map();
  for (const [name, region, cc] of rows) {
    const k = cityKey(name);
    if (!index.has(k)) index.set(k, []);
    index.get(k).push({ region, cc });
  }
  return index;
}

/** 'found', 'ambiguous', 'not in the list' or 'no city'. */
function resolve(show, index, regions) {
  if (!String(show.city || '').trim()) return 'no city';
  const inCity = /,\s*([A-Za-z]{2})\s*$/.exec(show.city);
  const state = String(show.state || (inCity && inCity[1]) || '').trim().toUpperCase();
  const country = COUNTRIES[String(show.country || '').trim().toLowerCase()] || null;
  let rows = index.get(cityKey(show.city)) || [];
  if (country) rows = rows.filter((r) => r.cc === country);
  if (regions.has(state)) rows = rows.filter((r) => r.region === state);
  if (!rows.length) return 'not in the list';
  // Two rows in one state (a city and its borough) are one place on a map.
  const places = new Set(rows.map((r) => (r.region ? `${r.cc}|${r.region}` : r)));
  return places.size === 1 ? 'found' : 'ambiguous';
}

function report(shows, cities) {
  const index = buildIndex(cities);
  const regions = new Set(cities.map((c) => c[1]).filter(Boolean));
  const bump = (m, k, n = 1) => m.set(k, (m.get(k) || 0) + n);
  const top = (m, n = 30) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n);
  const outcome = new Map();
  const distinct = new Map();
  const misses = { ambiguous: new Map(), 'not in the list': new Map() };
  const jams = { shows: new Map(), songs: new Map(), bigGaps: new Map(), noFetchDate: 0, fetchedWithinAWeek: 0 };
  let withState = 0;
  for (const s of shows) {
    const r = resolve(s, index, regions);
    bump(outcome, r);
    if (s.state) withState += 1;
    const label = [String(s.city || '').trim(), s.state, s.country].filter(Boolean).join(', ');
    if (label) distinct.set(label.toLowerCase(), r);
    if (misses[r]) bump(misses[r], label);
    const setlist = Array.isArray(s.setlist) ? s.setlist.filter(Boolean) : [];
    const flagged = setlist.filter((x) => x.jamchart).length;
    if (flagged) {
      bump(jams.shows, s.artist); bump(jams.songs, s.artist, flagged);
      const fetched = Date.parse(s.setlistFetchedAt || '');
      if (Number.isNaN(fetched)) jams.noFetchDate += 1;
      else if (fetched - Date.parse(s.date) < 7 * 864e5) jams.fetchedWithinAWeek += 1;
    }
    const gaps = setlist.filter((x) => Number(x.sourceGap) >= 50).length;
    if (gaps) bump(jams.bigGaps, s.artist, gaps);
  }
  const pct = (n, of) => `${((100 * n) / Math.max(1, of)).toFixed(1)}%`;
  const found = outcome.get('found') || 0;
  const cityFound = [...distinct.values()].filter((r) => r === 'found').length;
  return [
    `shows: ${shows.length}; with a state stored: ${withState}`,
    `MAP: shows found ${pct(found, shows.length)} (stop if under 90%); distinct cities found ${pct(cityFound, distinct.size)} of ${distinct.size}`,
    ...[...outcome].map(([k, n]) => `  ${k}: ${n}`),
    'most common ambiguous:', ...top(misses.ambiguous).map(([k, n]) => `  ${n}  ${k}`),
    'most common not in the list:', ...top(misses['not in the list']).map(([k, n]) => `  ${n}  ${k}`),
    'JAMS: shows with a jam-chart version, by band:', ...top(jams.shows).map(([k, n]) => `  ${k}: ${n} shows, ${jams.songs.get(k)} songs`),
    `  last fetched within a week of the show: ${jams.fetchedWithinAWeek}; no fetch date: ${jams.noFetchDate}`,
    'songs with a stored gap of 50+, by band:', ...top(jams.bigGaps).map(([k, n]) => `  ${k}: ${n}`),
  ].join('\n');
}

function loadDotEnv() {
  const file = path.join(__dirname, '..', '.env');
  if (!fs.existsSync(file)) return;
  for (const raw of fs.readFileSync(file, 'utf8').split('\n')) {
    const m = raw.trim().match(/^([^#=\s]+)\s*=\s*(.*)$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].trim().replace(/^(['"])(.*)\1$/, '$2');
  }
}

async function main() {
  loadDotEnv();
  const { getDb } = require('../netlify/functions/lib/firebaseAdmin');
  const snap = await getDb().collectionGroup('shows')
    .select('artist', 'date', 'city', 'state', 'country', 'setlist', 'setlistFetchedAt').get();
  const shows = snap.docs.filter((d) => /^users\/[^/]+\/shows\//.test(d.ref.path)).map((d) => d.data());
  console.log(report(shows, JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'public/data/cities.json'), 'utf8'))));
}

if (require.main === module) main().catch((e) => { console.error(e.message); process.exit(1); });

module.exports = { report, resolve, buildIndex };
