'use client';

// Upcoming dates for the bands you follow. { status, data, error, retry }:
// 'idle' for a guest or with nobody followed.

import { useCallback, useEffect, useState } from 'react';
import { useApp } from '@/context/AppContext';
import { followsKey, loadTourDates } from '@/lib/upcomingTourDates';

export default function useTourDates() {
  const { user, guestMode, favoriteArtists } = useApp();
  const key = user && !guestMode && favoriteArtists?.length ? followsKey(user.uid, favoriteArtists) : null;
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ key: null, status: 'idle', data: null, error: null });

  useEffect(() => {
    if (!key) return undefined;
    let live = true;
    setState((s) => ({ key, status: 'loading', data: s.key === key ? s.data : null, error: null }));
    loadTourDates(key, { fresh: attempt > 0 })
      .then((data) => { if (live) setState({ key, status: 'ready', data, error: null }); })
      .catch((err) => { if (live) setState({ key, status: 'error', data: null, error: err.message }); });
    return () => { live = false; };
  }, [key, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  if (!key) return { status: 'idle', data: null, error: null, retry };
  return { ...(state.key === key ? state : { status: 'loading', data: null, error: null }), retry };
}
