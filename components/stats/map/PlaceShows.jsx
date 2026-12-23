'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { X } from 'lucide-react';
import { Button, Card, Tag } from '@/components/ui';
import { showHref, venueHref } from '@/lib/showRouting';
import { venueKeyFor } from '@/lib/venues';
import { formatDate } from '@/lib/utils';

const FIRST_SHOWS = 50;
const FIRST_VENUES = 8;

/** Every show at the picked country, state, city or venue, newest first. */
export default function PlaceShows({ place, parents, venues, venue, shows, onPlace, onVenue, onClose }) {
  const router = useRouter();
  const heading = useRef(null);
  const [all, setAll] = useState(false);
  const [allVenues, setAllVenues] = useState(false);

  useEffect(() => { setAll(false); setAllVenues(false); }, [place.id]);
  // Where the answer is, for a keyboard or a screen reader.
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [place.id, venue?.key]);

  const open = (href) => router.push(href);
  const shownVenues = allVenues ? venues : venues.filter((v, i) => i < FIRST_VENUES || v.key === venue?.key);
  const venueKey = venue && venueKeyFor(venue.name, venue.city);

  return (
    <Card padding="lg" className="lg:h-[560px] lg:overflow-y-auto">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 ref={heading} tabIndex={-1} className="text-[20px] font-bold tracking-[-0.015em] text-primary outline-none">{venue ? venue.name : place.label}</h2>
          <p className="text-[13px] text-secondary mt-1">
            {venue && `${place.label} · `}{shows.length} {shows.length === 1 ? 'show' : 'shows'}
          </p>
        </div>
        <Button variant="ghost" size="sm" icon={X} aria-label="Close" onClick={onClose} />
      </div>

      {(parents.length > 0 || venue) && (
        <div className="flex flex-wrap gap-x-4 mt-1">
          {venue && <button type="button" onClick={() => onVenue(null)} className="min-h-[44px] text-sm font-medium text-brand hover:underline">All of {place.label}</button>}
          {!venue && parents.map((p) => (
            <button key={p.id} type="button" onClick={() => onPlace(p.id)} className="min-h-[44px] text-sm font-medium text-brand hover:underline">All of {p.label}</button>
          ))}
          {venueKey && <button type="button" onClick={() => open(venueHref(venueKey))} className="min-h-[44px] text-sm font-medium text-brand hover:underline">Venue page</button>}
        </div>
      )}

      {venues.length > 1 && (
        <div role="group" aria-label="Venues" className="flex flex-wrap gap-2 mt-3">
          {shownVenues.map((v) => (
            <Tag key={v.key} selected={v.key === venue?.key} onClick={() => onVenue(v.key === venue?.key ? null : v.key)}>{v.name} · {v.shows}</Tag>
          ))}
          {shownVenues.length < venues.length && <Tag onClick={() => setAllVenues(true)}>{venues.length - shownVenues.length} more</Tag>}
        </div>
      )}

      <ul className="divide-y divide-subtle mt-3">
        {(all ? shows : shows.slice(0, FIRST_SHOWS)).map((s) => (
          <li key={s.id}>
            <button type="button" onClick={() => open(showHref(s.id))} className="w-full min-h-[44px] py-2.5 text-left group">
              <span className="block font-medium text-primary group-hover:text-brand">{s.artist}</span>
              <span className="block text-sm text-secondary">
                {[!venue && s.venue, place.type !== 'city' && !venue && s.city, formatDate(s.date)].filter(Boolean).join(' · ')}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {!all && shows.length > FIRST_SHOWS && <Button variant="secondary" size="sm" className="mt-3" onClick={() => setAll(true)}>Show all {shows.length}</Button>}
    </Card>
  );
}
