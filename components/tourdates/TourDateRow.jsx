'use client';

// One upcoming date: the day, the band (unless the list is one band's), the
// venue and city, where the date came from, and its link.

import React from 'react';
import { ExternalLink } from 'lucide-react';
import { Row } from '@/components/bands/BandParts';
import { externalLinkClick } from '@/lib/publicProfile';
import { SOURCE_LABELS, placeLine } from '@/lib/upcomingTourDates';
import { formatDate } from '@/lib/utils';

export default function TourDateRow({ date: d, showBand = true }) {
  const place = placeLine(d);
  const linkText = d.source === 'ticketmaster' ? 'Tickets' : 'Details';
  const detail = [showBand ? d.venue : null, place].filter(Boolean).join(' · ');
  return (
    <Row>
      <span className="hidden sm:block w-24 flex-shrink-0 text-secondary">{formatDate(d.date)}</span>
      <div className="flex-1 min-w-0">
        {/* On a phone the day goes above, so the venue gets the width. */}
        <div className="sm:hidden text-xs text-secondary mb-0.5">{formatDate(d.date)}</div>
        <div className={`font-semibold break-words ${showBand ? 'text-amber' : 'text-primary'}`}>{showBand ? d.band : d.venue || place}</div>
        {detail && <div className="text-secondary break-words">{detail}</div>}
        <div className="text-xs text-muted mt-0.5">
          {d.status === 'postponed' && <span className="text-danger font-semibold">Postponed · </span>}
          {d.miles != null && `${d.miles.toLocaleString()} mi from home · `}
          {SOURCE_LABELS[d.source]}
        </div>
      </div>
      {d.url && (
        <a
          href={d.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => externalLinkClick(e, d.url)}
          aria-label={`${linkText}: ${d.band || ''} ${d.venue || ''}, ${formatDate(d.date)}`}
          className="flex-shrink-0 inline-flex items-center gap-1 min-h-touch md:fine:min-h-0 px-2 font-semibold text-brand hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 rounded"
        >
          {linkText}
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
      )}
    </Row>
  );
}
