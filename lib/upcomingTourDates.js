// lib/upcomingTourDates.js
//
// Upcoming dates for the bands you follow (5.60.76), from
// netlify/functions/tour-dates.js. The answer is kept for the page's life
// per person and follow list, so the list and the band screens ask once.

import { authedFetch, apiErrorMessage } from '@/lib/api';
import { today } from '@/lib/showDate';

const KEEP_MS = 10 * 60 * 1000;
let kept = null; // { key, at, promise }

export const bandNameKey = (name) => String(name || '').trim().toLowerCase();

export function followsKey(uid, follows) {
  return `${uid}|${(follows || []).map((f) => bandNameKey(f?.name || f)).sort().join('|')}|${today()}`;
}

export function loadTourDates(key, { fresh = false } = {}) {
  if (!fresh && kept?.key === key && Date.now() - kept.at < KEEP_MS) return kept.promise;
  const promise = (async () => {
    const res = await authedFetch('/.netlify/functions/tour-dates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ today: today() }),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.ok) throw new Error(apiErrorMessage(res, data, 'Tour dates couldn’t load. Try again in a moment.'));
    return data;
  })();
  const entry = { key, at: Date.now(), promise };
  kept = entry;
  promise.catch(() => { if (kept === entry) kept = null; });
  return promise;
}

export const SOURCE_LABELS = {
  ticketmaster: 'Ticketmaster',
  website: 'Band’s website',
  email: 'Band’s email',
};

/** Every date of every band, soonest first, filtered by band and distance. */
export function flatDates(data, { band = '', nearOnly = false } = {}) {
  return (data?.bands || [])
    .filter((b) => !band || bandNameKey(b.name) === bandNameKey(band))
    .flatMap((b) => b.dates.map((d) => ({ ...d, band: b.name })))
    .filter((d) => !nearOnly || (d.miles != null && d.miles <= data.nearMiles))
    .sort((a, b) => a.date.localeCompare(b.date) || a.band.localeCompare(b.band));
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** [{ month: 'March 2027', dates }] in order. */
export function byMonth(dates) {
  const out = [];
  for (const d of dates) {
    const month = `${MONTHS[Number(d.date.slice(5, 7)) - 1]} ${d.date.slice(0, 4)}`;
    if (out[out.length - 1]?.month !== month) out.push({ month, dates: [] });
    out[out.length - 1].dates.push(d);
  }
  return out;
}

export function placeLine(d) {
  const abroad = d.country && !/^(us|usa|united states)$/i.test(d.country);
  return [d.city, d.state, abroad && !d.state ? d.country : null].filter(Boolean).join(', ');
}
