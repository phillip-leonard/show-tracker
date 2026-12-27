// components/friends/FriendCard.jsx
//
// Card for the /friends grid. Centered avatar, name, handle, two numeric
// stats ("Together" / "Their shows"), then View, with Remove and Block under
// it. The last two are words, not icons, and on their own row: three buttons
// side by side don't fit a card at three across, and flexbox squeezed the
// block icon to nothing.
//
// Block is here as well as on the report modal because the friends grid
// is where someone goes when they have decided they want a person out of
// their app, and Guideline 1.2 expects blocking to be reachable without
// first finding something of theirs to report.

import React from 'react';
import Avatar from '../ui/Avatar';
import Button from '../ui/Button';

export default function FriendCard({
  name,
  handle,
  avatarSrc,
  sharedShows,
  theirShows,
  theirShowsLabel = 'Their shows',
  onView,
  onRemove,
  onBlock,
}) {
  return (
    <div className="bg-surface border border-subtle rounded-2xl p-6 text-center">
      <Avatar src={avatarSrc} name={name} size="xl" className="mx-auto mb-3.5" />
      <div className="text-[16px] font-extrabold">{name}</div>
      {handle && <div className="text-[12px] text-muted mt-0.5 mb-3.5">@{handle.replace(/^@/, '')}</div>}
      <div className="flex gap-5 justify-center text-[11px] mb-4">
        <div>
          <strong className="block text-[16px] font-extrabold">{sharedShows ?? 0}</strong>
          <span className="text-muted">Together</span>
        </div>
        <div>
          <strong className="block text-[16px] font-extrabold">{theirShows ?? 0}</strong>
          <span className="text-muted">{theirShowsLabel}</span>
        </div>
      </div>
      <Button size="sm" variant="secondary" full onClick={onView}>View</Button>
      {(onRemove || onBlock) && (
        <div className="flex gap-1.5 justify-center mt-1.5">
          {onRemove && (
            <Button size="sm" variant="ghost" onClick={onRemove} aria-label={`Remove ${name}`}>
              Remove
            </Button>
          )}
          {onBlock && (
            <Button
              size="sm"
              variant="ghost"
              onClick={onBlock}
              className="hover:text-danger"
              aria-label={`Block ${name}`}
            >
              Block
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
