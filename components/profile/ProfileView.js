'use client';
import Link from 'next/link';
import { useState, useEffect, useMemo, useRef } from 'react';
import { User, Mail, Calendar, Music, MapPin, Star, Trophy, Edit2, Save, X, Camera, Trash2, MailX, LogOut, MessageSquare, Eye, ChevronDown, Info, Bell, BellRing, Sparkles, Globe, Lock, ExternalLink, Copy, Check } from 'lucide-react';
import { Button, Card, Badge, Input, Modal } from '@/components/ui';
import { doc, updateDoc, getDoc } from 'firebase/firestore';
import { updateProfile, signOut } from 'firebase/auth';
import { db, auth } from '@/lib/firebase';
import { apiFetch, authedFetch } from '@/lib/api';
import { applyShareActivity } from '@/lib/activityFeed';
import { artistColor, parseDate } from '@/lib/utils';
import { claimHandle, handleFormatError, normalizeHandle, saveDisplayName } from '@/lib/handles';
import { contentProblem } from '@/lib/contentFilter';
import { publicProfileUrl, openExternalUrl, externalLinkClick } from '@/lib/publicProfile';
import BlockedAccountsSection from '@/components/moderation/BlockedAccountsSection';
import NotificationSettings from '@/components/notifications/NotificationSettings';
import { forgetPushToken } from '@/lib/pushAlerts';
import { appleTokenForDeletion, appleProviderUid } from '@/lib/appleRevocation';
import { performSignOut } from '@/lib/signOutFlow';
import { nativeSignOut } from '@/lib/native-auth';
import { clearSignedInHint } from '@/lib/signedInHint';
import TourInfoModal from '@/components/TourInfoModal';
import FollowBandButton from '@/components/artists/FollowBandButton';
import { compareShowDates, showYear, formatDate as formatShowDay } from '@/lib/showDate';
import { countVenues } from '@/lib/venueCount';
import ExportDataCard from '@/components/profile/ExportDataCard';
import { computeUserStats, formatAverageRating } from '@/lib/stats';
import { shouldShowUserCount } from '@/lib/userCount';
import { uploadProfilePhoto } from '@/lib/profilePhoto';

