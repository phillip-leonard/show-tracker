'use client';

import { useState } from 'react';
import FriendsView from '@/components/FriendsView';
import { PageHeader, Button } from '@/components/ui';
import { UserPlus } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { showYear } from '@/lib/showDate';

export default function FriendsPage() {
  const {
    user, guestMode, visibleFriends: friends, shows,
    pendingFriendRequests, sentFriendRequests, pendingShowTags,
    sendFriendRequestByEmail, sendFriendRequest,
    acceptFriendRequest, declineFriendRequest, removeFriend,
    acceptShowTag, declineShowTag,
    friendsInitialTab, getShowsTogether, getShowsTogetherCounts,
    showSuggestions, respondToSuggestion,
    pendingInvites, sentPendingEmailTags, inviteStats, resendInvite, cancelInvite,
    bulkAcceptAll, bulkAcceptFromFriend,
    addSongToShow, updateSongRating, updateSongComment, deleteSong,
    updateShowRating, updateShowComment, batchRateUnrated,
    setTagFriendsShow, setVenueRatingShow,
  } = useApp();

  // Each press of "Add friend" bumps this; FriendsView opens Find Friends on
  // every bump, from any tab or from Shows Together.
  const [findFriendsPress, setFindFriendsPress] = useState(0);

  if (guestMode || !user) return null;

  const totalPending = (pendingFriendRequests?.length || 0) + (pendingShowTags?.length || 0);

  // Rough count of shared shows this year across all friends
  const thisYear = new Date().getFullYear();
  const sharedThisYear = (shows || []).filter(s => {
    if (!s.taggedFriendUids?.length) return false;
    return showYear(s.date) === String(thisYear);
  }).length;

  const subtitleParts = [
    `${friends.length} friend${friends.length !== 1 ? 's' : ''}`,
    sharedThisYear > 0 ? `${sharedThisYear} shared show${sharedThisYear !== 1 ? 's' : ''} this year` : null,
    totalPending > 0 ? `${totalPending} pending request${totalPending !== 1 ? 's' : ''}` : null,
  ].filter(Boolean).join(' · ');

  return (
    <>
      <PageHeader
        eyebrow="Social"
        title="Friends"
        subtitle={subtitleParts}
        actions={
          <Button
            variant="primary"
            icon={UserPlus}
            onClick={() => setFindFriendsPress(n => n + 1)}
          >
            Add friend
          </Button>
        }
      />
      <FriendsView
        user={user}
        friends={friends}
        pendingFriendRequests={pendingFriendRequests}
        sentFriendRequests={sentFriendRequests}
        pendingShowTags={pendingShowTags}
        onSendFriendRequestByEmail={sendFriendRequestByEmail}
        onSendFriendRequest={sendFriendRequest}
        onAcceptFriendRequest={acceptFriendRequest}
        onDeclineFriendRequest={declineFriendRequest}
        onRemoveFriend={removeFriend}
        onAcceptShowTag={acceptShowTag}
        onDeclineShowTag={declineShowTag}
        initialTab={friendsInitialTab}
        findFriendsPress={findFriendsPress}
        getShowsTogether={getShowsTogether}
        getShowsTogetherCounts={getShowsTogetherCounts}
        showSuggestions={showSuggestions}
        respondToSuggestion={respondToSuggestion}
        pendingInvites={pendingInvites}
        sentPendingEmailTags={sentPendingEmailTags}
        inviteStats={inviteStats}
        onResendInvite={resendInvite}
        onCancelInvite={cancelInvite}
        onBulkAcceptAll={bulkAcceptAll}
        onBulkAcceptFromFriend={bulkAcceptFromFriend}
        onAddSong={addSongToShow}
        onRateSong={updateSongRating}
        onCommentSong={updateSongComment}
        onDeleteSong={deleteSong}
        onRateShow={updateShowRating}
        onCommentShow={updateShowComment}
        onBatchRate={batchRateUnrated}
        onTagFriends={(show) => setTagFriendsShow(show)}
        onRateVenue={(show) => setVenueRatingShow(show)}
        allShows={shows}
      />
    </>
  );
}
