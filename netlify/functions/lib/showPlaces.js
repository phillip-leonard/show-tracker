/**
 * showPlaces — where a user has seen shows, for their own map (5.60.78).
 *
 * Written into userStats/{uid}.places with the rest of their numbers
 * (lib/userStats.js), so the website and the iPhone app draw the same map
 * and show the same counts. Owner only: publicUserStats never carries it.
 *
 *   { cities: [{ name, state, country, countryName, lat, lng, shows, first,
 *                last, years: { '2024': 2 }, ids: [showId] }],   most shows first
 *     counts: { cities, states, countries },     states are US states
 *     unplaced: [{ venue, city, state, country, reason, options, ids }],
 *     placedShows, unplacedShows }
 *
 * Nothing is guessed. A show is placed only when its city, with its state and
 * country where it has them, is one place in config/map-cities.json
 * (GeoNames). A show saved without a state takes the state of another of the
 * user's shows at the same venue. The rest are listed with why:
 * One entry per venue, so answering "which Springfield?" covers one room.
 *   'no-city'    the show has no city
 *   'ambiguous'  several places have that name; `options` are the ones it
 *                could be, as { state, country, countryName }, biggest first
 *   'unknown'    not in the list
 */

const { toIsoDate, showYear } = require('../../../lib/showDate');
const { venueCountKey } = require('../../../lib/venueCount');
const { countryCode, countryName } = require('../../../lib/countryCode');
const { haversineMiles } = require('./onsaleAlerts');

const ALIASES = { 'new york': 'new york city', nyc: 'new york city', 'washington dc': 'washington', 'washington d c': 'washington' };
const SAME_PLACE_MILES = 15;
const MAX_OPTIONS = 8;

const REGION_NAMES = {
  US: 'Alabama AL,Alaska AK,Arizona AZ,Arkansas AR,California CA,Colorado CO,Connecticut CT,Delaware DE,District of Columbia DC,Florida FL,Georgia GA,Hawaii HI,Idaho ID,Illinois IL,Indiana IN,Iowa IA,Kansas KS,Kentucky KY,Louisiana LA,Maine ME,Maryland MD,Massachusetts MA,Michigan MI,Minnesota MN,Mississippi MS,Missouri MO,Montana MT,Nebraska NE,Nevada NV,New Hampshire NH,New Jersey NJ,New Mexico NM,New York NY,North Carolina NC,North Dakota ND,Ohio OH,Oklahoma OK,Oregon OR,Pennsylvania PA,Rhode Island RI,South Carolina SC,South Dakota SD,Tennessee TN,Texas TX,Utah UT,Vermont VT,Virginia VA,Washington WA,West Virginia WV,Wisconsin WI,Wyoming WY',
  CA: 'Alberta AB,British Columbia BC,Manitoba MB,New Brunswick NB,Newfoundland and Labrador NL,Nova Scotia NS,Ontario ON,Prince Edward Island PE,Quebec QC,Saskatchewan SK,Yukon YT,Northwest Territories NT,Nunavut NU',
};
const REGIONS = new Map(); // 'co' and 'colorado' -> { code: 'CO', cc: 'US' }
Object.entries(REGION_NAMES).forEach(([cc, list]) => list.split(',').forEach((entry) => {
  const code = entry.slice(-2);
  REGIONS.set(code.toLowerCase(), { code, cc });
  REGIONS.set(entry.slice(0, -3).toLowerCase(), { code, cc });
}));

