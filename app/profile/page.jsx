'use client';

import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Users, Send, Bell, Activity } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import ProfileView from '@/components/profile/ProfileView';
import ProfileHero from '@/components/profile/ProfileHero';
import { SectionHeader, Card, Button } from '@/components/ui';
import { formatDate } from '@/lib/utils';
import { showHref } from '@/lib/showRouting';
import { compareShowDates } from '@/lib/showDate';

export default function ProfilePage() {
  const {
    user, guestMode, shows, userRank, friends, headlineStats, communityStats,
    favoriteArtists, toggleFavoriteArtist,
    pendingNotificationCount, unreadNotifications,
  } = useApp();
  const unreadNotificationCount = unreadNotifications?.length || 0;
  const router = useRouter();

  // Before the early return: hooks run in the same order on every render
  // (react-hooks/rules-of-hooks, found by the 5.59.12 lint setup).
  const recentShows = useMemo(() =>
    [...shows]
      .sort((a, b) => compareShowDates(b.date, a.date))
      .slice(0, 6),
  [shows]);

  if (guestMode || !user) return null;

  // The headline numbers from the server's userStats (or lib/stats here
  // until it exists): one definition everywhere (5.59.15).
  const stats = {
    shows: headlineStats.showCount,
    artists: headlineStats.bandCount,
    venues: headlineStats.venueCount,
    friends: friends.length,
  };

  return (
    <>
      <ProfileHero
        name={user.displayName || 'Music Fan'}
        stats={[
          { value: stats.shows,   label: 'Shows'   },
          { value: stats.artists, label: 'Artists' },
          { value: stats.venues,  label: 'Venues'  },
          { value: stats.friends, label: 'Friends' },
        ]}
        actions={
          <>
            <Button
              variant="secondary"
              icon={Users}
              onClick={() => router.push('/friends/')}
              className="relative"
            >
              Friends
              {pendingNotificationCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 bg-danger text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[16px] text-center">
                  {pendingNotificationCount}
                </span>
              )}
            </Button>
            <Button variant="secondary" icon={Send} onClick={() => router.push('/invite/')}>
              Invite Friends
            </Button>
            <Button
              variant="secondary"
              icon={Bell}
              onClick={() => router.push('/notifications/')}
              className="relative"
            >
              Notifications
              {unreadNotificationCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 bg-danger text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[16px] text-center">
                  {unreadNotificationCount}
                </span>
              )}
            </Button>
            <Button variant="secondary" icon={Activity} onClick={() => router.push('/activity/')}>
              Activity
            </Button>
          </>
        }
      />

      {recentShows.length > 0 && (
        <>
          <SectionHeader title="Recent shows" className="mb-4" />
          <div className="space-y-2 mb-8">
            {recentShows.map((s) => (
              <Card
                key={s.id}
                as="button"
                padding="none"
                interactive
                onClick={() => router.push(showHref(s.id))}
                className="w-full flex items-center gap-4 px-4 py-3 text-left"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-primary truncate">{s.artist}</div>
                  <div className="text-sm text-secondary truncate">
                    {s.venue}{s.city ? ` · ${s.city}` : ''}
                  </div>
                </div>
                <div className="text-sm text-muted whitespace-nowrap">{formatDate(s.date)}</div>
                {s.rating && (
                  <div className="text-amber font-bold text-sm">★ {s.rating}</div>
                )}
              </Card>
            ))}
          </div>
        </>
      )}

      <SectionHeader title="Profile settings" className="mb-4" />
      <ProfileView
        user={user}
        shows={shows}
        userRank={userRank}
        headlineStats={headlineStats}
        totalUsers={communityStats?.totalUsers ?? null}
        onProfileUpdate={() => {}}
        onViewShow={(show) => {
          router.push(showHref(show.id));
        }}
        friends={friends}
        favoriteArtists={favoriteArtists}
        onToggleFavoriteArtist={toggleFavoriteArtist}
      />
    </>
  );
}
