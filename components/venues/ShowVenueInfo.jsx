'use client';

// The venue of a show you haven't been to yet (5.60.80): the venue page's
// map, address, directions, places nearby and what to know before you go, on
// the show itself. Nothing signed out, once the show has passed, or with no
// venue and city to look up.

import React, { useEffect, useState } from 'react';
import { useApp } from '@/context/AppContext';
import useVenueInfo from '@/hooks/useVenueInfo';
import { isPast } from '@/lib/showDate';
import { showPlace } from '@/lib/venueDetails';
import { subscribeVenue, venueKeyFor } from '@/lib/venues';
import VenueInfoSection from './VenueInfoSection';

export default function ShowVenueInfo({ show }) {
  const { user } = useApp();
  const name = (show.venue || '').trim();
  const { city, state, country } = showPlace(show);
  const wanted = !!user && !!name && !!city && !isPast(show.date);
  const venueKey = wanted ? venueKeyFor(name, city) : null;
  const [venue, setVenue] = useState(null);

  useEffect(() => {
    if (!venueKey) return undefined;
    return subscribeVenue(venueKey, setVenue);
  }, [venueKey]);
  const info = useVenueInfo({ name, city, state, country, enabled: wanted });

  if (!wanted) return null;
  return (
    <VenueInfoSection
      venue={venue?.id === venueKey ? venue : null}
      info={info}
      name={name}
      city={city}
      state={state || country}
      title="The venue"
    />
  );
}
