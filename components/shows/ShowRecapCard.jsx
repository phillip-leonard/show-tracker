'use client';

// components/shows/ShowRecapCard.jsx
//
// The night in numbers, at the top of a show for the week after it
// (5.60.73): what the morning-after push opens. Every number is
// lib/songFacts.js's; one that isn't known, or is zero, has no tile.
// Dismissing it is remembered on this device only.

import React, { useMemo, useState } from 'react';
import { X, Star, Share2, Users } from 'lucide-react';
import { Button, Card, Modal } from '@/components/ui';
import { PosterImages } from '@/components/heard/PosterShare';
import { showRecap } from '@/lib/songFacts';
import { recapCardDue } from '@/lib/morningAfter';
import { setlistWithheld } from '@/lib/showInputs';
import { today } from '@/lib/showDate';
import { artistSlugFromName } from '@/lib/songIndex';

const KEY = 'mysetlists.recapDismissed';

function readDismissed() {
  try { return JSON.parse(window.localStorage.getItem(KEY) || '[]'); } catch { return []; }
}
function dismiss(showId) {
  // The last 20 is plenty: a card lives a week.
  try { window.localStorage.setItem(KEY, JSON.stringify([...readDismissed().filter((id) => id !== showId), showId].slice(-20))); } catch { /* private mode: gone until reload */ }
}

function friendsLine(friends) {
  const names = friends.map((f) => f.friendName).filter(Boolean);
  if (!names.length) return '';
  if (names.length <= 2) return `With ${names.join(' and ')}`;
  return `With ${names[0]}, ${names[1]} and ${names.length - 2} more`;
}

export default function ShowRecapCard({ show, allShows = [], friends = [], canShare = false }) {
  const [closed, setClosed] = useState(() => new Set(typeof window === 'undefined' ? [] : readDismissed()));
  const [sharing, setSharing] = useState(false);
  const due = !!show && recapCardDue(show, today()) && !closed.has(show.id);
  const recap = useMemo(() => (due ? showRecap(show, allShows) : null), [due, show, allShows]);
  if (!recap) return null;

  const facts = [
    [recap.songs, recap.songs === 1 ? 'song' : 'songs'],
    [recap.newForYou, 'new for you'],
    [recap.bustouts, recap.bustouts === 1 ? 'bust-out' : 'bust-outs'],
    [recap.jamcharts, recap.jamcharts === 1 ? 'jam-chart version' : 'jam-chart versions'],
    [recap.timesSeen, recap.timesSeen === 1 ? `time seeing ${show.artist}` : `times seeing ${show.artist}`],
  ].filter(([n]) => n);
  const withFriends = friendsLine(friends);

  const close = () => {
    dismiss(show.id);
    setClosed((s) => new Set([...s, show.id]));
  };
  const rate = () => {
    const el = document.getElementById('show-rating');
    el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    el?.focus({ preventScroll: true });
  };

  return (
    <>
      <Card className="mb-6" data-testid="show-recap">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-lg font-bold text-primary">Your night</h2>
          <button
            type="button"
            onClick={close}
            aria-label="Dismiss this recap"
            className="-mt-2 -mr-2 min-h-touch min-w-touch flex items-center justify-center rounded-lg text-muted hover:text-primary hover:bg-hover"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <dl className="mt-1 flex flex-wrap gap-x-8 gap-y-3">
          {facts.map(([n, what]) => (
            <div key={what} className="flex flex-col-reverse">
              <dt className="text-xs text-secondary">{what}</dt>
              <dd className={`m-0 text-3xl font-extrabold leading-none ${what === 'new for you' ? 'text-amber' : 'text-primary'}`}>{n}</dd>
            </div>
          ))}
        </dl>
        {!recap.songs && !setlistWithheld(show) && <p className="mt-3 text-sm text-secondary">The setlist isn&rsquo;t in yet. It&rsquo;s added here when it is.</p>}
        {withFriends && (
          <p className="mt-3 text-sm text-secondary flex items-center gap-1.5"><Users className="w-4 h-4 text-muted" />{withFriends}</p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          {!show.rating && <Button size="sm" icon={Star} onClick={rate}>Rate the night</Button>}
          {canShare && recap.songs && (
            <Button size="sm" variant="secondary" icon={Share2} onClick={() => setSharing(true)}>Share</Button>
          )}
        </div>
      </Card>
      <Modal open={sharing} onClose={() => setSharing(false)} title="Share your night" size="lg">
        <p className="text-sm text-secondary mb-4">The band, venue, date and these numbers. Your ratings, notes and friends aren&rsquo;t on it.</p>
        <PosterImages
          request={{ showId: show.id }}
          requestKey={`${show.id}:${recap.songs}:${recap.newForYou}`}
          fileBase={`${artistSlugFromName(show.artist)}-${show.date}`}
          shareTitle={`${show.artist} at ${show.venue}`}
          alt={`${show.artist} at ${show.venue}, the night in numbers`}
          drawLabel="Make my card"
          drawingLabel="Drawing your card…"
        />
      </Modal>
    </>
  );
}
