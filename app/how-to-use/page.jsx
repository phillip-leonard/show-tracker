'use client';

import React from 'react';
import Link from 'next/link';
import {
  BarChart3, Bell, CalendarDays, ChevronDown, Database, HelpCircle, ListChecks, Music, PlayCircle, Plus, Search, Star, UserCircle, Users,
} from 'lucide-react';
import { PageHeader, Card, SectionHeader } from '@/components/ui';
import PublicHeader from '@/components/PublicHeader';
import Footer from '@/components/Footer';
import { useApp } from '@/context/AppContext';
import { HOW_TO_USE_SECTIONS, HOW_TO_USE_FAQS } from '@/lib/howToUse';

// The words are in lib/howToUse.js; this file is only how they look.
const ICONS = {
  start: PlayCircle,
  'add-shows': Plus,
  'show-page': Star,
  upcoming: CalendarDays,
  stats: BarChart3,
  'bands-songs-venues': Music,
  lists: ListChecks,
  find: Search,
  friends: Users,
  alerts: Bell,
  profile: UserCircle,
  'your-data': Database,
};
const FAQ_ID = 'faq';
const FAQ_TITLE = 'Frequently asked questions';

const linkClass = 'text-brand text-sm font-medium underline underline-offset-4 hover:no-underline inline-flex items-center min-h-touch md:fine:min-h-0';
// Clears the mobile header, which stays on screen while the page scrolls.
const anchorClass = 'scroll-mt-20';

function TopicLinks({ links, canOpen }) {
  const shown = (links || []).filter(canOpen);
  if (!shown.length) return null;
  return (
    <div className="flex flex-wrap gap-x-5 md:mt-1.5">
      {shown.map(({ href, label, external }) => (external
        ? <a key={href} href={href} target="_blank" rel="noopener noreferrer" className={linkClass}>{label}</a>
        : <Link key={href} href={href} className={linkClass}>{label}</Link>))}
    </div>
  );
}

function Contents() {
  const items = [...HOW_TO_USE_SECTIONS.map(({ id, title }) => ({ id, title })), { id: FAQ_ID, title: FAQ_TITLE }];
  return (
    <nav aria-label="On this page" className="mb-10">
      <ul className="grid gap-2 grid-cols-2 md:grid-cols-3">
        {items.map(({ id, title }) => {
          const Icon = ICONS[id] || HelpCircle;
          return (
            <li key={id}>
              <a
                href={`#${id}`}
                className="flex items-center gap-2.5 h-full min-h-touch px-3 md:px-4 py-2.5 rounded-xl bg-surface border border-subtle text-primary text-sm font-medium hover:border-active transition-colors"
              >
                <Icon className="w-4 h-4 text-brand flex-shrink-0" aria-hidden="true" />
                {title}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function Section({ section, signedIn, inApp }) {
  return (
    <section id={section.id} aria-labelledby={`${section.id}-title`} className={`mb-10 ${anchorClass}`}>
      <h2 id={`${section.id}-title`} className="text-[20px] md:text-[22px] font-bold tracking-[-0.015em] text-primary mb-4">
        {section.title}
      </h2>
      <Card padding="none" className="divide-y divide-subtle">
        {section.topics.map((topic) => (
          <div key={topic.title} className="px-5 py-4 md:px-6 md:py-5">
            <h3 className="text-primary text-base font-semibold">{topic.title}</h3>
            {topic.account && !signedIn && <p className="text-amber text-xs font-medium mt-1">Needs a free account</p>}
            <p className="text-secondary text-[15px] leading-relaxed mt-1.5">{topic.body}</p>
            <TopicLinks
              links={topic.links}
              // A guest gets a sign-up prompt on an account page, not the page.
              canOpen={(l) => (l.app ? inApp && (signedIn || !topic.account) : !(l.signedOut && inApp))}
            />
          </div>
        ))}
      </Card>
    </section>
  );
}

// Public: this is the App Store Support URL and is in the sitemap, so a
// signed-out visitor (and Google) gets the guide, not the landing page.
// AppProviderWrapper lets it through for anyone not signed in (it is in
// PUBLIC_PATHS); without the app shell around it, it brings its own header
// and footer. Signed in, or in guest mode, it renders inside the shell as
// before. While auth resolves it renders the public version, which is what
// the static export holds; a returning user sees the app skeleton over it
// (see SHELL_SKELETON_PATHS in AppProviderWrapper).
export default function HowToUsePage() {
  const { user, guestMode, authLoading } = useApp();
  // Not before auth has answered: guestMode is read from localStorage on
  // the first client render, so deciding on it then would hydrate a guest's
  // static HTML (the public version) as the in-app one, a hydration error.
  const inApp = !authLoading && (!!user || guestMode);
  const signedIn = !authLoading && !!user && !guestMode;

  const guide = (
    <div className="max-w-3xl mx-auto">
      <PageHeader
        eyebrow="Help"
        title="How to Use MySetlists"
        subtitle="Pick what you want to do. Each topic says where to go and what happens next."
      />

      <Contents />

      {HOW_TO_USE_SECTIONS.map((section) => (
        <Section key={section.id} section={section} signedIn={signedIn} inApp={inApp} />
      ))}

      <section id={FAQ_ID} className={`mb-8 ${anchorClass}`}>
        <SectionHeader title={FAQ_TITLE} />
        <Card padding="none" className="divide-y divide-subtle">
          {/* <details>, so the answers are in the page's HTML for search
              engines and find-in-page, and open without JavaScript. */}
          {HOW_TO_USE_FAQS.map((faq) => (
            <details key={faq.q} className="group px-5 md:px-6">
              <summary className="flex items-center justify-between gap-4 min-h-touch py-4 cursor-pointer list-none [&::-webkit-details-marker]:hidden text-primary text-base font-medium">
                {faq.q}
                <ChevronDown className="w-4 h-4 text-muted flex-shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <div className="pb-4">
                <p className="text-secondary text-[15px] leading-relaxed">{faq.a}</p>
                <TopicLinks links={faq.links} canOpen={() => true} />
              </div>
            </details>
          ))}
        </Card>
      </section>

      <Card padding="md" className="bg-brand-subtle border-brand/20 text-center">
        <p className="text-primary text-sm font-medium mb-1">Still have questions?</p>
        {signedIn ? (
          <p className="text-secondary text-sm">
            Select{' '}
            <Link href="/feedback/" className="text-brand hover:underline font-medium">
              Feedback
            </Link>{' '}
            in the menu to send us a message.
          </p>
        ) : (
          // The Feedback page needs an account; without one, the address is
          // the way to reach us.
          <p className="text-secondary text-sm">
            Email{' '}
            <a href="mailto:support@mysetlists.net" className="text-brand hover:underline font-medium">
              support@mysetlists.net
            </a>
            .
          </p>
        )}
      </Card>
    </div>
  );

  if (inApp) return guide;

  return (
    <div className="min-h-dscreen flex flex-col bg-gradient-to-br from-base via-surface to-base text-primary">
      <PublicHeader />
      <main className="w-full px-4 py-10 sm:py-14">{guide}</main>
      <Footer />
    </div>
  );
}
