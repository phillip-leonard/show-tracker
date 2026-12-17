/**
 * anniversarySamples — the four anniversary emails the admin can preview
 * and send to themselves (5.60.71, components/admin/AnniversaryEmailCard.jsx,
 * netlify/functions/admin-anniversary-preview.js):
 *
 *   single_show          one show
 *   single_festival      one festival, several days
 *   several              several shows on one date
 *   festival_plus_show   a festival and a show on the same date
 *
 * Built from the admin's own shows where they have the right ones, so a
 * test push opens a real show or festival on their iPhone; otherwise from
 * the fixed sample data below, whose links lead nowhere. Real sends share
 * one month and day; samples from your own shows needn't.
 */

const { toIsoDate } = require('../../../lib/showDate');
const { showItem, festivalItem, compareItems } = require('../../../lib/anniversaryDigest');

const SAMPLE_KINDS = ['single_show', 'single_festival', 'several', 'festival_plus_show'];

const SAMPLE_SETLIST = [
  { name: 'Arcadia', set: 'Set I', rating: 9, tape: true },
  { name: 'Hot Tea', set: 'Set I', rating: 8 },
  { name: 'Tumble', set: 'Set II', rating: 10 },
  { name: 'Madhuvan', set: 'Encore' },
];

const FIXED_SHOWS = [
  { id: 'sample-goose', date: '2021-06-16', artist: 'Goose', venue: 'Red Rocks Amphitheatre', city: 'Morrison, CO', rating: 9, comment: 'Tumble was the moment.', setlist: SAMPLE_SETLIST },
  { id: 'sample-phish', date: '2019-06-16', artist: 'Phish', venue: 'Madison Square Garden', city: 'New York, NY' },
  { id: 'sample-billy', date: '2017-06-16', artist: 'Billy Strings', venue: 'The Fillmore', city: 'Denver, CO' },
];
const FIXED_FESTIVAL = {
  id: 'sample-bonnaroo',
  name: 'Bonnaroo',
  shows: [
    ['2022-06-16', 'Goose'], ['2022-06-16', 'Khruangbin'], ['2022-06-16', 'Tame Impala'], ['2022-06-16', 'Japanese Breakfast'],
    ['2022-06-17', 'Billy Strings'], ['2022-06-17', 'Big Thief'], ['2022-06-17', 'Lord Huron'], ['2022-06-17', 'Turnstile'],
    ['2022-06-18', 'Stevie Nicks'], ['2022-06-18', 'Robert Plant & Alison Krauss'], ['2022-06-18', 'Chris Stapleton'], ['2022-06-18', 'J. Cole'],
  ].map(([date, artist], i) => ({ id: `sample-roo-${i + 1}`, date, artist, venue: 'Great Stage Park', city: 'Manchester, TN', festivalId: 'sample-bonnaroo' })),
};

const yearsBefore = (iso, now) => now.getUTCFullYear() - Number(iso.slice(0, 4));

/**
 * The parts the four samples are made of, from a set of shows:
 * { shows: [show items, newest first], festival: festival item | null }.
 */
function partsFrom(shows, festivals, now) {
  const dated = (shows || [])
    .map((s) => ({ s, iso: toIsoDate(s && s.date) }))
    .filter(({ s, iso }) => s && s.id && iso && yearsBefore(iso, now) > 0);

  const groups = new Map();
  dated.forEach(({ s }) => {
    if (!s.festivalId) return;
    if (!groups.has(s.festivalId)) groups.set(s.festivalId, []);
    groups.get(s.festivalId).push(s);
  });
  const multi = [...groups.entries()].filter(([, g]) => g.length >= 2);
  const inFestival = new Set(multi.flatMap(([, g]) => g.map((s) => s.id)));

  let festival = null;
  if (multi.length) {
    const [fid, group] = multi.sort((a, b) => b[1].length - a[1].length)[0];
    const earliest = group.map((s) => toIsoDate(s.date)).sort()[0];
    const fest = festivals instanceof Map ? festivals.get(fid) : festivals && festivals[fid];
    festival = festivalItem(fid, group, fest, yearsBefore(earliest, now));
  }

  const showItems = dated
    .filter(({ s }) => !inFestival.has(s.id))
    .sort((a, b) => (a.iso < b.iso ? 1 : -1))
    .map(({ s, iso }) => showItem(s, iso, yearsBefore(iso, now)));

  return { shows: showItems, festival };
}

function samplesFrom(parts) {
  const { shows, festival } = parts;
  const out = {};
  if (shows.length >= 1) out.single_show = [shows[0]];
  if (festival) out.single_festival = [festival];
  if (shows.length >= 2) out.several = shows.slice(0, 3);
  if (festival && shows.length >= 1) out.festival_plus_show = [festival, shows[0]];
  for (const k of Object.keys(out)) out[k] = [...out[k]].sort(compareItems);
  return out;
}

/**
 * sampleDigest(kind, { shows, festivals, now }) → { items, source }
 *   source 'your_shows' when built from the shows given, 'sample' otherwise.
 */
function sampleDigest(kind, { shows = [], festivals = {}, now = new Date() } = {}) {
  if (!SAMPLE_KINDS.includes(kind)) throw new Error(`Unknown sample: ${kind}`);
  const own = samplesFrom(partsFrom(shows, festivals, now))[kind];
  if (own) return { items: own, source: 'your_shows' };
  const fixed = samplesFrom(partsFrom(
    [...FIXED_SHOWS, ...FIXED_FESTIVAL.shows],
    { [FIXED_FESTIVAL.id]: { name: FIXED_FESTIVAL.name } },
    now,
  ))[kind];
  return { items: fixed, source: 'sample' };
}

module.exports = { SAMPLE_KINDS, sampleDigest };
