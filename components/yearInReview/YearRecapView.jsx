'use client';

// components/yearInReview/YearRecapView.jsx
//
// Your own Year in Review: /year-in-review/?year=<yyyy> once the recap is
// live (lib/recapLaunch.js has the gate and the admin preview). Every year
// since 5.60.45; a visitor on ?user=<someone else> keeps the old shared page.
//
// The layout is the public share page's (/p/<code>/, renderRecapPage in
// netlify/functions/lib/yearRecapCard.js), in this order:
//
//   eyebrow (with the year picker) · "Your <year> in live music" · summary
//   line · Shows / Bands / Venues / Songs heard · the recap card with its
//   Download and Share buttons, and the share link · Top bands · Top songs ·
//   Rare ones (hidden when there are none) · Highlights
//
// then what only you see: show buddy, "N shows have no setlist", "Missing a
// show? Add it" and who can see the review, and last the share page's
// data-source note. No "Make your own" and no "Report this page".
//
// The words and numbers come from lib/yearRecapDisplay.js, the same payload
// the share page is stored from, so the two pages agree
// (tests/public-pages/yearRecapParity.test.js). Everything is computed from
// the shows already in AppContext (lib/yearRecap.js), so a show added on New
// Year's Eve moves every number, and "Updated through", the moment it's
// saved. Two things load after first paint and appear only if they have
// something to say: the rarity and the show buddy (year-recap for an
// account, 5.60.41; the band archives in the browser for a guest).

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, ChevronDown, Globe, Lock } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Card, Button } from '@/components/ui';
import { PosterImages, PosterShareLink } from '@/components/heard/PosterShare';
import { SetlistfmCreditFor } from '@/components/shows/SetlistfmAttribution';
import YearSelector from '@/components/yearInReview/YearSelector';
import useRunIndex from '@/hooks/useRunIndex';
import { computeYearRecap, showsInYear } from '@/lib/yearRecap';
import { recapSharePayload, recapDisplay, shortDate, plural } from '@/lib/yearRecapDisplay';
import { loadYearRarity } from '@/lib/yearRecapRarity';
import { getYearInReview, setYearInReviewPrivacy } from '@/lib/yearInReview';
import { apiUrl, authedFetch } from '@/lib/api';
import { recapHref } from '@/lib/recapLaunch';
import { showHref, yearInReviewHref } from '@/lib/showRouting';

// The share page's type, on the app's light and dark tokens.
const H2 = 'text-xl font-bold text-primary mt-8 mb-2';
const TD = 'py-2 px-1 border-b border-subtle align-top';
const NUM = `${TD} text-right whitespace-nowrap text-secondary`;

function Eyebrow({ year }) {
  return (
    <div className="flex items-center justify-between gap-3 mb-1.5 min-h-[44px] md:fine:min-h-0">
      <p className="text-[13px] font-extrabold uppercase tracking-[0.14em] text-brand">Year in Review</p>
      <YearSelector year={year} />
    </div>
  );
}

function StatsRow({ stats }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 my-5">
      {stats.map((s) => (
        <div key={s.key} className="bg-surface border border-subtle rounded-xl px-3.5 py-3">
          <div className="text-[28px] leading-tight font-extrabold text-primary">{s.value}</div>
          <div className="text-xs text-muted uppercase tracking-[0.08em]">{s.label}</div>
        </div>
      ))}
    </div>
  );
}

function Note({ children }) {
  return <span className="text-muted text-sm">{children}</span>;
}

function ShowLink({ show }) {
  return (
    <Link href={showHref(show.id)} className="text-amber hover:underline">
      {show.artist}{show.venue ? ` at ${show.venue}` : ''}
    </Link>
  );
}

