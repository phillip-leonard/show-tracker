// components/layout/Sidebar.jsx
//
// Refined version of your existing Sidebar — same props, same nav model,
// same dark-navy surface. Changes from the shipped version:
//   • Brand lockup uses the Pick+Wordmark components (cleaner than inline <img>)
//   • Active-state uses a solid left rail + subtle bg (was a 3px border)
//   • Search link styled as a proper input-looking affordance with ⌘K hint
//   • Badges use Badge primitive for consistency
//   • Keyboard-visible focus rings on all nav items
//
// Fully backwards-compatible: same function signature as current Sidebar.jsx.

'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Search, List, BarChart3, Shield, Coffee,
  LogOut, User, X, Heart, HelpCircle, ScrollText,
  Bookmark, GalleryVertical, Tent, Map, MessageSquare, Compass, Users, CalendarDays,
} from 'lucide-react';
import Pick from '../brand/Pick';
import Wordmark, { BRAND_LOCKUP } from '../brand/Wordmark';
import Badge from '../ui/Badge';
import { useDismissable } from '@/context/DismissStackContext';
import useDrawerSwipeClose from '@/hooks/useDrawerSwipeClose';
import useIsMobile from '@/hooks/useIsMobile';
import { isNativePlatform } from '@/lib/native-auth';
import { DISCOVER_NAV_ENABLED } from '@/lib/constants';

