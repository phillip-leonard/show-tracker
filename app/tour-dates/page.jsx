'use client';

// Upcoming tour dates for the bands you follow, at /tour-dates/ (5.60.76).
// /tours/ is something else: the past tours in your own shows.

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CalendarDays } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import useTourDates from '@/hooks/useTourDates';
import { Button, EmptyState, PageHeader, Select, SpinnerBlock } from '@/components/ui';
import { Section, RowList, Row } from '@/components/bands/BandParts';
import TourDateRow from '@/components/tourdates/TourDateRow';
import TourPageLink from '@/components/tourdates/TourPageLink';
import { byMonth, flatDates } from '@/lib/upcomingTourDates';

const WHY_EMPTY = {
  ok: 'No dates found',
  pending: 'Checked with the next daily run',
  stale: 'Not checked for a few days',
};

export default function TourDatesPage() {
  const { user, guestMode, openAuthModal } = useApp();
  const router = useRouter();
  const { status, data, error, retry } = useTourDates();
  const [band, setBand] = useState('');
  const [nearOnly, setNearOnly] = useState(false);

  const header = <PageHeader title="Tour dates" subtitle="Upcoming shows from the bands you follow" />;

  if (!user || guestMode) {
    return (
      <>
        {header}
        <EmptyState
          icon={CalendarDays}
          tone="brand"
          title="Sign in to see tour dates"
          body="Follow bands with a free account and their upcoming shows appear here."
          action={<Button onClick={() => openAuthModal('signup')}>Create account</Button>}
        />
      </>
    );
  }
  if (status === 'idle') {
    return (
      <>
        {header}
        <EmptyState
          icon={CalendarDays}
          tone="brand"
          title="You don’t follow any bands yet"
          body="Tap Follow on a band and its upcoming shows appear here."
          action={<Button onClick={() => router.push('/stats/top-artists/')}>See your top bands</Button>}
        />
      </>
    );
  }
  if (status === 'error') {
    return (
      <>
        {header}
        <EmptyState icon={CalendarDays} title="Tour dates couldn’t load" body={error} action={<Button onClick={retry}>Try again</Button>} />
      </>
    );
  }
  if (!data) return <>{header}<SpinnerBlock /></>;

  const near = nearOnly && data.nearMiles != null;
  const dates = flatDates(data, { band, nearOnly: near });
  const quiet = data.bands.filter((b) => !b.dates.length && (!band || b.name === band));

  return (
    <div className="max-w-4xl mx-auto">
      {header}
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <Select
          aria-label="Band"
          value={band}
          onChange={(e) => setBand(e.target.value)}
          containerClassName="w-full sm:w-64"
          options={[{ value: '', label: 'All bands you follow' }, ...data.bands.map((b) => b.name)]}
        />
        {data.nearMiles != null && (
          <Button size="sm" variant={near ? 'primary' : 'secondary'} aria-pressed={near} onClick={() => setNearOnly(!near)}>
            Within {data.nearMiles} miles of home
          </Button>
        )}
      </div>

      {byMonth(dates).map((m) => (
        <Section key={m.month} title={m.month}>
          <RowList>{m.dates.map((d) => <TourDateRow key={`${d.band}-${d.date}-${d.venue}-${d.city}`} date={d} />)}</RowList>
        </Section>
      ))}
      {dates.length === 0 && (
        <p className="text-secondary mb-8">
          {near ? `No upcoming dates within ${data.nearMiles} miles of home.` : 'No upcoming dates found right now.'}
        </p>
      )}

      {!near && quiet.length > 0 && (
        <Section title="No dates listed">
          <RowList>
            {quiet.map((b) => (
              <Row key={b.name} className="flex-wrap justify-between">
                <span>
                  <span className="font-semibold text-amber">{b.name}</span>
                  <span className="text-muted"> · {WHY_EMPTY[b.status]}</span>
                </span>
                <TourPageLink band={b} />
              </Row>
            ))}
          </RowList>
        </Section>
      )}

      <p className="text-xs text-muted">
        Checked once a day with Ticketmaster, the emails bands send, and a few bands’ own websites. Shows sold elsewhere can be missing, so check the band’s site before you make plans.
      </p>
    </div>
  );
}