const clean = (v) => String(v == null ? '' : v).trim();
const fold = (v) => clean(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const regionOf = (v) => REGIONS.get(fold(v).replace(/\./g, '')) || null;

function cityKey(city) {
  const s = fold(city).split(',')[0]
    .replace(/['’.]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
    .replace(/^saint /, 'st ').replace(/^mount /, 'mt ').replace(/^fort /, 'ft ');
  return ALIASES[s] || s;
}

/** Map cityKey -> rows, each biggest first as the list is. */
function buildIndex(rows) {
  const index = new Map();
  rows.forEach(([name, region, cc, lat, lng]) => {
    const k = cityKey(name);
    if (!index.has(k)) index.set(k, []);
    index.get(k).push({ name, region, cc, lat, lng });
  });
  return index;
}

let shared = null;
function sharedIndex() {
  // eslint-disable-next-line global-require
  if (!shared) shared = buildIndex(require('../../../config/map-cities.json'));
  return shared;
}

/** A row per place: two records of one city (a town and its centre) are one. */
function distinct(rows) {
  const out = [];
  rows.forEach((r) => {
    if (!out.some((o) => o.cc === r.cc && o.region === r.region && haversineMiles(o, r) < SAME_PLACE_MILES)) out.push(r);
  });
  return out;
}

/** { place } or { reason, options }. */
function resolvePlace({ city, state, country }, index) {
  if (!cityKey(city)) return { reason: 'no-city', options: [] };
  // "Morrison, CO", as a typed or imported city sometimes is.
  const tail = clean(city).includes(',') ? clean(city).split(',').pop() : '';
  const region = regionOf(state) || regionOf(tail);
  const cc = countryCode(country) || (region ? region.cc : countryCode(tail));
  let rows = index.get(cityKey(city)) || [];
  if (cc) rows = rows.filter((r) => r.cc === cc);
  // A state counts only in its own country: "WA" on an Australian show isn't Washington.
  if (region && region.cc === cc) rows = rows.filter((r) => r.region === region.code);
  const places = distinct(rows);
  if (places.length === 1) return { place: places[0] };
  if (!places.length) return { reason: 'unknown', options: [] };
  const sameLabel = (r) => places.filter((o) => o.cc === r.cc && o.region === r.region).length;
  return {
    reason: 'ambiguous',
    // Two towns of one name in one country, with no state to tell them apart, can't be offered.
    options: places.filter((r) => sameLabel(r) === 1).slice(0, MAX_OPTIONS)
      .map((r) => ({ state: r.region || null, country: r.cc, countryName: countryName(r.cc) })),
  };
}

/** Each venue's state, where the user's own shows there agree on one. */
function statesByVenue(shows) {
  const found = new Map();
  shows.forEach((s) => {
    const key = venueCountKey(s);
    const region = regionOf(s.state);
    if (!key || !region) return;
    found.set(key, found.has(key) && found.get(key) !== region.code ? null : region.code);
  });
  return found;
}

/** computePlaces(shows) → the object above. Shows need their ids. */
function computePlaces(shows, index = sharedIndex()) {
  const list = (Array.isArray(shows) ? shows : []).filter((s) => s && typeof s === 'object');
  const venueStates = statesByVenue(list);
  const cities = new Map();
  const unplaced = new Map();
  let placedShows = 0;

  list.forEach((show) => {
    const asked = { city: clean(show.city), state: clean(show.state), country: clean(show.country) };
    if (!asked.state) asked.state = venueStates.get(venueCountKey(show)) || '';
    const { place, reason, options } = resolvePlace(asked, index);
    if (!place) {
      const key = JSON.stringify([venueCountKey(show) || '', cityKey(asked.city), asked.state.toLowerCase(), asked.country.toLowerCase()]);
      if (!unplaced.has(key)) unplaced.set(key, { venue: clean(show.venue) || null, city: asked.city || null, state: asked.state || null, country: asked.country || null, reason, options, ids: [] });
      unplaced.get(key).ids.push(clean(show.id));
      return;
    }
    placedShows += 1;
    const key = `${place.cc}|${place.region}|${place.lat}|${place.lng}`;
    if (!cities.has(key)) {
      cities.set(key, {
        // As the user's shows spell it: "New York", not GeoNames' "New York City".
        name: asked.city.split(',')[0].trim(),
        state: place.region || null,
        country: place.cc,
        countryName: countryName(place.cc) || place.cc,
        lat: place.lat,
        lng: place.lng,
        shows: 0,
        first: null,
        last: null,
        years: {},
        ids: [],
      });
    }
    const c = cities.get(key);
    c.shows += 1;
    c.ids.push(clean(show.id));
    const iso = toIsoDate(show.date);
    if (iso) {
      if (!c.first || iso < c.first) c.first = iso;
      if (!c.last || iso > c.last) c.last = iso;
      const y = showYear(iso);
      c.years[y] = (c.years[y] || 0) + 1;
    }
  });

  const placed = [...cities.values()].sort((a, b) => b.shows - a.shows || a.name.localeCompare(b.name) || String(a.state).localeCompare(String(b.state)));
  const missing = [...unplaced.values()].sort((a, b) => b.ids.length - a.ids.length || String(a.city).localeCompare(String(b.city)) || String(a.venue).localeCompare(String(b.venue)));
  return {
    cities: placed,
    counts: {
      cities: placed.length,
      states: new Set(placed.filter((c) => c.country === 'US' && c.state).map((c) => c.state)).size,
      countries: new Set(placed.map((c) => c.country)).size,
    },
    unplaced: missing,
    placedShows,
    unplacedShows: list.length - placedShows,
  };
}

module.exports = { computePlaces, resolvePlace, buildIndex, sharedIndex, cityKey, regionOf };
