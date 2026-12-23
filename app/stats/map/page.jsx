'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { MapPin } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { PageHeader, SectionHeader, StatTile, Tag, Card, Button, EmptyState, SpinnerBlock } from '@/components/ui';
import StatsSubNav from '@/components/stats/StatsSubNav';
import UnplacedShows from '@/components/stats/map/UnplacedShows';
import { showHref } from '@/lib/showRouting';
import { formatDate } from '@/lib/utils';
import { compareShowDates, showYear } from '@/lib/showDate';
import { mapYears, placesForYear, groupPlaces, placeLabel } from '@/lib/showMap';

// Leaflet touches `window` as it loads, so it's never part of the prerender,
// and only this page downloads it.
const PlacesMap = dynamic(() => import('@/components/stats/map/PlacesMap'), {
  ssr: false,
  loading: () => <div className="h-[380px] md:h-[520px] rounded-2xl bg-surface border border-subtle" />,
});

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const cityId = (c) => `${c.country}|${c.state || ''}|${c.name}|${c.lat}`;

/**
 * Where the signed-in user has seen shows (5.60.78). Everything on it comes
 * from userStats/{uid}.places, which the server writes and only they can
 * read. Nothing here is public or shareable, and it never asks for the
 * device's location.
 */
export default function ShowMapPage() {
  const router = useRouter();
  const { user, guestMode, authLoading, shows, serverStats, requestStatsRecompute, updateShowData } = useApp();
  const [year, setYear] = useState(null);
  const [selected, setSelected] = useState(null);

  const places = serverStats?.places || null;
  // Numbers from before this page existed have no places: ask for them once.
  const missing = !!serverStats && !places;
  useEffect(() => {
    if (missing) requestStatsRecompute();
  }, [missing, requestStatsRecompute]);

  const years = useMemo(() => mapYears(places), [places]);
  const { cities, counts } = useMemo(() => placesForYear(places, year), [places, year]);
  const groups = useMemo(() => groupPlaces(cities), [cities]);
  const byId = useMemo(() => new Map((shows || []).map((s) => [String(s.id), s])), [shows]);
  const city = cities.find((c) => cityId(c) === selected) || null;
  const cityShows = useMemo(() => (city ? city.ids.map((id) => byId.get(id)).filter(Boolean)
    .filter((s) => !year || String(showYear(s.date)) === year)
    .sort((a, b) => compareShowDates(b.date, a.date)) : []), [city, byId, year]);
  const select = useCallback((c) => setSelected(c ? cityId(c) : null), []);

  const header = (
    <>
      <PageHeader eyebrow="Stats" title="Your show map" subtitle="Everywhere you've seen live music. Only you can see this." />
      <StatsSubNav active="map" />
    </>
  );

  if (!user || guestMode) {
    if (authLoading) return <>{header}<SpinnerBlock /></>;
    return <>{header}<EmptyState icon={MapPin} title="Sign in to see your map" body="Your map is made from the shows saved to your account." /></>;
  }
  if (!places) {
    return <>{header}{shows?.length === 0
      ? <EmptyState icon={MapPin} title="No shows tracked yet" body="Add some shows to see them on a map." />
      : <SpinnerBlock label="Placing your shows…" />}</>;
  }
  if (!places.cities.length && !places.unplaced.length) {
    return <>{header}<EmptyState icon={MapPin} title="No shows tracked yet" body="Add some shows to see them on a map." /></>;
  }

  return (
    <>
      {header}

      <div className="grid grid-cols-3 gap-2.5 md:gap-3.5 mb-5">
        <StatTile value={counts.cities} label={counts.cities === 1 ? 'City' : 'Cities'} tone="brand" />
        <StatTile value={counts.states} label={counts.states === 1 ? 'US state' : 'US states'} />
        <StatTile value={counts.countries} label={counts.countries === 1 ? 'Country' : 'Countries'} />
      </div>

      {years.length > 1 && (
        <div data-no-swipe className="flex gap-2 overflow-x-auto pb-1 mb-5 scrollbar-none">
          {[null, ...years].map((y) => (
            <Tag key={y || 'all'} selected={y === year} onClick={() => setYear(y)} className="flex-shrink-0">{y || 'All-time'}</Tag>
          ))}
        </div>
      )}

      {cities.length > 0 && <PlacesMap cities={cities} selected={city} onSelect={select} />}

      {city && (
        <Card padding="lg" className="mt-4" aria-live="polite">
          <SectionHeader
            title={placeLabel(city)}
            subtitle={plural(city.shows, 'show')}
            action={<Button variant="ghost" size="sm" onClick={() => setSelected(null)}>Close</Button>}
          />
          <ul className="divide-y divide-subtle">
            {cityShows.map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => router.push(showHref(s.id))} className="w-full min-h-[44px] py-2.5 text-left hover:text-brand">
                  <span className="block font-medium text-primary">{s.artist}</span>
                  <span className="block text-sm text-secondary">{[s.venue, formatDate(s.date)].filter(Boolean).join(' · ')}</span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <UnplacedShows unplaced={places.unplaced} count={places.unplacedShows} shows={byId} onSave={updateShowData} />

      {groups.length > 0 && (
        <section className="mt-8" aria-label="Places as a list">
          <SectionHeader title="All places" />
          <Card padding="lg">
            {groups.map((g) => (
              <div key={g.country} className="mb-6 last:mb-0">
                <h3 className="font-semibold text-primary">{g.name} <span className="text-secondary font-normal">· {plural(g.shows, 'show')}</span></h3>
                {g.states.map((s) => (
                  <div key={s.state || 'none'} className="mt-2">
                    {s.state && <h4 className="text-xs font-semibold uppercase tracking-wide text-secondary">{s.state}</h4>}
                    <ul>
                      {s.cities.map((c) => (
                        <li key={cityId(c)}>
                          <button
                            type="button"
                            onClick={() => { select(c); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                            className="w-full min-h-[44px] flex items-center justify-between gap-3 text-left text-primary hover:text-brand"
                          >
                            <span>{c.name}</span>
                            <span className="text-sm text-secondary">{plural(c.shows, 'show')}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            ))}
          </Card>
        </section>
      )}

      <p className="mt-6 text-[11px] text-secondary">
        City locations from <a href="https://www.geonames.org" target="_blank" rel="noopener noreferrer" className="underline">GeoNames</a> (CC BY 4.0).
      </p>
    </>
  );
}