export default function ProfileView({ user, shows, userRank, headlineStats = null, totalUsers = null, onProfileUpdate, onViewShow, friends = [], favoriteArtists = [], onToggleFavoriteArtist }) {
  const [isEditing, setIsEditing] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [photoURL, setPhotoURL] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [photoUploading, setPhotoUploading] = useState(false);
  const photoInputRef = useRef(null);
  const [memberSince, setMemberSince] = useState(null);

  // Email opt-out state
  // Both are opt-OUT flags on the server; the switches below show the
  // positive ("you get these") so on means on.
  const [emailOptOut, setEmailOptOut] = useState(false);
  const [announcementsOptOut, setAnnouncementsOptOut] = useState(false);
  const [emailOptOutLoading, setEmailOptOutLoading] = useState(false);
  const [emailPrefsError, setEmailPrefsError] = useState('');

  // Public profile state — off by default for every user, always.
  const [handle, setHandle] = useState(null);
  const [publicProfile, setPublicProfile] = useState(false);

  // Friend activity feed — on by default (opt-out), unlike Public Profile.
  // Read by the server before it writes any of your activity entries
  // (netlify/functions/lib/activityLog.js), and by friends.js `activity`.
  const [shareActivity, setShareActivity] = useState(true);
  const [shareActivityLoading, setShareActivityLoading] = useState(false);
  // On the community leaderboard unless turned off (5.60.1); a profile
  // without the field is on, which is how every account behaved before.
  const [showOnLeaderboard, setShowOnLeaderboard] = useState(true);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [handleInput, setHandleInput] = useState('');
  const [handleSaving, setHandleSaving] = useState(false);
  const [handleError, setHandleError] = useState('');
  const [publicToggleLoading, setPublicToggleLoading] = useState(false);
  const [showPublicPreview, setShowPublicPreview] = useState(false);

  // Account deletion state
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  // Comments state. The list starts collapsed (5.60.52): with every note
  // ever written it pushed the settings below it a long way down.
  const [myCommentsPage, setMyCommentsPage] = useState(1);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [tourInfoArtist, setTourInfoArtist] = useState(null);
  const COMMENTS_PER_PAGE = 20;

  useEffect(() => {
    if (user) {
      setDisplayName(user.displayName || '');
      setPhotoURL(user.photoURL || '');

      // Load member since date and email preferences from Firestore
      const loadProfile = async () => {
        const profileRef = doc(db, 'userProfiles', user.uid);
        const profile = await getDoc(profileRef);
        if (profile.exists()) {
          if (profile.data().createdAt) {
            setMemberSince(profile.data().createdAt.toDate());
          }
          setEmailOptOut(profile.data().emailOptOut || false);
          setAnnouncementsOptOut(profile.data().announcementsOptOut || false);
          setHandle(profile.data().handle || null);
          setPublicProfile(profile.data().publicProfile || false);
          setShareActivity(profile.data().shareActivity !== false);
          setShowOnLeaderboard(profile.data().showOnLeaderboard !== false);
        }
      };
      loadProfile();

      // The server's answer wins over the profile doc: it also counts an
      // address-level unsubscribe from before this account existed.
      const loadEmailPrefs = async () => {
        try {
          const token = await auth.currentUser.getIdToken();
          const res = await apiFetch('/api/email-preferences', { headers: { Authorization: `Bearer ${token}` } });
          if (!res.ok) return;
          const prefs = await res.json();
          setEmailOptOut(prefs.emailOptOut === true);
          setAnnouncementsOptOut(prefs.announcementsOptOut === true);
        } catch { /* keep the profile doc's values */ }
      };
      if (auth.currentUser) loadEmailPrefs();
    }
  }, [user]);

  // The headline numbers: the server's userStats when the page passes it
  // in, else lib/stats over the same shows. One definition (5.59.15).
  const headline = headlineStats || computeUserStats(shows);
  const stats = {
    totalShows: headline.showCount,
    totalSongs: headline.songCount,
    ratedSongs: headline.ratedSongCount,
    uniqueVenues: headline.venueCount,
    uniqueArtists: headline.bandCount,
    avgShowRating: headline.avgShowRating,
  };

  // Extract all user's comments (show notes + song notes)
  const myComments = useMemo(() => {
    const comments = [];
    shows.forEach(show => {
      if (show.comment && show.comment.trim()) {
        comments.push({
          type: 'show',
          text: show.comment,
          show,
          date: show.date,
          songName: null,
        });
      }
      (show.setlist || []).forEach(song => {
        if (song.comment && song.comment.trim()) {
          comments.push({
            type: 'song',
            text: song.comment,
            show,
            date: show.date,
            songName: song.name,
          });
        }
      });
    });
    comments.sort((a, b) => compareShowDates(b.date, a.date));
    return comments;
  }, [shows]);

  const handleSave = async () => {
    if (!user?.uid) return;

    // A display name is shown next to every comment, photo and activity
    // item this user posts, so it is user-generated content in the sense
    // Guideline 1.2 means and goes through the same filter as a comment.
    const nameProblem = contentProblem(displayName);
    if (nameProblem) {
      setError(nameProblem);
      return;
    }

    setSaving(true);
    setError('');

    try {
      // The name goes through the server, which runs the same filter and
      // is the only writer firestore.rules still allows for displayName
      // and firstName. It throws with the inline message on a rejection,
      // so an unfiltered name never reaches Firebase Auth below either.
      await saveDisplayName(displayName);

      await updateProfile(auth.currentUser, {
        displayName: displayName.trim(),
        photoURL: photoURL.trim() || null
      });

      // photoURL stays a direct write — it is a URL the client already
      // uploaded to Storage, not free text, and the rules still allow it.
      const profileRef = doc(db, 'userProfiles', user.uid);
      await updateDoc(profileRef, { photoURL: photoURL.trim() });

      onProfileUpdate?.({ displayName: displayName.trim(), photoURL: photoURL.trim() });
      setIsEditing(false);
    } catch (err) {
      console.error('Failed to update profile:', err);
      setError('Failed to update profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  // The picture is uploaded as soon as it's chosen and shown in the avatar;
  // Save writes it to the profile like a pasted link (lib/profilePhoto.js).
  const handlePhotoChosen = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file || !user?.uid) return;
    setPhotoUploading(true);
    setError('');
    try {
      setPhotoURL(await uploadProfilePhoto(file, user.uid));
    } catch (err) {
      console.error('Profile photo upload failed:', err);
      setError(err?.message || 'That picture couldn’t be uploaded. Please try again.');
    } finally {
      setPhotoUploading(false);
    }
  };

  const handleCancel = () => {
    setDisplayName(user?.displayName || '');
    setPhotoURL(user?.photoURL || '');
    setIsEditing(false);
    setError('');
  };

  // field: 'emailOptOut' | 'announcementsOptOut'; optOut: the new value.
  const updateEmailPref = async (field, optOut) => {
    if (!user?.uid) return;
    setEmailOptOutLoading(true);
    setEmailPrefsError('');
    try {
      const token = await auth.currentUser.getIdToken();
      const res = await apiFetch('/api/email-preferences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ [field]: optOut }),
      });
      if (!res.ok) throw new Error('Failed to update preferences');
      const prefs = await res.json();
      setEmailOptOut(prefs.emailOptOut === true);
      setAnnouncementsOptOut(prefs.announcementsOptOut === true);
    } catch (err) {
      console.error('Failed to update email preferences:', err);
      setEmailPrefsError("Couldn't save that change. Please try again.");
    } finally {
      setEmailOptOutLoading(false);
    }
  };

  const [copiedProfileLink, setCopiedProfileLink] = useState(false);
  const handleCopyProfileLink = async () => {
    try {
      await navigator.clipboard.writeText(publicProfileUrl(handle));
      setCopiedProfileLink(true);
      setTimeout(() => setCopiedProfileLink(false), 2000);
    } catch {
      // Clipboard blocked (permissions, insecure context): the link is
      // still right there to open or copy by hand.
    }
  };

  const handleClaimHandle = async () => {
    if (!user?.uid) return;
    const formatError = handleFormatError(handleInput);
    if (formatError) {
      setHandleError(formatError);
      return;
    }
    setHandleSaving(true);
    setHandleError('');
    try {
      await claimHandle(user.uid, handleInput);
      setHandle(normalizeHandle(handleInput));
      setHandleInput('');
    } catch (err) {
      setHandleError(err.message || 'Failed to claim handle. Please try again.');
    } finally {
      setHandleSaving(false);
    }
  };

  const handlePublicProfileToggle = async () => {
    if (!user?.uid || !handle) return;
    setPublicToggleLoading(true);
    const newValue = !publicProfile;
    try {
      await updateDoc(doc(db, 'userProfiles', user.uid), { publicProfile: newValue });
      setPublicProfile(newValue);
    } catch (err) {
      console.error('Failed to update public profile setting:', err);
    } finally {
      setPublicToggleLoading(false);
    }
  };

  const handleShareActivityToggle = async () => {
    if (!user?.uid) return;
    setShareActivityLoading(true);
    const newValue = !shareActivity;
    try {
      await updateDoc(doc(db, 'userProfiles', user.uid), { shareActivity: newValue });
      setShareActivity(newValue);
      await applyShareActivity(newValue);
    } catch (err) {
      console.error('Failed to update activity sharing setting:', err);
    } finally {
      setShareActivityLoading(false);
    }
  };

  // Off: the server takes you off the community boards at once (via
  // recompute-my-stats) and leaves you off every rebuild. On: you're back
  // on the next rebuild (every 6 hours). Your own rank is unchanged.
  const handleLeaderboardToggle = async () => {
    if (!user?.uid) return;
    setLeaderboardLoading(true);
    const newValue = !showOnLeaderboard;
    try {
      await updateDoc(doc(db, 'userProfiles', user.uid), { showOnLeaderboard: newValue });
      setShowOnLeaderboard(newValue);
      authedFetch('/.netlify/functions/recompute-my-stats', { method: 'POST' }).catch(() => {});
    } catch (err) {
      console.error('Failed to update leaderboard setting:', err);
    } finally {
      setLeaderboardLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!user?.uid) return;
    // No typed confirmation. Opening this modal from Profile is already a
    // deliberate two-step act, and the Firebase ID token is what actually
    // authorises the deletion server-side — the typing only ever added
    // friction. It also required an on-screen keyboard, which on iOS covered
    // the confirm button and made deletion impossible to complete at all. A
    // destructive action nobody can finish is worse than one that is easy to
    // finish deliberately.
    setDeleteLoading(true);
    setDeleteError('');

    try {
      // Apple accounts: ask Apple for a fresh token so delete-account can
      // revoke it (B-11). Backing out of Apple's sheet cancels the deletion;
      // anything else Apple does wrong doesn't stop it.
      let apple = null;
      try {
        apple = await appleTokenForDeletion(auth.currentUser);
      } catch (err) {
        if (err?.code === 'apple/cancelled') {
          setDeleteLoading(false);
          setDeleteError('Deletion cancelled. Confirm with Apple to delete your account.');
          return;
        }
      }
      if (apple?.skipped) console.warn('[delete-account] Apple token not revoked:', apple.skipped);

      const token = await auth.currentUser.getIdToken();
      const res = await apiFetch('/api/delete-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          confirmText: 'DELETE',
          ...(apple?.token ? { appleToken: apple.token, appleTokenType: apple.tokenType } : {}),
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Deletion failed');
      }

      // The account is gone on the server. Sign out here the same way
      // Logout does (lib/signOutFlow.js): every step time-limited and
      // best-effort, so this always ends on the signed-out screen. Until
      // 5.59.14 the push cleanup never settled on iOS and the screen stayed
      // on "Deleting…" after a successful deletion.
      await performSignOut({
        beforeSignOut: () => forgetPushToken(),
        webSignOut: () => signOut(auth),
        nativeSignOut: () => nativeSignOut(),
        clearLocal: () => clearSignedInHint(),
        navigate: () => { window.location.href = '/'; },
      });
    } catch (err) {
      console.error('Account deletion failed:', err);
      setDeleteError(err.message || 'Failed to delete account. Please try again.');
      setDeleteLoading(false);
    }
  };

  const formatDate = (date) => {
    if (!date) return 'Unknown';
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  };

  const formatShowDate = (dateStr) => formatShowDay(dateStr, { month: 'short', day: 'numeric', year: 'numeric' });

  // Compute stats per favorite artist
  const favoriteArtistStats = useMemo(() => {
    return favoriteArtists.map(fav => {
      const artistShows = shows.filter(s => s.artist === fav.name);
      const lastShow = artistShows.sort((a, b) => compareShowDates(b.date, a.date))[0];
      return {
        ...fav,
        showCount: artistShows.length,
        lastSeen: lastShow?.date || null,
        lastVenue: lastShow?.venue || null,
      };
    });
  }, [favoriteArtists, shows]);

  const paginatedMyComments = myComments.slice(0, myCommentsPage * COMMENTS_PER_PAGE);

  // Exactly the fields the live public page will show — shows/artists/venues
  // counts, years active, and a recent-shows list — computed here so the
  // "preview as strangers would see it" is honest, not decorative. Notes,
  // photos, wishlists, and friend lists never enter this computation.
  const publicPreview = useMemo(() => {
    const years = new Set(shows.map(s => showYear(s.date)).filter(Boolean));
    const sorted = shows.slice().sort((a, b) => parseDate(b.date) - parseDate(a.date));
    return {
      showCount: shows.length,
      artistCount: new Set(shows.map(s => s.artist)).size,
      venueCount: countVenues(shows),
      yearsActive: years.size,
      recentShows: sorted.slice(0, 5),
    };
  }, [shows]);

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Profile Header */}
      <Card padding="md">
        <div className="flex items-start gap-6">
          <div className="relative">
            {photoURL || user?.photoURL ? (
              <img
                src={photoURL || user?.photoURL}
                alt=""
                className="w-24 h-24 rounded-2xl object-cover"
                onError={(e) => {
                  e.target.style.display = 'none';
                  e.target.nextSibling.style.display = 'flex';
                }}
              />
            ) : null}
            <div
              className={`w-24 h-24 rounded-2xl bg-gradient-to-br from-brand to-amber flex items-center justify-center ${photoURL || user?.photoURL ? 'hidden' : ''}`}
            >
              <User className="w-12 h-12 text-primary" />
            </div>
            {isEditing && (
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                disabled={photoUploading || saving}
                className="absolute inset-0 bg-black/50 rounded-2xl flex flex-col items-center justify-center gap-1 text-primary text-xs font-medium disabled:opacity-70"
                aria-label="Upload a profile photo"
              >
                {photoUploading
                  ? <span className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" aria-hidden="true" />
                  : <Camera className="w-6 h-6" aria-hidden="true" />}
                <span>{photoUploading ? 'Uploading' : 'Upload'}</span>
              </button>
            )}
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handlePhotoChosen}
            />
          </div>

          <div className="flex-1">
            {isEditing ? (
              <div className="space-y-3">
                <Input
                  type="text"
                  value={displayName}
                  onChange={(e) => { setDisplayName(e.target.value); if (error) setError(''); }}
                  placeholder="Display name"
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    icon={Camera}
                    onClick={() => photoInputRef.current?.click()}
                    disabled={photoUploading || saving}
                    loading={photoUploading}
                  >
                    {photoUploading ? 'Uploading…' : 'Upload a photo'}
                  </Button>
                  {photoURL && (
                    <Button variant="ghost" icon={Trash2} onClick={() => setPhotoURL('')} disabled={photoUploading || saving}>
                      Remove photo
                    </Button>
                  )}
                </div>
                <Input
                  type="url"
                  value={photoURL}
                  onChange={(e) => setPhotoURL(e.target.value)}
                  placeholder="Or paste a photo link (optional)"
                />
                {error && <p className="text-danger text-sm">{error}</p>}
                <div className="flex gap-2">
                  <Button
                    variant="primary"
                    icon={Save}
                    onClick={handleSave}
                    disabled={saving || photoUploading}
                    loading={saving}
                  >
                    {saving ? 'Saving...' : 'Save'}
                  </Button>
                  <Button
                    variant="ghost"
                    icon={X}
                    onClick={handleCancel}
                    disabled={saving}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-bold text-primary">
                    {user?.displayName || 'Anonymous'}
                  </h2>
                  <Button variant="ghost" size="sm" icon={Edit2} onClick={() => setIsEditing(true)}>
                    Edit
                  </Button>
                </div>
                <div className="flex items-center gap-2 text-secondary mt-1">
                  <Mail className="w-4 h-4" />
                  <span className="text-sm">{user?.email}</span>
                </div>
                <div className="flex items-center gap-2 text-secondary mt-1">
                  <Calendar className="w-4 h-4" />
                  <span className="text-sm">Member since {formatDate(memberSince)}</span>
                </div>
              </>
            )}
          </div>
        </div>
      </Card>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <StatCard icon={<Music className="w-5 h-5" />} label="Shows" value={stats.totalShows} color="emerald" />
        <StatCard icon={<Music className="w-5 h-5" />} label="Songs Heard" value={stats.totalSongs} color="teal" />
        <StatCard icon={<Star className="w-5 h-5" />} label="Songs Rated" value={stats.ratedSongs} color="amber" />
        <StatCard icon={<MapPin className="w-5 h-5" />} label="Venues" value={stats.uniqueVenues} color="cyan" />
        <StatCard icon={<User className="w-5 h-5" />} label="Artists" value={stats.uniqueArtists} color="purple" />
        <StatCard icon={<Trophy className="w-5 h-5" />} label="Rank" value={userRank ? `#${userRank.rank}` : '-'} subtext={userRank && shouldShowUserCount(totalUsers) ? `of ${userRank.total}` : ''} color="amber" />
      </div>

      {/* Average Rating */}
      {stats.avgShowRating && (
        <Card padding="md">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-primary">Average Show Rating</h3>
              <p className="text-secondary text-sm">Based on {shows.filter(s => s.rating).length} rated shows</p>
            </div>
            <div className="flex items-center gap-2">
              <Star className="w-6 h-6 text-brand fill-amber" />
              <span className="text-3xl font-bold text-primary">{formatAverageRating(stats.avgShowRating)}</span>
              <span className="text-secondary">/10</span>
            </div>
          </div>
        </Card>
      )}

      {/* Bands you follow (userProfiles.favoriteArtists) */}
      <Card padding="none" className="overflow-hidden">
        <div className="px-6 pt-5 pb-3">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-brand/10 flex items-center justify-center">
              <BellRing className="w-5 h-5 text-brand" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-primary">Bands you follow</h3>
              <p className="text-xs text-muted">We email you when they announce a tour, or a date at a venue on your bucket list</p>
            </div>
          </div>
        </div>
        <div className="px-6 pb-5">
          {favoriteArtistStats.length === 0 ? (
            <div className="text-center py-6">
              <Bell className="w-10 h-10 text-muted mx-auto mb-3" />
              <p className="text-muted text-sm">You don't follow any bands yet.</p>
              <p className="text-muted text-xs mt-1">Tap the bell on any show, or next to a band in Stats, to follow them.</p>
            </div>
          ) : (
            <div className="space-y-2">
              <Link href="/tour-dates/" className="inline-flex items-center min-h-touch md:fine:min-h-0 text-sm font-semibold text-brand hover:underline">
                See their upcoming tour dates
              </Link>
              {favoriteArtistStats.map(artist => (
                <Card key={artist.name} padding="none" className="flex items-center justify-between px-4 py-3">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: artistColor(artist.name) }} />
                    <div className="min-w-0">
                      <span className="font-medium text-primary text-sm">{artist.name}</span>
                      <div className="flex items-center gap-3 text-xs text-muted mt-0.5">
                        <span>{artist.showCount} show{artist.showCount !== 1 ? 's' : ''}</span>
                        {artist.lastSeen && <span>Last: {formatShowDate(artist.lastSeen)}</span>}
                        {artist.lastVenue && <span className="truncate hidden sm:inline">{artist.lastVenue}</span>}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {artist.mbid && (
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={Info}
                        onClick={() => setTourInfoArtist(artist)}
                      >
                        Tour Info
                      </Button>
                    )}
                    {onToggleFavoriteArtist && <FollowBandButton artist={artist.name} />}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </Card>

      {/* My Comments Section: collapsed until opened (5.60.52). */}
      <Card padding="none" className="overflow-hidden">
        <button
          type="button"
          onClick={() => setCommentsOpen(o => !o)}
          aria-expanded={commentsOpen}
          aria-controls="my-comments-list"
          className="w-full px-6 py-5 flex items-center gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 rounded-2xl"
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-brand to-amber flex items-center justify-center">
            <MessageSquare className="w-5 h-5 text-primary" />
          </div>
          <h3 className="text-lg font-semibold text-primary">My Comments</h3>
          {myComments.length > 0 && (
            <span className="bg-brand-subtle text-brand px-2 py-0.5 rounded-full text-xs">{myComments.length}</span>
          )}
          <ChevronDown
            aria-hidden="true"
            className={`w-5 h-5 text-muted ml-auto transition-transform ${commentsOpen ? 'rotate-180' : ''}`}
          />
        </button>

        {commentsOpen && (
        <div id="my-comments-list" className="px-6 pb-5">
          <div className="space-y-3">
            {myComments.length === 0 ? (
              <div className="text-center py-8">
                <MessageSquare className="w-10 h-10 text-muted mx-auto mb-3" />
                <p className="text-muted text-sm">No comments yet. Add notes to your shows to remember the details!</p>
              </div>
            ) : (
              <>
                {paginatedMyComments.map((comment, i) => (
                  <Card key={`${comment.show?.id}-${comment.songName || 'show'}-${i}`} padding="none" className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 text-xs text-muted mb-1.5">
                          <Badge tone={comment.type === 'show' ? 'navy' : 'amber'} size="sm">
                            {comment.type === 'show' ? 'Show Note' : 'Song Note'}
                          </Badge>
                          <span>{formatShowDate(comment.date)}</span>
                        </div>
                        <p className="text-primary text-sm leading-relaxed">{comment.text}</p>
                        <div className="mt-2 text-xs text-secondary">
                          <span className="font-medium text-primary">{comment.show?.artist}</span>
                          {comment.songName && <span> &middot; {comment.songName}</span>}
                          <span> &middot; {comment.show?.venue}</span>
                        </div>
                      </div>
                      {onViewShow && comment.show?.id && (
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={Eye}
                          onClick={() => onViewShow(comment.show)}
                        >
                          View Show
                        </Button>
                      )}
                    </div>
                  </Card>
                ))}
                {myComments.length > paginatedMyComments.length && (
                  <Button
                    variant="ghost"
                    full
                    onClick={() => setMyCommentsPage(p => p + 1)}
                  >
                    Show more ({myComments.length - paginatedMyComments.length} remaining)
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
        )}
      </Card>

      {/* Help & support. Guideline 1.2 requires published contact
          information; the footer carries it on every page for people
          without an account, and this is the signed-in equivalent, next to
          the moderation controls it is most likely to be needed alongside. */}
      <Card padding="md" className="mt-6">
        <h3 className="text-lg font-semibold text-primary mb-2 flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-brand" />
          Help &amp; support
        </h3>
        <p className="text-sm text-secondary mb-3">
          Something broken, or something you need to report that you can’t reach with the
          flag icon? Email{' '}
          <a href="mailto:support@mysetlists.net" className="text-brand underline">
            support@mysetlists.net
          </a>
          . Moderation reports are answered within 24 hours.
        </p>
        <div className="flex flex-wrap gap-3 text-sm">
          <a href="/terms#community-guidelines" className="text-brand underline">Community Guidelines</a>
          <a href="/how-to-use" className="text-brand underline">How to use MySetlists</a>
          <a href="/feedback" className="text-brand underline">Send feedback</a>
        </div>
      </Card>

      {/* Blocked accounts — the undo for a block, which Guideline 1.2
          requires to exist somewhere the user can find it. */}
      <BlockedAccountsSection />

      {/* Notification Settings */}
      <NotificationSettings userId={user?.uid} />

      {/* Public Profile — off by default for every user. */}
      <Card padding="md">
        <h3 className="text-lg font-semibold text-primary mb-2 flex items-center gap-2">
          {publicProfile ? <Globe className="w-5 h-5 text-brand" /> : <Lock className="w-5 h-5 text-brand" />}
          Public Profile
        </h3>
        <p className="text-secondary text-sm mb-4">
          {publicProfile
            ? 'Your profile is public. Anyone with the link below can see the shows, dates, venues, artists, and setlists you\'ve logged, and your own ratings.'
            : 'Off by default. Turning this on makes a page at mysetlists.net/u/'.concat(handle || '{handle}', ' visible to anyone, showing the shows, dates, venues, artists, setlists, and your own ratings you\'ve logged. Your notes, photos, venue notes, home location, email, wishlist, and friend list are never made public, no matter what.')}
        </p>

        {!handle ? (
          <div className="space-y-2">
            <div className="flex gap-2">
              <Input
                type="text"
                value={handleInput}
                onChange={(e) => setHandleInput(e.target.value.toLowerCase())}
                placeholder="pick-a-handle"
                disabled={handleSaving}
                className="flex-1"
              />
              <Button variant="secondary" onClick={handleClaimHandle} disabled={handleSaving || !handleInput.trim()} loading={handleSaving}>
                Claim
              </Button>
            </div>
            {handleError && <p className="text-danger text-sm">{handleError}</p>}
            <p className="text-muted text-xs">
              3-20 characters, lowercase letters/numbers/underscores only. This cannot be changed once set, so choose carefully.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2 text-sm min-w-0">
                <span className="text-secondary">Your page:</span>
                {/* A real link only while the page is actually public —
                    while private, /u/{handle} is a "not found" page. */}
                {publicProfile ? (
                  <a
                    href={publicProfileUrl(handle)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => externalLinkClick(e, publicProfileUrl(handle))}
                    className="font-mono text-brand underline truncate"
                  >
                    mysetlists.net/u/{handle}
                  </a>
                ) : (
                  <span className="font-mono text-primary truncate">mysetlists.net/u/{handle}</span>
                )}
              </div>
              <div className="flex items-center gap-1 flex-wrap">
                {publicProfile && (
                  <>
                    <Button variant="ghost" size="sm" icon={ExternalLink} onClick={() => openExternalUrl(publicProfileUrl(handle))}>
                      Open
                    </Button>
                    <Button variant="ghost" size="sm" icon={copiedProfileLink ? Check : Copy} onClick={handleCopyProfileLink}>
                      {copiedProfileLink ? 'Copied' : 'Copy link'}
                    </Button>
                  </>
                )}
                <Button variant="ghost" size="sm" icon={Eye} onClick={() => setShowPublicPreview(true)}>
                  Preview
                </Button>
              </div>
            </div>
            <label className="flex items-start gap-3 cursor-pointer group">
              <input
                type="checkbox"
                checked={publicProfile}
                onChange={handlePublicProfileToggle}
                disabled={publicToggleLoading}
                className="mt-1 w-4 h-4 rounded border-active bg-hover text-brand focus:ring-brand/50 focus:ring-offset-0 cursor-pointer"
              />
              <span className="text-primary text-sm font-medium group-hover:text-brand transition-colors">
                Make my profile public
              </span>
            </label>
            {publicToggleLoading && <p className="text-muted text-xs">Saving...</p>}
          </div>
        )}
      </Card>

      {/* Friend Activity Feed — on by default for every user, unlike Public Profile. */}
      <Card padding="md">
        <h3 className="text-lg font-semibold text-primary mb-2 flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-brand" />
          Activity Feed
        </h3>
        <p className="text-secondary text-sm mb-4">
          When you add a show or rate one, friends who follow your activity see it in their feed. This never includes notes, photos, or anything not covered by Public Profile above — just that you added or rated a show.
        </p>
        <label className="flex items-start gap-3 cursor-pointer group">
          <input
            type="checkbox"
            checked={shareActivity}
            onChange={handleShareActivityToggle}
            disabled={shareActivityLoading}
            className="mt-1 w-4 h-4 rounded border-active bg-hover text-brand focus:ring-brand/50 focus:ring-offset-0 cursor-pointer"
          />
          <span className="text-primary text-sm font-medium group-hover:text-brand transition-colors">
            Show my activity to friends
          </span>
        </label>
        {shareActivityLoading && <p className="text-muted text-xs mt-2">Saving...</p>}
      </Card>

      {/* Community leaderboard opt-out (5.60.1) — on by default, as before. */}
      <Card padding="md">
        <h3 className="text-lg font-semibold text-primary mb-2 flex items-center gap-2">
          <Trophy className="w-5 h-5 text-brand" />
          Community Leaderboard
        </h3>
        <p className="text-secondary text-sm mb-4">
          The Community page lists the people with the most shows and the most rated songs, by first name. Turn this off to leave those lists. You can still see the page, and your own rank stays on your profile.
        </p>
        <label className="flex items-start gap-3 cursor-pointer group">
          <input
            type="checkbox"
            checked={showOnLeaderboard}
            onChange={handleLeaderboardToggle}
            disabled={leaderboardLoading}
            className="mt-1 w-4 h-4 rounded border-active bg-hover text-brand focus:ring-brand/50 focus:ring-offset-0 cursor-pointer"
          />
          <span className="text-primary text-sm font-medium group-hover:text-brand transition-colors">
            Show me on the community leaderboard
          </span>
        </label>
        {leaderboardLoading && <p className="text-muted text-xs mt-2">Saving...</p>}
      </Card>

      {/* Public Profile Preview Modal — exactly what the fields above claim: shows,
          artists, venues, years active, and a recent-shows list. Never notes,
          photos, wishlists, or friend lists. */}
      <Modal open={showPublicPreview} onClose={() => setShowPublicPreview(false)} title="Preview — what strangers would see" size="md">
        <div className="space-y-4">
          <div>
            <h2 className="text-xl font-bold text-primary">{user?.displayName || 'Anonymous'}</h2>
            <p className="text-sm text-muted font-mono">mysetlists.net/u/{handle}</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Card padding="sm"><div className="text-xl font-bold text-primary">{publicPreview.showCount}</div><div className="text-xs text-muted">Shows</div></Card>
            <Card padding="sm"><div className="text-xl font-bold text-primary">{publicPreview.artistCount}</div><div className="text-xs text-muted">Artists</div></Card>
            <Card padding="sm"><div className="text-xl font-bold text-primary">{publicPreview.venueCount}</div><div className="text-xs text-muted">Venues</div></Card>
            <Card padding="sm"><div className="text-xl font-bold text-primary">{publicPreview.yearsActive}</div><div className="text-xs text-muted">Years</div></Card>
          </div>
          <div>
            <h3 className="text-sm font-bold text-primary mb-2">Recent shows</h3>
            <div className="space-y-1.5">
              {publicPreview.recentShows.map(s => (
                <div key={s.id} className="text-sm text-secondary">
                  <span className="text-primary font-medium">{s.artist}</span> — {formatShowDate(s.date)} · {s.venue}
                </div>
              ))}
              {publicPreview.recentShows.length === 0 && <p className="text-sm text-muted">No shows logged yet.</p>}
            </div>
          </div>
          <p className="text-xs text-muted border-t border-subtle pt-3">
            This preview shows exactly what the public page includes — shows, dates, venues, artists, setlists, and your own ratings. It never includes notes, photos, venue notes, your home location, wishlist, or friend list.
          </p>
        </div>
      </Modal>

      {/* Email Preferences */}
      <Card padding="md">
        <h3 className="text-lg font-semibold text-primary mb-4 flex items-center gap-2">
          <MailX className="w-5 h-5 text-brand" />
          Email Preferences
        </h3>
        <div className="space-y-4">
          <label className={`flex items-start gap-3 group ${emailOptOut ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}>
            <input
              type="checkbox"
              checked={!emailOptOut && !announcementsOptOut}
              onChange={(e) => updateEmailPref('announcementsOptOut', !e.target.checked)}
              disabled={emailOptOutLoading || emailOptOut}
              className="mt-1 w-4 h-4 rounded border-active bg-hover text-brand focus:ring-brand/50 focus:ring-offset-0 cursor-pointer disabled:cursor-not-allowed"
            />
            <div>
              <span className="text-primary text-sm font-medium group-hover:text-brand transition-colors">
                Product news & announcements
              </span>
              <p className="text-secondary text-xs mt-0.5">
                {emailOptOut
                  ? 'Off because all emails are turned off.'
                  : 'New features, app releases and other news from MySetlists. Only occasionally.'}
              </p>
            </div>
          </label>
          <label className="flex items-start gap-3 cursor-pointer group">
            <input
              type="checkbox"
              checked={!emailOptOut}
              onChange={(e) => updateEmailPref('emailOptOut', !e.target.checked)}
              disabled={emailOptOutLoading}
              className="mt-1 w-4 h-4 rounded border-active bg-hover text-brand focus:ring-brand/50 focus:ring-offset-0 cursor-pointer"
            />
            <div>
              <span className="text-primary text-sm font-medium group-hover:text-brand transition-colors">
                All emails
              </span>
              <p className="text-secondary text-xs mt-0.5">
                Tags, invites, replies and other activity emails, plus announcements. Turn this off to stop every email from MySetlists. Essential account emails (password resets) will still be sent.
              </p>
            </div>
          </label>
        </div>
        {emailOptOutLoading && (
          <p className="text-muted text-xs mt-2">Saving...</p>
        )}
        {emailPrefsError && (
          <p className="text-danger text-xs mt-2">{emailPrefsError}</p>
        )}
      </Card>

      <ExportDataCard />

      {/* Delete Account */}
      <Card padding="md" className="border-danger/20">
        <h3 className="text-lg font-semibold text-primary mb-2 flex items-center gap-2">
          <Trash2 className="w-5 h-5 text-danger" />
          Delete Account
        </h3>
        <p className="text-secondary text-sm mb-4">
          Permanently delete your account and all associated data. This action cannot be undone.
        </p>
        <Button
          variant="danger"
          icon={Trash2}
          onClick={() => setShowDeleteModal(true)}
        >
          Delete My Account
        </Button>
      </Card>

      {/* Delete Account Modal */}
      <Modal
        open={showDeleteModal}
        onClose={() => {
          setShowDeleteModal(false);
          setDeleteError('');
        }}
        title="Delete your account?"
        size="sm"
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => {
                setShowDeleteModal(false);
                setDeleteError('');
              }}
              disabled={deleteLoading}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              icon={Trash2}
              onClick={handleDeleteAccount}
              disabled={deleteLoading}
              loading={deleteLoading}
            >
              {deleteLoading ? 'Deleting...' : 'Yes, delete everything'}
            </Button>
          </>
        }
      >
        <p className="text-secondary text-sm mb-4">
          This permanently deletes the account for{' '}
          <strong className="text-primary">{user?.email}</strong> — every show,
          rating and note you have logged, your comments, photos and videos,
          your lists, and your username. It is not a deactivation and it cannot
          be undone.
        </p>
        <p className="text-secondary text-sm mb-4">
          You will be signed out immediately and will not be able to sign back
          in with this account.
        </p>
        {appleProviderUid(user) !== null && (
          <p className="text-secondary text-sm mb-4">
            Apple will ask you to confirm once more, so MySetlists can be
            removed from the apps that use your Apple ID.
          </p>
        )}
        {deleteError && (
          <p className="text-danger text-sm mb-4">{deleteError}</p>
        )}
      </Modal>

      {/* Tour Info Modal */}
      {tourInfoArtist && (
        <TourInfoModal
          artistName={tourInfoArtist.name}
          mbid={tourInfoArtist.mbid}
          onClose={() => setTourInfoArtist(null)}
        />
      )}
    </div>
  );
}

function StatCard({ icon, label, value, subtext, color }) {
  const colorClasses = {
    emerald: 'from-brand to-brand',
    teal: 'from-amber to-amber',
    amber: 'from-brand to-brand',
    cyan: 'from-amber to-amber',
    purple: 'from-amber to-brand',
  };

  return (
    <Card padding="sm" className="cursor-default">
      <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${colorClasses[color]} flex items-center justify-center mb-3`}>
        <span className="text-primary">{icon}</span>
      </div>
      <div className="text-2xl font-bold text-primary">{value}</div>
      {subtext && <div className="text-sm text-muted">{subtext}</div>}
      <div className="text-sm text-secondary">{label}</div>
    </Card>
  );
}
