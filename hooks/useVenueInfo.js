'use client';

// Where a venue is and what Ticketmaster says about it (5.60.77), from
// netlify/functions/venue-info.js, with `cityAt`, the city's place, when the
// venue's own isn't known. null until it answers, when it has nothing, and
// signed out: the page works without it.

import { useEffect, useState } from 'react';
import { authedFetch } from '@/lib/api';

const kept = new Map();

const askFor = ({ name, city, state, country }) => (name && city ? JSON.stringify({ name, city, state: state || '', country: country || '' }) : null);

function load(ask) {
  if (!kept.has(ask)) {
    const promise = authedFetch('/.netlify/functions/venue-info', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: ask,
    }).then(async (res) => {
      if (!res.ok) throw new Error(`venue-info ${res.status}`);
      const { venue, cityAt } = await res.json();
      return venue || cityAt ? { ...venue, cityAt: cityAt || null } : null;
    });
    kept.set(ask, promise);
    promise.catch(() => kept.delete(ask));
  }
  return kept.get(ask);
}

/** The same answer once, outside a component: the venue, or null. */
export function fetchVenueInfo(venue) {
  const ask = askFor(venue);
  return ask ? load(ask) : Promise.resolve(null);
}

export default function useVenueInfo({ name, city, state, country, enabled }) {
  const ask = enabled ? askFor({ name, city, state, country }) : null;
  const [found, setFound] = useState({ ask: null, venue: null });

  useEffect(() => {
    if (!ask) return undefined;
    let live = true;
    load(ask)
      .then((venue) => { if (live) setFound({ ask, venue }); })
      .catch((err) => console.warn('[venue-info]', err.message));
    return () => { live = false; };
  }, [ask]);

  return found.ask === ask ? found.venue : null;
}
