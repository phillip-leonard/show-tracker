/**
 * venueLookup — one venue's address, place on the map and visiting details
 * from Ticketmaster (5.60.77). Server only; netlify/functions/venue-info.js
 * keeps the answer.
 *
 * Only a venue in the same city (and state and country, where both are
 * known) with the same name counts. Ticketmaster lists rooms and parking
 * lots as venues of their own, so a name that merely contains this one is
 * taken only when it's the single one in town. Anything else is null, never
 * the nearest guess.
 *
 * Resolves { venue } (null for "Ticketmaster doesn't list it"), or null when
 * Ticketmaster couldn't be asked.
 */

const { httpsGetJson } = require('./ticketmasterEvents');
const { normalizeCity, haversineMiles } = require('./onsaleAlerts');
const { countryCode } = require('../../../lib/countryCode');

const MAX_TEXT = 1200;

/** Plain text: tags out, entities back, blank lines kept to one. */
function plain(value, max = MAX_TEXT) {
  if (typeof value !== 'string') return null;
  const text = value
    .replace(/<\s*(br|\/p|\/li|\/div)\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&quot;/gi, '"').replace(/&#0?39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
    .replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!text) return null;
  return text.length > max ? `${text.slice(0, max).replace(/\s+\S*$/, '')}…` : text;
}

