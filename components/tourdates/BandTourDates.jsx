'use client';

// A followed band's upcoming dates on its band screen. Nothing for a band
// you don't follow: following is what gets a band's dates looked up.

import React, { useState } from 'react';
import { Section, RowList } from '@/components/bands/BandParts';
import TourDateRow from '@/components/tourdates/TourDateRow';
import TourPageLink from '@/components/tourdates/TourPageLink';
import useTourDates from '@/hooks/useTourDates';
import { bandNameKey } from '@/lib/upcomingTourDates';

const FIRST = 6;

export default function BandTourDates({ artist }) {
  const { data } = useTourDates();
  const [all, setAll] = useState(false);
  const band = data?.bands.find((b) => bandNameKey(b.name) === bandNameKey(artist));
  if (!band) return null;
  const shown = all ? band.dates : band.dates.slice(0, FIRST);
  return (
    <Section title="Upcoming tour dates">
      {band.dates.length > 0 ? (
        <RowList>{shown.map((d) => <TourDateRow key={`${d.date}-${d.venue}-${d.city}`} date={{ ...d, band: band.name }} showBand={false} />)}</RowList>
      ) : (
        <p className="text-sm text-secondary">
          {band.status === 'ok' ? 'No upcoming dates found.' : band.status === 'pending' ? 'You just followed this band. Its dates appear after the next daily check.' : 'Dates haven’t been checked for a few days, so none are shown.'}
        </p>
      )}
      <div className="flex flex-wrap gap-x-4">
        {band.dates.length > shown.length && (
          <button type="button" onClick={() => setAll(true)} className="min-h-touch text-sm font-semibold text-brand hover:underline">
            Show all {band.dates.length} dates
          </button>
        )}
        <TourPageLink band={band} />
      </div>
    </Section>
  );
}