function getActiveId(pathname) {
  if (!pathname || pathname === '/') return 'shows';
  return pathname.replace(/^\//, '').split('/')[0] || 'shows';
}

export default function Sidebar({
  isAdmin,
  onLogout,
  userName,
  isOpen,
  onClose,
  isGuest,
  onCreateAccount,
  pendingNotificationCount = 0,
  unreadNotificationCount = 0,
}) {
  const pathname = usePathname() || '';
  const segment = getActiveId(pathname);

  // The mobile drawer is a dismissable overlay like any other, driven by the
  // isOpen/onClose pair AppShell and AppProviderWrapper already pass in — so
  // an edge swipe with the drawer open closes the drawer rather than
  // navigating the page behind it.
  useDismissable(!!isOpen, onClose, { id: 'nav-drawer' });

  // Leftward swipe-to-close. Close only: a right-edge open gesture would
  // collide with the back swipe.
  const isMobileViewport = useIsMobile();
  const { drawerRef } = useDrawerSwipeClose({
    isOpen: !!isOpen,
    onClose,
    enabled: isMobileViewport,
  });

  // Profile's badge folds together everything that needs the user's
  // attention there: pending friend requests/invites (pendingNotificationCount)
  // plus unread notifications (unreadNotificationCount) — Notifications no
  // longer has its own top-level nav entry (it moved under Profile, see
  // app/profile/page.jsx), so this is the one place that count now surfaces.
  const profileBadge = pendingNotificationCount + unreadNotificationCount;

  const primary = [
    { id: 'shows', label: 'My Shows', icon: List, href: '/' },
    { id: 'stats', label: 'Stats', icon: BarChart3, href: '/stats' },
    // Back in the sidebar in 5.60.1: it fell out in the March brand
    // refresh (2ed5bba), leaving only a landing-page footer link. Guests
    // see it too (read-only; adding a friend asks them to sign up).
    { id: 'community', label: 'Community', icon: Users, href: '/community' },
    // Hidden for now (5.60.2): flip DISCOVER_NAV_ENABLED in lib/constants.js.
    DISCOVER_NAV_ENABLED && !isGuest && { id: 'discover', label: 'Discover', icon: Compass, href: '/discover' },
    !isGuest && { id: 'tours', label: 'Tours', icon: Map, href: '/tours' },
    !isGuest && { id: 'tour-dates', label: 'Tour Dates', icon: CalendarDays, href: '/tour-dates' },
    !isGuest && { id: 'festivals', label: 'Festivals', icon: Tent, href: '/festivals' },
    !isGuest && { id: 'wishlist', label: 'Wishlist', icon: Heart, href: '/wishlist' },
    !isGuest && { id: 'bucket-list', label: 'Bucket List', icon: Bookmark, href: '/bucket-list' },
    !isGuest && { id: 'profile', label: 'Profile', icon: User, href: '/profile', badge: profileBadge },
    !isGuest && { id: 'setlist-photos', label: 'Setlist Photos', icon: GalleryVertical, href: '/setlist-photos' },
  ].filter(Boolean);

  const navItem = (id, href, Icon, label, { badge, beta, tone = 'default' } = {}) => {
    const active = segment === id;
    const toneCls =
      tone === 'danger'
        ? (active ? 'text-danger' : 'text-on-dark-muted hover:text-on-dark')
        : (active ? 'text-brand' : 'text-on-dark-muted hover:text-on-dark');
    return (
      <Link
        key={id}
        href={href}
        onClick={onClose}
        className={[
          // 44pt on touch (iPhone, iPad, the drawer); the desktop look is
          // unchanged with a mouse (fine:, tailwind.config.js).
          'relative group w-full flex items-center gap-3 px-4 py-2.5 rounded-lg min-h-[44px] md:fine:min-h-0',
          'text-[14px] font-semibold transition-colors outline-none',
          'focus-visible:ring-2 focus-visible:ring-brand/40',
          active ? 'bg-white/10' : 'hover:bg-white/[0.06]',
          toneCls,
        ].join(' ')}
      >
        {active && (
          <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-brand" />
        )}
        <Icon size={18} strokeWidth={2.2} />
        <span className="flex-1 text-left">{label}</span>
        {beta && <Badge tone="beta" size="sm">Beta</Badge>}
        {badge > 0 && (
          <span className="bg-danger text-white text-[11px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center">
            {badge}
          </span>
        )}
      </Link>
    );
  };

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="md:hidden fixed inset-0 bg-sidebar/60 backdrop-blur-sm z-40"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        ref={drawerRef}
        className={[
          // dvh, not vh: with the iOS URL bar showing, h-screen made the
          // drawer taller than the visible viewport and cut off the logout
          // row at the bottom.
          //
          // 16rem plus the left inset, padded by that inset: in landscape
          // the Dynamic Island (and on iPhone Duo's open display, the
          // vertical status bar) sits over the left edge, and a fixed
          // element doesn't get the body's side padding. The content
          // column's md:pl-64 sits after the body's own safe-left padding,
          // so the two still meet. Both insets are 0 on the web.
          'w-sidebar pl-safe-left h-dscreen bg-sidebar flex flex-col fixed left-0 top-0 z-50',
          'overflow-y-auto overscroll-contain',
          'transform transition-transform duration-300 ease-out',
          isOpen ? 'translate-x-0' : '-translate-x-full',
          'md:translate-x-0',
          // The status bar and home indicator overlap a full-height
          // sidebar at every width. md:pt-0 used to drop the top inset on
          // the assumption that only phones have one, which put the brand
          // row under the status bar on a wide native display.
          'pt-safe-top pb-safe-bottom',
        ].join(' ')}
      >
        {/* Brand */}
        <div className="px-5 py-5 border-b border-white/[0.08]">
          <div className="flex items-center justify-between gap-2">
            <Link href="/" onClick={onClose} className="flex items-center gap-2.5 outline-none focus-visible:opacity-80">
              <Pick size={BRAND_LOCKUP.sidebar.pick} />
              <div>
                <Wordmark size={BRAND_LOCKUP.sidebar.wordmark} inverse />
                <div className="text-[10px] text-on-dark-muted tracking-[0.08em] uppercase mt-0.5">
                  Track All Your Shows
                </div>
              </div>
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="md:hidden tap-target -mr-2 rounded-lg text-on-dark-muted hover:text-on-dark hover:bg-white/[0.06] transition-colors pressable"
              aria-label="Close menu"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Search affordance */}
        <div className="px-3 py-3 border-b border-white/[0.08]">
          <Link
            href="/search"
            onClick={onClose}
            className={[
              'w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[14px] transition-all outline-none',
              'focus-visible:ring-2 focus-visible:ring-brand/40',
              segment === 'search'
                ? 'bg-brand/10 border border-brand text-brand'
                : 'bg-white/[0.08] border border-white/10 text-on-dark-muted hover:border-brand/60 hover:text-on-dark',
            ].join(' ')}
          >
            <Search size={16} strokeWidth={2.2} />
            <span className="font-medium flex-1">Search for a show</span>
            <kbd className="hidden md:fine:inline-flex items-center text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/10 text-on-dark-muted">
              ⌘K
            </kbd>
          </Link>
        </div>

        {/* Nav. Fills the space between the search row and the footer
            links, but never scrolls on its own: with its own overflow it
            could shrink to nothing, and in landscape on a phone (or iPhone
            Duo's open display) there was no room left for it at all — the
            footer links took the whole height. The aside scrolls instead. */}
        <nav className="flex-1 px-3 py-2 space-y-0.5">
          {primary.map((it) => navItem(it.id, it.href, it.icon, it.label, { badge: it.badge, beta: it.beta }))}
        </nav>

        {/* Account & utilities */}
        <div className="px-3 py-3 border-t border-white/[0.08] space-y-1">
          {isGuest && (
            <>
              <div className="mx-1 mb-2 px-3 py-2.5 rounded-lg bg-brand/10 border border-brand/20">
                <p className="text-[11px] leading-snug text-brand">
                  Your shows are saved locally. Create an account to sync.
                </p>
              </div>
              <button
                type="button"
                onClick={() => { onCreateAccount?.(); onClose?.(); }}
                className="w-full flex items-center gap-2.5 px-4 py-2.5 rounded-lg bg-brand text-[#2a2a4e] font-bold text-[14px] hover:bg-[#059669] transition-colors"
              >
                <User size={16} strokeWidth={2.4} />
                Create account
              </button>
            </>
          )}
          {isAdmin && navItem('admin', '/admin', Shield, 'Admin', { tone: 'danger' })}
          {/* Feedback left the sidebar in the August nav trim (1dfb4c1) and
              was only reachable from Profile and How to Use after that. It
              lives here with the other utilities rather than in the primary
              list, and since this one component is also the phone/iOS
              drawer, that one entry covers every platform. */}
          <Link
            href="/feedback"
            onClick={onClose}
            aria-current={segment === 'feedback' ? 'page' : undefined}
            className={[
              'w-full flex items-center gap-3 px-4 py-2 rounded-lg text-[13px] transition-colors',
              segment === 'feedback'
                ? 'bg-white/10 text-brand'
                : 'text-on-dark-muted hover:bg-white/[0.06] hover:text-on-dark',
            ].join(' ')}
          >
            <MessageSquare size={15} strokeWidth={2} />
            <span className="font-medium">Feedback</span>
          </Link>
          <Link
            href="/how-to-use"
            onClick={onClose}
            className="w-full flex items-center gap-3 px-4 py-2 rounded-lg text-[13px] text-on-dark-muted hover:bg-white/[0.06] hover:text-on-dark transition-colors"
          >
            <HelpCircle size={15} strokeWidth={2} />
            <span className="font-medium">How to Use</span>
          </Link>
          <Link
            href="/release-notes"
            onClick={onClose}
            className="w-full flex items-center gap-3 px-4 py-2 rounded-lg text-[13px] text-on-dark-muted hover:bg-white/[0.06] hover:text-on-dark transition-colors"
          >
            <ScrollText size={15} strokeWidth={2} />
            <span className="font-medium">Release Notes</span>
          </Link>
          {/* Donations are a website-only affordance. App Store Guideline
              2.1(b) treats a link out to a tip jar as an unreviewed business
              model, so the native build must not show it. Mobile Safari and
              the installed PWA still do — they are not the App Store binary. */}
          {!isNativePlatform() && (
            <a
              href="https://buymeacoffee.com/phillipd"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full flex items-center gap-3 px-4 py-2 rounded-lg text-[13px] text-on-dark-muted hover:bg-white/[0.06] hover:text-on-dark transition-colors"
            >
              <Coffee size={15} strokeWidth={2} />
              <span className="font-medium">Support</span>
            </a>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-3 px-4 py-2 rounded-lg text-[13px] text-on-dark-muted hover:bg-white/[0.06] hover:text-on-dark transition-colors"
          >
            <LogOut size={15} strokeWidth={2} />
            <span className="font-medium">{isGuest ? 'Exit Guest Mode' : 'Logout'}</span>
          </button>
          {userName && (
            <div className="px-4 pt-2 text-[11px] text-on-dark-muted truncate">
              Signed in as <span className="text-on-dark">{userName}</span>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