const nameKey = (v) => String(v || '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/&/g, ' and ').replace(/theatre/g, 'theater')
  .replace(/[^a-z0-9]+/g, ' ').replace(/^the /, '').trim();

const coordinate = (v, limit) => {
  const n = Number.parseFloat(v);
  return Number.isFinite(n) && n !== 0 && Math.abs(n) <= limit ? n : null;
};

const webUrl = (v) => (typeof v === 'string' && /^https?:\/\//i.test(v) ? v : null);

/**
 * The records that could be this venue: { list }, or { list: [], reason }
 * with 'not_found' or 'ambiguous'. Several in the list share its name, city,
 * state and country.
 */
function candidates(rows, { name, city, state, country }) {
  const wanted = nameKey(name);
  const cc = countryCode(country);
  const here = (rows || []).filter((v) => {
    if (!v || normalizeCity(v.city?.name) !== normalizeCity(city)) return false;
    const st = String(v.state?.stateCode || '').toUpperCase();
    const stName = String(v.state?.name || '').toUpperCase();
    const asked = String(state || '').trim().toUpperCase();
    if (asked && st && asked !== st && asked !== stName) return false;
    return !(cc && v.country?.countryCode && v.country.countryCode !== cc);
  });
  const states = (list) => new Set(list.map((v) => `${v.state?.stateCode || ''}|${v.country?.countryCode || ''}`)).size;
  const same = here.filter((v) => nameKey(v.name) === wanted);
  if (same.length) return states(same) === 1 ? { list: same } : { list: [], reason: 'ambiguous' };
  const near = wanted.length < 5 ? [] : here.filter((v) => {
    const k = nameKey(v.name);
    return k.length >= 5 && !/\b(parking|lot|garage|vip|lounge|suites?|club)\b/.test(k)
      && (` ${k} `.includes(` ${wanted} `) || ` ${wanted} `.includes(` ${k} `));
  });
  if (near.length === 1) return { list: near };
  return { list: [], reason: near.length ? 'ambiguous' : 'not_found' };
}

// Several records can share a name; the one with a street address is the
// building, and the busiest of those is the one in use.
const best = (list) => [...list].sort((a, b) => (
  (b.address?.line1 ? 1 : 0) - (a.address?.line1 ? 1 : 0)
  || (b.upcomingEvents?._total || 0) - (a.upcomingEvents?._total || 0)))[0] || null;

const pickVenue = (rows, asked) => best(candidates(rows, asked).list);

const STREET = { street: 'st', avenue: 'ave', boulevard: 'blvd', road: 'rd', drive: 'dr', highway: 'hwy', parkway: 'pkwy' };
const street = (v) => nameKey(v.address?.line1).split(' ').map((w) => STREET[w] || w).join(' ');
const point = (v) => {
  const lat = coordinate(v.location?.latitude, 90);
  const lng = coordinate(v.location?.longitude, 180);
  return lat != null && lng != null ? { lat, lng } : null;
};
const SAME_BUILDING_MILES = 0.5;

/** Nothing about where these two records are says they're different buildings. */
function sameBuilding(a, b) {
  const [sa, sb] = [street(a), street(b)];
  if (sa && sa === sb) return true;
  const [pa, pb] = [point(a), point(b)];
  if (pa && pb) return haversineMiles(pa, pb) <= SAME_BUILDING_MILES;
  return !sa || !sb;
}

function mapVenue(v) {
  const lat = coordinate(v.location?.latitude, 90);
  const lng = coordinate(v.location?.longitude, 180);
  const box = v.boxOfficeInfo || {};
  return {
    name: plain(v.name, 200),
    address: [v.address?.line1, v.address?.line2].map((l) => plain(l, 200)).filter(Boolean).join(', ') || null,
    city: plain(v.city?.name, 120),
    state: plain(v.state?.stateCode, 20),
    postalCode: plain(v.postalCode, 20),
    country: plain(v.country?.countryCode, 2),
    lat: lat != null && lng != null ? lat : null,
    lng: lat != null && lng != null ? lng : null,
    boxOfficePhone: plain(box.phoneNumberDetail, 300),
    boxOfficeHours: plain(box.openHoursDetail),
    willCall: plain(box.willCallDetail),
    parking: plain(v.parkingDetail),
    accessibility: plain(v.accessibleSeatingDetail),
    rules: plain(v.generalInfo?.generalRule),
    ageRule: plain(v.generalInfo?.childRule),
    url: webUrl(v.url),
  };
}

async function searchVenues({ name, country }, { apiKey, get, stateCode = null }) {
  const params = new URLSearchParams({ keyword: name, apikey: apiKey, size: '50' });
  const cc = countryCode(country);
  if (cc) params.set('countryCode', cc);
  if (stateCode) params.set('stateCode', stateCode);
  const { statusCode, body } = await get(`https://app.ticketmaster.com/discovery/v2/venues.json?${params}`);
  if (statusCode !== 200) throw Object.assign(new Error(`venues ${statusCode}`), { statusCode });
  return { rows: body?._embedded?.venues || [], total: body?.page?.totalElements || 0 };
}

async function lookupVenue(asked, { apiKey, get = httpsGetJson } = {}) {
  if (!apiKey) return null;
  try {
    const found = pickVenue((await searchVenues(asked, { apiKey, get })).rows, asked);
    return { venue: found ? mapVenue(found) : null };
  } catch (err) {
    console.warn('[venue-info] lookup failed for', asked.name, err.message);
    return null;
  }
}

/**
 * The state and country a venue is in, for a show saved without them
 * (find-show-states.js, 5.60.86). Stricter than the lookups above, because
 * the state is what's missing: only the exact name counts, and only when
 * every one Ticketmaster has in a city of that name is in one state. More
 * records than one page holds means there could be another, so no answer.
 *
 * Resolves { state, country }, both null for "can't say", or null when
 * Ticketmaster couldn't be asked.
 */
async function lookupVenueState(asked, { apiKey, get = httpsGetJson } = {}) {
  if (!apiKey) return null;
  try {
    const { rows, total } = await searchVenues(asked, { apiKey, get });
    const cc = countryCode(asked.country);
    const same = rows.filter((v) => v && nameKey(v.name) === nameKey(asked.name)
      && normalizeCity(v.city?.name) === normalizeCity(asked.city)
      && !(cc && v.country?.countryCode && v.country.countryCode !== cc));
    const places = new Set(same.map((v) => `${v.state?.stateCode || ''}|${v.country?.countryCode || ''}`));
    const [state, country] = places.size === 1 ? [...places][0].split('|') : ['', ''];
    return total <= rows.length && state && country ? { state, country } : { state: null, country: null };
  } catch (err) {
    console.warn('[find-show-states] lookup failed for', asked.name, err.message);
    return null;
  }
}

/**
 * The venue's Ticketmaster ids, for listing its shows (lib/venueDates.js).
 * One building often has several records and its shows are split between
 * them, so all of them are returned, but only when nothing says they are
 * different buildings: two in different places are 'ambiguous', not a guess.
 *
 * Resolves { ids, reason, name } (no ids: 'not_found' | 'ambiguous'), null
 * when Ticketmaster couldn't be asked, or { quotaUsed: true }.
 */
async function lookupVenueIds(asked, { apiKey, get = httpsGetJson, pause = async () => {} } = {}) {
  if (!apiKey) return null;
  try {
    let { rows, total } = await searchVenues(asked, { apiKey, get });
    let { list, reason } = candidates(rows, asked);
    // A common name can have more records than one page holds.
    if (reason === 'not_found' && total > rows.length && /^[A-Z]{2}$/.test(asked.state || '')) {
      await pause();
      ({ rows } = await searchVenues(asked, { apiKey, get, stateCode: asked.state }));
      ({ list, reason } = candidates(rows, asked));
    }
    list = list.filter((v) => v.id);
    if (!list.length) return { ids: [], reason: reason || 'not_found', name: null };
    if (list.some((a, i) => list.slice(i + 1).some((b) => !sameBuilding(a, b)))) return { ids: [], reason: 'ambiguous', name: null };
    return { ids: list.map((v) => String(v.id)).sort(), reason: null, name: plain(best(list).name, 200) };
  } catch (err) {
    console.warn('[venue-dates] lookup failed for', asked.name, err.message);
    return err.statusCode === 429 ? { quotaUsed: true } : null;
  }
}

module.exports = { lookupVenue, lookupVenueState, lookupVenueIds, pickVenue, mapVenue, plain, nameKey };
