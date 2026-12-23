'use client';

import React from 'react';
import { ExternalLink } from 'lucide-react';
import { externalLinkClick } from '@/lib/publicProfile';

/** The band's own tour page (config/band-tour-pages.json), when it's known. */
export default function TourPageLink({ band }) {
  if (!band.tourPage) return null;
  return (
    <a
      href={band.tourPage}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => externalLinkClick(e, band.tourPage)}
      className="inline-flex items-center gap-1 min-h-touch text-sm font-semibold text-brand hover:underline"
    >
      {band.name}’s tour page
      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
    </a>
  );
}
