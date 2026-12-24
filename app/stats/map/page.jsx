'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MapPin } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { PageHeader, SectionHeader, StatTile, Tag, Card, Button, EmptyState, SpinnerBlock } from '@/components/ui';
import StatsSubNav from '@/components/stats/StatsSubNav';
import UnplacedShows from '@/components/stats/map/UnplacedShows';
import PlaceShows from '@/components/stats/map/PlaceShows';
import useVenuePins from '@/hooks/useVenuePins';
import { compareShowDates, showYear } from '@/lib/showDate';
import { venueCountKey } from '@/lib/venueCount';
import { PROVIDER_NAMES, mapProviders, saveMapProvider, savedMapProvider } from '@/lib/mapProvider';
import { mapYears, placesForYear, groupPlaces, placeLabel, cityId, stateId, countryId, findPlace, venuesOf } from '@/lib/showMap';

// The maps touch `window` as they load, so they're never part of the
// prerender, and only this page downloads one.
const PlacesMap = dynamic(() => import('@/components/stats/map/PlacesMap'), {
  ssr: false,
  loading: () => <div className="h-[340px] md:h-[560px] rounded-2xl bg-surface border border-subtle" />,
});

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const NO_VENUES = [];
// How long the server has to place the shows before the page says it couldn't.
const PLACES_MS = 20000;

/**
 * Where the signed-in user has seen shows (5.60.78). Everything on it comes
 * from userStats/{uid}.places, which the server writes and only they can
 * read. Nothing here is public or shareable, and it never asks for the
 * device's location. Picking any country, state, city or venue, on the map
 * or in the list, opens every show there (5.60.79).
 */