function NoSetlistLine({ shows }) {
  const [open, setOpen] = useState(false);
  if (!shows.length) return null;
  return (
    <div className="mt-3 text-sm">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 text-secondary hover:text-primary min-h-[44px] md:fine:min-h-0 text-left"
      >
        <span>
          {plural(shows.length, 'show has', 'shows have')} no setlist. <span className="text-amber font-semibold">Add {shows.length === 1 ? 'it' : 'them'} for full stats.</span>
        </span>
        <ChevronDown className={`w-4 h-4 flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <table className="w-full border-collapse mt-1">
          <tbody>
            {shows.map((s) => (
              <tr key={s.id}>
                <td className={`${TD} text-secondary whitespace-nowrap w-28`}>{shortDate(s.date)}</td>
                <td className={`${TD} text-primary`}>{s.artist}{s.venue ? <Note> · {s.venue}</Note> : null}</td>
                <td className={`${TD} text-right`}>
                  <Link href={showHref(s.id)} className="text-amber font-semibold whitespace-nowrap">Add setlist</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

// Who can open /year-in-review/?user=<you>&year=<year> (the old shared
// page). It used to sit on the old layout; it stays an owner-only row.
function PrivacyRow({ uid, year }) {
  const [privacy, setPrivacy] = useState(null); // null while loading
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    let live = true;
    setPrivacy(null);
    getYearInReview(uid, year)
      .then((d) => { if (live) setPrivacy(d?.privacy === 'public' ? 'public' : 'private'); })
      .catch(() => { if (live) setPrivacy('private'); });
    return () => { live = false; };
  }, [uid, year]);
  if (!privacy) return null;
  const isPublic = privacy === 'public';
  const url = `https://mysetlists.net${yearInReviewHref(uid, year)}`;
  const toggle = () => {
    const next = isPublic ? 'private' : 'public';
    setPrivacy(next);
    setYearInReviewPrivacy(uid, year, next).catch((err) => console.error('Failed to update privacy:', err));
  };
  const copy = () => {
    navigator.clipboard?.writeText(url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }).catch(() => {});
  };
  return (
    <Card padding="md" className="mt-3 flex flex-col sm:flex-row sm:items-center gap-3">
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-primary flex items-center gap-1.5">
          {isPublic ? <Globe className="w-4 h-4 text-brand" aria-hidden="true" /> : <Lock className="w-4 h-4 text-muted" aria-hidden="true" />}
          {isPublic ? 'Your review link is public' : 'Your review link is private'}
        </p>
        <p className="text-sm text-secondary">
          {isPublic ? 'Anyone with the link can see this year’s numbers.' : 'Only you can see it. The recap card and its share page above work either way.'}
        </p>
      </div>
      <div className="flex gap-2 flex-shrink-0">
        {isPublic && <Button size="sm" variant="secondary" onClick={copy}>{copied ? 'Copied' : 'Copy link'}</Button>}
        <Button size="sm" variant="secondary" onClick={toggle}>{isPublic ? 'Make private' : 'Make public'}</Button>
      </div>
    </Card>
  );
}

// A guest's band archive, for the rarity a guest's own shows earn (their
// shows aren't on the server, so year-recap can't see them).
async function loadArchiveInBrowser(slug) {
  try {
    const res = await fetch(apiUrl(`/api/artist-shows?slug=${encodeURIComponent(slug)}`));
    if (!res.ok) return null;
    const json = await res.json();
    return json && json.ok !== false && Array.isArray(json.shows) ? json : null;
  } catch {
    return null;
  }
}

// An account's rarity and show buddy come from year-recap (5.60.41, Stage 6
// call D), computed on the server from the stored shows, so the web and the
// native app show the same answer and no buddy is read in the browser.
async function loadRecapExtras(year, isAccount, yearShows) {
  if (!isAccount) return { rarity: await loadYearRarity(yearShows, loadArchiveInBrowser), buddy: null };
  const res = await authedFetch('/.netlify/functions/year-recap', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ year }),
  });
  if (!res.ok) throw new Error(`year-recap HTTP ${res.status}`);
  const data = await res.json();
  return { rarity: data.rarity || { rarest: null, bustOuts: [] }, buddy: data.buddy || null };
}

