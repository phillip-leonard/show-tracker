'use client';

// A show's score on its band's Songfish archive (5.60.58): "El Goose fans
// ★ 4.3/5 · 20 ratings", linking to the show's page there. Read by
// community-rating (netlify/functions/lib/communityRating.js) and cached a
// day; nothing shows while it loads, for a band no archive covers, or for a
// show nobody there has rated. Your own rating is separate and untouched.

import React, { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { apiUrl } from '@/lib/api';
import { toIsoDate } from '@/lib/showDate';

export default function CommunityRating({ artist, date, enabled = true }) {
  const [rating, setRating] = useState(null);
  const iso = toIsoDate(date);

  useEffect(() => {
    setRating(null);
    if (!enabled || !artist || !iso) return undefined;
    let cancelled = false;
    const params = new URLSearchParams({ artist, date: iso });
    fetch(apiUrl(`/.netlify/functions/community-rating?${params.toString()}`))
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => { if (!cancelled && body?.rating) setRating(body.rating); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [artist, iso, enabled]);

  if (!rating) return null;
  const count = `${rating.count.toLocaleString()} rating${rating.count === 1 ? '' : 's'}`;
  return (
    <a
      href={rating.url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 text-sm text-secondary hover:text-brand transition-colors"
      aria-label={`${rating.label} fans rate this show ${rating.average} out of ${rating.scale}, from ${count}. Opens ${rating.site}`}
    >
      <span>{rating.label} fans</span>
      <span className="font-mono font-semibold text-brand">★ {rating.average}/{rating.scale}</span>
      <span className="text-muted">· {count}</span>
      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
    </a>
  );
}
