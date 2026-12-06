'use client';

import { useRouter } from 'next/navigation';
import { Users, Send, Bell, Activity } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import ProfileView from '@/components/profile/ProfileView';
import ProfileHero from '@/components/profile/ProfileHero';
import { SectionHeader, Button } from '@/components/ui';
import { showHref } from '@/lib/showRouting';

export default function ProfilePage() {
  const {
    user, guestMode, shows, userRank, friends, headlineStats, communityStats,
    favoriteArtists, toggleFavoriteArtist,
    pendingNotificationCount, unreadNotifications,
  } = useApp();
  const unreadNotificationCount = unreadNotifications?.length || 0;
  const router = useRouter();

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