export default function YearRecapView({ year }) {
  const router = useRouter();
  const { shows, user, guestMode, isLoading, showsLoadedFor } = useApp();
  const addShow = () => router.push(`/search/?returnTo=${encodeURIComponent(recapHref(year))}`);
  const runIndex = useRunIndex();
  const recap = useMemo(() => computeYearRecap(shows || [], year), [shows, year]);
  const yearShows = useMemo(() => showsInYear(shows || [], year), [shows, year]);

  // Rarity and buddy: asked again when the year's shows change.
  const isAccount = !!user && !guestMode && !user.isAnonymous;
  const yearKey = useMemo(() => JSON.stringify([isAccount, yearShows.map((s) => [s.id, s.date, s.artist, (s.setlist || []).length])]), [isAccount, yearShows]);
  const [extras, setExtras] = useState(null); // null while loading
  useEffect(() => {
    let live = true;
    setExtras(null);
    loadRecapExtras(year, isAccount, yearShows)
      .then((e) => { if (live) setExtras(e); })
      .catch(() => { if (live) setExtras({ rarity: { rarest: null, bustOuts: [] }, buddy: null }); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, yearKey]);
  const rarity = extras ? extras.rarity : null;
  const buddy = extras ? extras.buddy : null;

  // An account's shows arrive after first paint: until they have, "no shows
  // for <year>" would flash on every visit.
  const showsReady = !isAccount || (!isLoading && showsLoadedFor === user.uid);
  if (!recap && !showsReady) {
    return <div className="py-24 text-center text-secondary">Loading your {year}…</div>;
  }

  if (!recap) {
    return (
      <div className="max-w-3xl mx-auto">
        <Eyebrow year={year} />
        <h1 className="text-[26px] md:text-3xl font-extrabold text-primary mb-1.5">Your {year} in live music</h1>
        <p className="text-sm text-secondary mb-5">No shows logged for {year} yet. Add the ones you went to and your recap builds itself.</p>
        <Button icon={Plus} onClick={addShow}>Add a show</Button>
      </div>
    );
  }

  const payload = recapSharePayload(recap, rarity);
  const d = recapDisplay(payload);
  const cardRequest = { recap: payload, ...(buddy ? { buddyUid: buddy.uid, buddyShows: buddy.shows } : {}) };
  const cardKey = JSON.stringify(cardRequest);
  const run = recap.highlights.longestRun;
  // Rarity details the payload leaves out (the day you heard it).
  const rareDates = rarity ? [rarity.rarest ? rarity.rarest.date : null, ...rarity.bustOuts.map((b) => b.date)] : [];

  return (
    <div className="max-w-3xl mx-auto">
      {/* 1–3. Eyebrow, title, summary */}
      <Eyebrow year={year} />
      <h1 className="text-[26px] md:text-3xl font-extrabold text-primary mb-1.5">Your {year} in live music</h1>
      <p className="text-sm text-secondary">{d.summary}</p>

      {/* 4. Shows, Bands, Venues, Songs heard */}
      <StatsRow stats={d.stats} />

      {/* 5. The recap card, its Download and Share buttons, and the share link */}
      <section aria-label="Your recap card" className="mb-2">
        {rarity === null ? (
          <p className="text-sm text-muted">Getting your rare ones first…</p>
        ) : (
          <div className="space-y-4 max-w-[540px]">
            <PosterImages
              request={cardRequest}
              requestKey={cardKey}
              fileBase={`my-${year}-in-live-music`}
              shareTitle={`My ${year} in live music`}
              alt={`My ${year} in live music`}
              drawLabel="Make my recap card"
              drawingLabel="Drawing your card…"
            />
            <PosterShareLink
              request={cardRequest}
              requestKey={cardKey}
              title={`My ${year} in live music: ${plural(recap.totalShows, 'show')}, ${plural(recap.totalBands, 'band')}`}
              note="A page with your recap and card. No email, notes or show list, and it isn't listed in search engines."
            />
          </div>
        )}
      </section>

      {/* 6. Top bands */}
      {d.topBands.length > 0 && (
        <>
          <h2 className={H2}>Top bands</h2>
          <table className="w-full border-collapse text-[15px]">
            <tbody>
              {d.topBands.map((b) => (
                <tr key={b.name}>
                  <td className={TD}>
                    {b.rank}.{' '}
                    <Link href={`/shows/?artist=${encodeURIComponent(b.name)}&year=${year}`} className="text-primary hover:text-amber">{b.name}</Link>
                  </td>
                  <td className={NUM}>{b.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {/* 7. Top songs */}
      {d.topSongs.length > 0 && (
        <>
          <h2 className={H2}>Top songs</h2>
          <table className="w-full border-collapse text-[15px]">
            <tbody>
              {d.topSongs.map((s) => (
                <tr key={s.name}>
                  <td className={`${TD} text-primary`}>{s.name}{s.artist && <Note> · {s.artist}</Note>}</td>
                  <td className={`${TD} text-right whitespace-nowrap text-primary`}>{s.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {/* 8. Rare ones: archive bands only, nothing at all when empty */}
      {d.rare.length > 0 && (
        <>
          <h2 className={H2}>Rare ones</h2>
          <table className="w-full border-collapse text-[15px]">
            <tbody>
              {d.rare.map((r, i) => (
                <tr key={`${r.kind}-${r.name}-${i}`}>
                  <td className={`${TD} text-primary`}>
                    {r.label}: {r.kind === 'rarest' ? <strong>{r.name}</strong> : r.name}
                    <Note> · {r.band}{rareDates[i] ? ` · ${shortDate(rareDates[i])}` : ''}</Note>
                  </td>
                  <td className={NUM}>{r.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {/* 9. Highlights */}
      <h2 className={H2}>Highlights</h2>
      <ul className="list-disc pl-5 space-y-1 text-[15px] text-primary">
        {d.highlights.map((h) => (
          <li key={h.key}>
            {h.key === 'longestRun' && run && runIndex[run.key]
              ? <Link href={`/runs/?run=${encodeURIComponent(run.key)}`} className="hover:text-amber">{h.text}</Link>
              : h.text}
          </li>
        ))}
        <li>First show: <ShowLink show={recap.highlights.firstShow} /> <Note>({shortDate(recap.highlights.firstShow.date)})</Note></li>
        {recap.totalShows > 1 && (
          <li>Most recent show: <ShowLink show={recap.highlights.latestShow} /> <Note>({shortDate(recap.highlights.latestShow.date)})</Note></li>
        )}
      </ul>

      {/* Only you see these */}
      {buddy && (
        <>
          <h2 className={H2}>Show buddy</h2>
          <p className="text-[15px] text-primary">
            <strong>{buddy.name}</strong> <Note>({plural(buddy.shows, 'show')} together in {year})</Note>{' '}
            <Link href={`/friends/?together=${encodeURIComponent(buddy.uid)}`} className="text-amber font-semibold text-sm whitespace-nowrap">Shows together</Link>
          </p>
        </>
      )}

      <div className="mt-8">
        <NoSetlistLine shows={recap.noSetlist} />
        <Card padding="md" className="mt-3 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex-1">
            <p className="font-semibold text-primary">Missing a show?</p>
            <p className="text-sm text-secondary">Add it and every number here updates.</p>
          </div>
          <Button icon={Plus} variant="secondary" onClick={addShow}>Add it</Button>
        </Card>
        {isAccount && <PrivacyRow uid={user.uid} year={year} />}
      </div>

      {/* 10. Where the numbers come from (the share page's note) */}
      <p className="text-sm text-muted mt-8">{d.dataSourceNote}</p>
      <SetlistfmCreditFor shows={yearShows} className="mt-3 text-[11px] text-muted" />
    </div>
  );
}
