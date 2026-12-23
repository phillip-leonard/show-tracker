// lib/showMap.js
//
// What the show map (app/stats/map) draws from userStats/{uid}.places
// (5.60.78, netlify/functions/lib/showPlaces.js). CommonJS so the tests can
// require it. The native twin is Core/Models/ShowMap.swift.

const { venueCountKey } = require('./venueCount');

/** Every year with a show on the map, newest first. */
function mapYears(places) {
  const years = new Set();
  (places?.cities || []).forEach((c) => Object.keys(c.years || {}).forEach((y) => years.add(y)));
  return [...years].sort().reverse();
}

/** The cities of one year (all of them with no year), and their counts. */
function placesForYear(places, year) {
  const all = places?.cities || [];
  const cities = !year ? all : all
    .filter((c) => c.years?.[year])
    .map((c) => ({ ...c, shows: c.years[year] }))
    .sort((a, b) => b.shows - a.shows || a.name.localeCompare(b.name));
  return {
    cities,
    counts: {
      cities: cities.length,
      states: new Set(cities.filter((c) => c.country === 'US' && c.state).map((c) => c.state)).size,
      countries: new Set(cities.map((c) => c.country)).size,
    },
  };
}

/** [{ country, name, shows, states: [{ state, cities }] }] for the list under the map. */
function groupPlaces(cities) {
  const countries = new Map();
  cities.forEach((c) => {
    if (!countries.has(c.country)) countries.set(c.country, { country: c.country, name: c.countryName, shows: 0, states: new Map() });
    const country = countries.get(c.country);
    country.shows += c.shows;
    const state = c.state || '';
    if (!country.states.has(state)) country.states.set(state, []);
    country.states.get(state).push(c);
  });
  return [...countries.values()]
    .sort((a, b) => b.shows - a.shows || a.name.localeCompare(b.name))
    .map((c) => ({
      ...c,
      states: [...c.states].sort(([a], [b]) => a.localeCompare(b)).map(([state, list]) => ({
        state,
        cities: [...list].sort((a, b) => b.shows - a.shows || a.name.localeCompare(b.name)),
      })),
    }));
}

const placeLabel = (c) => [c.name, c.state, c.country === 'US' ? null : c.countryName].filter(Boolean).join(', ');
const optionLabel = (o) => [o.state, o.country === 'US' && o.state ? null : o.countryName].filter(Boolean).join(', ');

/** What picking "the Springfield in Illinois" saves on those shows. */
const optionFields = (o) => ({ ...(o.state ? { state: o.state } : {}), country: o.countryName });

// ── Picking a place ─────────────────────────────────────────────────────────
// Anything on the map or in the list can be picked: a country, a state or a
// city, and then one venue in it. An id says which, so it survives a new year
// or a recount: 'country|US', 'state|US|CO', 'city|US|CO|Morrison|39.65|-105.19'.

const cityId = (c) => ['city', c.country, c.state || '', c.name, c.lat, c.lng].join('|');
const stateId = (country, state) => `state|${country}|${state}`;
const countryId = (country) => `country|${country}`;

/** { id, type, label, cities, shows, ids } of a picked place, or null when it has no shows here. */
function findPlace(cities, id) {
  const type = String(id || '').split('|')[0];
  const idOf = {
    city: cityId,
    state: (c) => (c.state ? stateId(c.country, c.state) : null),
    country: (c) => countryId(c.country),
  }[type];
  const inside = idOf ? cities.filter((c) => idOf(c) === id) : [];
  if (!inside.length) return null;
  const [c] = inside;
  return {
    id,
    type,
    label: { city: placeLabel(c), state: [c.state, c.country === 'US' ? null : c.countryName].filter(Boolean).join(', '), country: c.countryName }[type],
    cities: inside,
    shows: inside.reduce((n, x) => n + x.shows, 0),
    ids: inside.flatMap((x) => x.ids),
  };
}

/** [{ key, name, city, state, country, shows }]: the venues of these shows, most shows first. */
function venuesOf(shows) {
  const venues = new Map();
  shows.forEach((s) => {
    const key = venueCountKey(s);
    if (!key) return;
    if (!venues.has(key)) venues.set(key, { key, name: s.venue.trim(), city: s.city || '', state: s.state || '', country: s.country || '', shows: 0 });
    const v = venues.get(key);
    v.shows += 1;
    v.state = v.state || s.state || '';
  });
  return [...venues.values()].sort((a, b) => b.shows - a.shows || a.name.localeCompare(b.name));
}

// ── Drawing ─────────────────────────────────────────────────────────────────

/** 0 for one show, 1 for the place with the most: how hot a pin is. */
const heat = (shows, most) => (most > 1 ? Math.log(Math.max(1, shows)) / Math.log(most) : 0);

/** A pin's width: grows with the square root, so 100 shows isn't 100 times one. */
const pinSize = (shows) => Math.round(Math.min(64, 26 + 6 * Math.sqrt(Math.max(1, shows))));

/** Where a point is, in pixels, on a whole-world map at this zoom (Web Mercator, as all three maps are). */
function worldPixel({ lat, lng }, zoom) {
  const size = 256 * 2 ** zoom;
  const sin = Math.min(0.9999, Math.max(-0.9999, Math.sin((lat * Math.PI) / 180)));
  return { x: ((lng + 180) / 360) * size, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size };
}

const NEVER_JOIN_ZOOM = 15;

/**
 * Pins that would overlap at this zoom, joined: [{ lat, lng, shows, pins }],
 * each where its biggest pin is. A pin in `apart` (the picked one) never joins.
 */
function clusterPins(pins, zoom, apart = new Set()) {
  const groups = [];
  [...pins].sort((a, b) => b.shows - a.shows).forEach((pin) => {
    const at = worldPixel(pin, zoom);
    const near = zoom < NEVER_JOIN_ZOOM && !apart.has(pin.id) && groups.find((g) => !g.apart
      && Math.hypot(g.at.x - at.x, g.at.y - at.y) < (pinSize(g.shows) + pinSize(pin.shows)) / 2);
    if (near) { near.shows += pin.shows; near.pins.push(pin); } else groups.push({ at, apart: apart.has(pin.id), lat: pin.lat, lng: pin.lng, shows: pin.shows, pins: [pin] });
  });
  return groups.map(({ lat, lng, shows, pins: joined }) => ({ lat, lng, shows, pins: joined }));
}

/** { south, west, north, east } around these points, with room at the edges, never less than `km` across. */
function boundsOf(points, km = 60) {
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  let [south, north, west, east] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  const mid = (south + north) / 2;
  const least = km / 111;
  const padLat = Math.max((north - south) * 0.12, (least - (north - south)) / 2);
  const padLng = Math.max((east - west) * 0.12, (least / Math.max(0.2, Math.cos((mid * Math.PI) / 180)) - (east - west)) / 2);
  south = Math.max(-80, south - padLat); north = Math.min(82, north + padLat);
  west = Math.max(-180, west - padLng); east = Math.min(180, east + padLng);
  return { south, west, north, east };
}

/** Roughly how far apart two points are. */
function kmBetween(a, b) {
  const x = (b.lng - a.lng) * Math.cos((((a.lat + b.lat) / 2) * Math.PI) / 180);
  return Math.hypot(x, b.lat - a.lat) * 111;
}

module.exports = {
  mapYears, placesForYear, groupPlaces, placeLabel, optionLabel, optionFields,
  cityId, stateId, countryId, findPlace, venuesOf,
  heat, pinSize, clusterPins, boundsOf, kmBetween,
};