export default function ShowMapPage() {
  const { user, guestMode, authLoading, shows, serverStats, requestStatsRecompute, updateShowData } = useApp();
  const [year, setYear] = useState(null);
  const [placeId, setPlaceId] = useState(null);
  const [venueKey, setVenueKey] = useState(null);
  const [provider, setProvider] = useState(null); // known only in the browser
  const [failed, setFailed] = useState(null);
  const [noMap, setNoMap] = useState(false); // not even OpenStreetMap's
  const mapTop = useRef(null);
  useEffect(() => setProvider(savedMapProvider()), []);

  const places = serverStats?.places || null;
  // Numbers from before this page existed have no places: ask for them once.
  const missing = !!serverStats && !places;
  useEffect(() => {
    if (missing) requestStatsRecompute();
  }, [missing, requestStatsRecompute]);

  // The numbers can fail to load, or to be counted, without a word.
  const waiting = !!user && !guestMode && !places;
  const [late, setLate] = useState(false);
  useEffect(() => {
    setLate(false);
    if (!waiting) return undefined;
    const timer = setTimeout(() => setLate(true), PLACES_MS);
    return () => clearTimeout(timer);
  }, [waiting]);

  const years = useMemo(() => mapYears(places), [places]);
  const { cities, counts } = useMemo(() => placesForYear(places, year), [places, year]);
  const groups = useMemo(() => groupPlaces(cities), [cities]);
  const byId = useMemo(() => new Map((shows || []).map((s) => [String(s.id), s])), [shows]);
  const place = useMemo(() => findPlace(cities, placeId), [cities, placeId]);
  const placeShows = useMemo(() => (place ? place.ids.map((id) => byId.get(id)).filter(Boolean)
    .filter((s) => !year || String(showYear(s.date)) === year)
    .sort((a, b) => compareShowDates(b.date, a.date)) : []), [place, byId, year]);
  const venues = useMemo(() => (place ? venuesOf(placeShows) : NO_VENUES), [place, placeShows]);
  const venue = venues.find((v) => v.key === venueKey) || null;
  const venueShows = useMemo(() => (venue ? placeShows.filter((s) => venueCountKey(s) === venue.key) : placeShows), [venue, placeShows]);
  const parents = !place || place.type === 'country' ? [] : [
    place.type === 'city' && place.cities[0].state && findPlace(cities, stateId(place.cities[0].country, place.cities[0].state)),
    findPlace(cities, countryId(place.cities[0].country)),
  ].filter((p) => p && p.cities.length > place.cities.length);

  // A picked city opens into its venues, where we know where they are. Shows
  // at the others stay on the city's own pin.
  const city = place?.type === 'city' ? place.cities[0] : null;
  const venuePins = useVenuePins(city, venues);
  const pins = useMemo(() => {
    const left = city ? city.shows - venuePins.reduce((n, v) => n + v.shows, 0) : 0;
    return [
      ...cities.filter((c) => c !== city || left > 0)
        .map((c) => ({ id: cityId(c), lat: c.lat, lng: c.lng, label: placeLabel(c), shows: c === city ? left : c.shows })),
      ...venuePins.map((v) => ({ id: v.key, lat: v.lat, lng: v.lng, label: v.name, shows: v.shows, venue: true })),
    ];
  }, [cities, city, venuePins]);
  const pickedPins = useMemo(() => new Set([venueKey || (city && cityId(city))].filter(Boolean)), [venueKey, city]);
  const venueAt = venuePins.find((v) => v.key === venueKey);
  const focus = {
    key: [year, place?.id, venueAt?.key, venuePins.length].join('/'),
    ...(venueAt ? { points: [venueAt], km: 3 }
      : venuePins.length ? { points: venuePins, km: 6 }
        : place ? { points: place.cities, km: city ? 30 : 100 }
          : { points: cities, km: 60 }),
  };

  const pickPlace = useCallback((id) => {
    setPlaceId(id);
    setVenueKey(null);
    if (id) mapTop.current?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, []);
  const pickPin = useCallback((pin) => (pin.venue ? setVenueKey(pin.id) : pickPlace(pin.id)), [pickPlace]);
  const chooseProvider = (p) => { setFailed(null); setNoMap(false); setProvider(p); saveMapProvider(p); };
  const providerFailed = useCallback((p) => {
    if (p === 'osm') setNoMap(true);
    else { setFailed(p); setProvider('osm'); }
  }, []);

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
      : late
        ? <EmptyState icon={MapPin} title="Couldn't load your map" body="Check your connection and try again." action={<Button onClick={() => window.location.reload()}>Try again</Button>} />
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

      {cities.length > 0 && provider && (
        <div ref={mapTop} className="scroll-mt-20">
          {mapProviders().length > 1 && (
            <div role="group" aria-label="Map" className="flex justify-end gap-2 mb-3">
              {mapProviders().map((p) => (
                <Button key={p} size="sm" variant={p === (failed || provider) ? 'outline' : 'ghost'} aria-pressed={p === (failed || provider)} onClick={() => chooseProvider(p)}>{PROVIDER_NAMES[p]}</Button>
              ))}
            </div>
          )}
          <div className={place ? 'grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]' : ''}>
            {noMap ? (
              <Card>
                <EmptyState icon={MapPin} title="The map couldn't load" body="Your places are still listed below." action={<Button onClick={() => { setNoMap(false); setFailed(null); setProvider(savedMapProvider()); }}>Try again</Button>} />
              </Card>
            ) : (
              <PlacesMap provider={provider} pins={pins} selected={pickedPins} focus={focus} onPick={pickPin} onFail={providerFailed} />
            )}
            {place && (
              <PlaceShows
                place={place}
                parents={parents}
                venues={venues}
                venue={venue}
                shows={venueShows}
                onPlace={pickPlace}
                onVenue={setVenueKey}
                onClose={() => pickPlace(null)}
              />
            )}
          </div>
          {failed && !noMap && <p role="status" className="mt-2 text-sm text-secondary">{PROVIDER_NAMES[failed]} {"couldn't load, so this is OpenStreetMap."}</p>}
        </div>
      )}

      <UnplacedShows unplaced={places.unplaced} count={places.unplacedShows} shows={byId} onSave={updateShowData} />

      {groups.length > 0 && (
        <section className="mt-8" aria-label="Places as a list">
          <SectionHeader title="All places" />
          <Card padding="lg">
            {groups.map((g) => (
              <div key={g.country} className="mb-6 last:mb-0">
                <h3>
                  <button type="button" onClick={() => pickPlace(countryId(g.country))} className="w-full min-h-[44px] text-left font-semibold text-primary hover:text-brand">
                    {g.name} <span className="text-secondary font-normal">· {plural(g.shows, 'show')}</span>
                  </button>
                </h3>
                {g.states.map((s) => (
                  <div key={s.state || 'none'} className="mt-2">
                    {s.state && (
                      <h4>
                        <button type="button" aria-label={`All of ${s.state}`} onClick={() => pickPlace(stateId(g.country, s.state))} className="min-h-[44px] pr-6 text-left text-xs font-semibold uppercase tracking-wide text-secondary hover:text-brand">{s.state}</button>
                      </h4>
                    )}
                    <ul>
                      {s.cities.map((c) => (
                        <li key={cityId(c)}>
                          <button
                            type="button"
                            onClick={() => pickPlace(cityId(c))}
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
