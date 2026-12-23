'use client';

// The venue page's practical part (5.60.77): the map and address, directions,
// what's nearby, and what to know before you go, each labelled with who said
// it. The map is OpenStreetMap's own embed, which carries its attribution: the
// venue with a pin, or its city when where in it isn't known (5.60.81).

import React from 'react';
import { ExternalLink, MapPin, Navigation, Beer, UtensilsCrossed } from 'lucide-react';
import { Card } from '@/components/ui';
import { addressLine, mapEmbed, mapLinks, visitDetails } from '@/lib/venueDetails';

const web = (v) => (/^https?:\/\//i.test(v || '') ? v : v ? `https://${v}` : null);

function OutLink({ href, icon: Icon, children }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-2 min-h-[44px] md:fine:min-h-0 md:fine:py-2 px-4 rounded-full bg-hover text-sm font-medium text-primary hover:text-brand transition-colors"
    >
      <Icon size={15} aria-hidden="true" />
      {children}
    </a>
  );
}

function Details({ title, items, children }) {
  return (
    <div>
      <h4 className="text-sm font-semibold text-primary mb-3">{title}</h4>
      <dl className="grid gap-4 sm:grid-cols-2">
        {items.map((d) => (
          <div key={d.label}>
            <dt className="text-xs text-muted mb-1">{d.label}</dt>
            <dd className="text-sm text-secondary whitespace-pre-line break-words">{d.text}</dd>
          </div>
        ))}
      </dl>
      {children}
    </div>
  );
}

export default function VenueInfoSection({ venue, info, name, city, state, title = 'Location and visiting' }) {
  const address = addressLine(venue, info);
  const pinned = mapEmbed(info?.lat, info?.lng);
  const embed = pinned || mapEmbed(info?.cityAt?.lat, info?.cityAt?.lng, { city: true });
  const links = mapLinks({ name, city, state: state || info?.state, address });
  const details = visitDetails(venue, info);
  const site = venue?.isVerified ? web(venue.officialWebsite) : null;
  const phone = venue?.isVerified ? venue.phone : null;
  if (!city && !address) return null;

  return (
    <Card variant="elevated" padding="lg" className="mb-6">
      <h3 className="text-lg font-semibold text-primary mb-4">{title}</h3>
      {embed && (
        <iframe
          key={embed}
          title={`Map of ${pinned ? name : city}`}
          src={embed}
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          sandbox="allow-scripts allow-same-origin allow-popups"
          className="w-full h-64 md:h-80 rounded-xl border-0 mb-4 [filter:invert(1)_hue-rotate(180deg)_brightness(0.9)_contrast(0.9)]"
        />
      )}
      {embed && !pinned && (
        <p className="text-xs text-muted mb-4">
          This is a map of {city}. We don&apos;t have the exact spot, so use Directions to find the venue.
        </p>
      )}
      <p className="flex items-start gap-2 text-sm text-secondary mb-4">
        <MapPin size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
        <span className="select-text">{address || [name, city, state].filter(Boolean).join(', ')}</span>
      </p>
      <div className="flex flex-wrap gap-2">
        <OutLink href={links.directions} icon={Navigation}>Directions</OutLink>
        <OutLink href={links.bars} icon={Beer}>Bars nearby</OutLink>
        <OutLink href={links.restaurants} icon={UtensilsCrossed}>Restaurants nearby</OutLink>
        {site && <OutLink href={site} icon={ExternalLink}>Official website</OutLink>}
      </div>
      {(venue?.yearOpened || phone) && (
        <p className="text-sm text-secondary mt-4">
          {[venue?.yearOpened && `Opened ${venue.yearOpened}`, phone].filter(Boolean).join(' · ')}
        </p>
      )}

      {(details.venue.length > 0 || details.ticketmaster.length > 0) && (
        <div className="mt-6 pt-6 border-t border-subtle space-y-6">
          {details.venue.length > 0 && <Details title="From the venue" items={details.venue} />}
          {details.ticketmaster.length > 0 && (
            <Details title="From Ticketmaster" items={details.ticketmaster}>
              <p className="text-xs text-muted mt-4">
                Rules change, so check with the venue before you go.
                {info.url && (
                  <> <a href={info.url} target="_blank" rel="noopener noreferrer" className="text-brand hover:underline">See it on Ticketmaster</a></>
                )}
              </p>
            </Details>
          )}
        </div>
      )}
    </Card>
  );
}
