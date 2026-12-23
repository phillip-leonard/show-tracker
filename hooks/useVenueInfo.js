'use client';

// Where a venue is and what Ticketmaster says about it (5.60.77), from
// netlify/functions/venue-info.js. null until it answers, when it has
// nothing, and signed out: the page works without it.

import { useEffect, useState } from 'react';
import { authedFetch } from '@/lib/api';

const kept = new Map();

function load(ask) {
  if (!kept.has(ask)) {
    const promise = authedFetch('/.netlify/functions/venue-info', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: ask,
    }).then(async (res) => {
      if (!res.ok) throw new Error(`venue-info ${res.status}`);
      return (await res.json()).venue || null;
    });
    kept.set(ask, promise);
    promise.catch(() => kept.delete(ask));
  }
  return kept.get(ask);
}

export default function useVenueInfo({ name, city, state, country, enabled }) {
  const ask = enabled && name && city ? JSON.stringify({ name, city, state: state || '', country: country || '' }) : null;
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
