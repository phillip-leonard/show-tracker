// lib/showMap.js
//
// What the show map (app/stats/map) draws from userStats/{uid}.places
// (5.60.78, netlify/functions/lib/showPlaces.js). CommonJS so the tests can
// require it. The native twin is Core/Stats/ShowMap.swift.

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

/** A circle's radius: grows with the square root, so 100 shows isn't 100 times one. */
const circleRadius = (shows) => Math.min(34, 9 + 4 * Math.sqrt(Math.max(1, shows)));

module.exports = { mapYears, placesForYear, groupPlaces, placeLabel, optionLabel, optionFields, circleRadius };
