// lib/venueDetails.js
//
// What the venue page says about visiting (5.60.77): the fields a verified
// venue fills in itself, Ticketmaster's, and the map links. CommonJS so the
// tests can require it. The native twin is Core/Venues/VenueDetails.swift.

/** Details only the venue knows. Stored on venues/{key}; the verified owner's. */
const OWNER_DETAILS = [
  { key: 'doorTimes', label: 'Doors', placeholder: 'Usually an hour before the show' },
  { key: 'coatCheck', label: 'Coat check', placeholder: '$5 an item, cash or card' },
  { key: 'bagPolicy', label: 'Bags', placeholder: 'Clear bags up to 12 × 6 × 12 inches' },
  { key: 'agePolicy', label: 'Ages', placeholder: 'All ages unless the show says otherwise' },
  { key: 'parkingInfo', label: 'Parking', placeholder: 'Garage on 5th Street, $20' },
  { key: 'transitInfo', label: 'Getting there', placeholder: 'Two blocks from the Civic Center station' },
  { key: 'foodInfo', label: 'Food and drink', placeholder: 'Full bar, food trucks outside' },
  { key: 'accessInfo', label: 'Accessibility', placeholder: 'Step-free entrance on Mission Street' },
];
const MAX_DETAIL = 500;

const FROM_TICKETMASTER = [
  { key: 'parking', label: 'Parking', owner: 'parkingInfo' },
  { key: 'accessibility', label: 'Accessibility', owner: 'accessInfo' },
  { key: 'ageRule', label: 'Ages', owner: 'agePolicy' },
  { key: 'rules', label: 'Venue rules' },
  { key: 'boxOfficeHours', label: 'Box office hours' },
  { key: 'boxOfficePhone', label: 'Box office phone' },
  { key: 'willCall', label: 'Will call' },
];

const said = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);

/**
 * { venue: [{ label, text }], ticketmaster: [{ label, text }] }.
 * The venue's own words count only once it's verified, and win over
 * Ticketmaster's on the same subject.
 */
function visitDetails(venueDoc, info) {
  const own = venueDoc?.isVerified ? venueDoc : {};
  return {
    venue: OWNER_DETAILS.map(({ key, label }) => ({ label, text: said(own[key]) })).filter((d) => d.text),
    ticketmaster: FROM_TICKETMASTER
      .filter(({ owner }) => !(owner && said(own[owner])))
      .map(({ key, label }) => ({ label, text: said(info?.[key]) }))
      .filter((d) => d.text),
  };
}

/** "18300 W Alameda Pkwy, Morrison, CO 80465", or null with no street. */
function addressLine(venueDoc, info) {
  const own = venueDoc?.isVerified ? said(venueDoc.address) : null;
  if (own) return own;
  if (!said(info?.address)) return null;
  const region = [info.state, info.postalCode].filter(Boolean).join(' ');
  return [info.address, info.city, region].filter(Boolean).join(', ');
}

const maps = (path, params) => `https://www.google.com/maps/${path}/?${new URLSearchParams({ api: '1', ...params })}`;

/** Links out: the venue on a map, directions to it, and what's around it. */
function mapLinks({ name, city, state, address }) {
  const place = [name, address || [city, state].filter(Boolean).join(', ')].filter(Boolean).join(', ');
  return {
    map: maps('search', { query: place }),
    directions: maps('dir', { destination: place }),
    bars: maps('search', { query: `bars near ${place}` }),
    restaurants: maps('search', { query: `restaurants near ${place}` }),
  };
}

/**
 * OpenStreetMap's own embed: about a kilometre across, with a pin. For a
 * city, the whole of it and no pin: that would say the venue is there.
 */
function mapEmbed(lat, lng, { city = false } = {}) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const dLat = city ? 0.04 : 0.004;
  const dLng = dLat / Math.max(0.2, Math.cos((lat * Math.PI) / 180)) * 1.8;
  const n = (v) => v.toFixed(5);
  const bbox = [lng - dLng, lat - dLat, lng + dLng, lat + dLat].map(n).join(',');
  const params = { bbox, layer: 'mapnik', ...(city ? {} : { marker: `${n(lat)},${n(lng)}` }) };
  return `https://www.openstreetmap.org/export/embed.html?${new URLSearchParams(params)}`;
}

const US_STATES =
  'AL Alabama,AK Alaska,AZ Arizona,AR Arkansas,CA California,CO Colorado,CT Connecticut,DE Delaware,'
  + 'DC District of Columbia,FL Florida,GA Georgia,HI Hawaii,ID Idaho,IL Illinois,IN Indiana,IA Iowa,'
  + 'KS Kansas,KY Kentucky,LA Louisiana,ME Maine,MD Maryland,MA Massachusetts,MI Michigan,MN Minnesota,'
  + 'MS Mississippi,MO Missouri,MT Montana,NE Nebraska,NV Nevada,NH New Hampshire,NJ New Jersey,NM New Mexico,'
  + 'NY New York,NC North Carolina,ND North Dakota,OH Ohio,OK Oklahoma,OR Oregon,PA Pennsylvania,'
  + 'PR Puerto Rico,RI Rhode Island,SC South Carolina,SD South Dakota,TN Tennessee,TX Texas,UT Utah,'
  + 'VT Vermont,VA Virginia,WA Washington,WV West Virginia,WI Wisconsin,WY Wyoming';
const CA_PROVINCES =
  'AB Alberta,BC British Columbia,MB Manitoba,NB New Brunswick,NL Newfoundland and Labrador,NS Nova Scotia,'
  + 'NT Northwest Territories,NU Nunavut,ON Ontario,PE Prince Edward Island,QC Quebec,SK Saskatchewan,'
  + 'YT Yukon';
const REGIONS = new Map();
[[US_STATES, 'US'], [CA_PROVINCES, 'CA']].forEach(([list, country]) => list.split(',').forEach((row) => {
  const region = { state: row.slice(0, 2), country };
  REGIONS.set(region.state.toLowerCase(), region);
  REGIONS.set(row.slice(3).toLowerCase(), region);
}));

/**
 * Where a show is, for finding its venue (5.60.80). An upcoming show keeps
 * "Morrison, CO" or "London, UK" in `city` (lib/upcomingShows.js); venues,
 * their keys and venue-info take the city by itself. The show's own state and
 * country win. The last part that isn't a US state or Canadian province
 * is passed on as the country, and venue-info ignores one it doesn't know.
 */
function showPlace(show) {
  const parts = String(show?.city || '').split(',').map((p) => p.trim()).filter(Boolean);
  const [city = '', ...rest] = parts;
  let state = said(show?.state) || '';
  let country = said(show?.country) || '';
  rest.forEach((part) => {
    const region = REGIONS.get(part.toLowerCase());
    if (region && !state) {
      state = region.state;
      country = country || region.country;
    } else if (!region && !said(show?.country)) country = part;
  });
  return { city, state, country };
}

module.exports = { OWNER_DETAILS, MAX_DETAIL, visitDetails, addressLine, mapLinks, mapEmbed, showPlace };
