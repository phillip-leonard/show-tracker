'use client';

// Where the venues of a picked city are (5.60.79), from venue-info, which
// keeps each answer for everyone. A venue it can't place, or places outside
// that city, has no pin: its shows stay on the city's.

import { useEffect, useState } from 'react';
import { fetchVenueInfo } from '@/hooks/useVenueInfo';
import { kmBetween } from '@/lib/showMap';

const MOST_VENUES = 10; // a person has 40 new lookups a day, shared with venue pages
const FAR_KM = 60;

export default function useVenuePins(city, venues) {
  const [found, setFound] = useState({ of: null, pins: [] });

  useEffect(() => {
    if (!city) return undefined;
    let live = true;
    Promise.all(venues.slice(0, MOST_VENUES).map(async (v) => {
      const info = await fetchVenueInfo({ ...v, state: v.state || city.state, country: v.country || city.countryName }).catch(() => null);
      const at = { lat: info?.lat, lng: info?.lng };
      return Number.isFinite(at.lat) && Number.isFinite(at.lng) && kmBetween(at, city) < FAR_KM ? { ...v, ...at } : null;
    })).then((pins) => { if (live) setFound({ of: city, pins: pins.filter(Boolean) }); });
    return () => { live = false; };
  }, [city, venues]);

  return found.of === city ? found.pins : NONE;
}

const NONE = [];
