'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Play } from 'lucide-react';
import Pick from './brand/Pick';
import { BRAND_LOCKUP } from './brand/Wordmark';
import { Button, Card, Badge } from './ui';
import { PLAYLIST_CREATION_ENABLED } from '@/lib/constants';
import { isNativePlatform } from '@/lib/native-auth';
import './LandingPage.css';
import packageJson from '../package.json';
import publicArtists from '../config/public-artists.json';
import { COMPARE_PAGES, comparePageClick } from '@/lib/comparePages';
import { shouldShowUserCount } from '@/lib/userCount';

function PickSimple({ size = 20 }) {
  return (
    <svg width={size} height={Math.round(size * 1.2)} viewBox="0 0 160 190">
      <path d="M 95 15 C 130 15, 158 36, 158 65 C 158 94, 138 122, 95 175 C 52 122, 32 94, 32 65 C 32 36, 60 15, 95 15 Z" fill="#4bc86a" />
    </svg>
  );
}

// Footer links to the public band pages. Those pages are Netlify functions
// (/artist/<slug>/), not app routes, so they're plain <a> tags and exist on
// the website only: inside the iOS app there is no Netlify to serve them.
const FOOTER_BANDS = publicArtists.artists.filter(a => a.featured).slice(0, 8);

export default function LandingPage({ onSignUp, onSignIn, onGuest, communityStats }) {
  // Real counts only. These used to fall back to made-up figures (24,000+
  // fans, 24K trackers, 3.2M shows) until communityStats loaded, and since
  // this page is the static HTML of `/`, the made-up ones were what Google
  // indexed. Until the real number arrives the space is kept but empty, so
  // nothing shifts when it fills in.
  const totalUsers = communityStats?.totalUsers || 0;
  const totalShows = communityStats?.totalShows || 0;
  // Below 1,000 users a count reads as small rather than as proof, so the
  // stats strip and the "fans tracking" line stay hidden until then. No
  // stand-in numbers in the meantime: the old "3.2M shows indexed" badge
  // and the 180K artists / 42K venues tiles were never measured.
  // The shared rule (lib/userCount.js): no user count until 1,000 users.
  const showCommunityCounts = shouldShowUserCount(totalUsers);
  // Known only after mount. This page is pre-rendered (it is the static
  // HTML of `/`), where the platform is unknown, and on iOS reading it
  // during render would make the first client render disagree with that
  // HTML. False until then, so the website-only link never appears in the
  // app, not even for a frame.
  const [isWeb, setIsWeb] = useState(false);
  // The opposite default for the band links: they ARE in the pre-rendered
  // HTML, which is what crawlers read, and drop out after mount in the app.
  const [isNative, setIsNative] = useState(false);
  useEffect(() => {
    const native = isNativePlatform();
    setIsWeb(!native);
    setIsNative(native);
  }, []);

  return (
    <div className="lp-root">

      {/* ── Nav ── */}
      <nav className="lp-nav">
        <div className="lp-nav-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Pick size={BRAND_LOCKUP.landingNav.pick} />
            <div style={{ fontSize: BRAND_LOCKUP.landingNav.wordmark, fontWeight: 800, letterSpacing: '-0.02em', color: 'var(--lp-text-primary)' }}>
              <span style={{ fontWeight: 300, color: 'var(--lp-text-muted)' }}>my</span>
              <span style={{ color: 'var(--lp-amber)' }}>setlists</span>
            </div>
          </div>
          <div className="lp-nav-links">
            <Link href="/shows">Browse</Link>
            <Link href="/stats/top-artists">Artists</Link>
            <Link href="/stats/top-venues">Venues</Link>
            <Link href="/stats">Stats</Link>
          </div>
          <div className="lp-nav-right">
            <Button variant="ghost" size="sm" onClick={onSignIn}>Log in</Button>
            <Button variant="primary" size="sm" onClick={onSignUp}>Start tracking</Button>
          </div>
        </div>
      </nav>

      {/* ── Hero ── */}
      <section className="lp-hero">
        <div>
          <h1>
            Every show you&apos;ve seen,<br />
            in <span className="lp-accent">one place</span>.
          </h1>
          <p className="lp-hero-sub">
            The concert tracker and setlist archive for live music and jam band fans. Track the shows
            you&apos;ve been to, discover the ones you missed, and keep a running log of the best nights of your life.
          </p>
          <div className="lp-hero-cta">
            <Button variant="primary" size="lg" onClick={onSignUp}>
              Start your show log →
            </Button>
            <Button variant="secondary" size="lg" icon={Play} onClick={onGuest}>
              Try it first
            </Button>
          </div>
          <div
            className="lp-hero-trust"
            style={showCommunityCounts ? undefined : { visibility: 'hidden' }}
            aria-hidden={showCommunityCounts ? undefined : true}
          >
            <div className="lp-avatar-stack">
              <div className="lp-a lp-a1" />
              <div className="lp-a lp-a2" />
              <div className="lp-a lp-a3" />
              <div className="lp-a lp-a4" />
            </div>
            <div>
              {showCommunityCounts && (
                <>
                  <b>{totalUsers.toLocaleString()}+ fans</b>{' '}
                  tracking their shows
                </>
              )}
            </div>
          </div>
        </div>

        <div className="lp-hero-visual">
          <div className="lp-show-card-big">
            <div className="lp-card-cover">
              <div>
                <div className="lp-cover-date">Halloween · Oct 31, 1994</div>
                <div className="lp-cover-artist">Phish</div>
              </div>
            </div>
            <div className="lp-card-body">
              <div className="lp-card-venue">
                <svg className="lp-ico lp-ico-sm" viewBox="0 0 24 24" style={{ color: 'var(--lp-text-muted)' }}>
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
                Glens Falls Civic Center · Glens Falls, NY
              </div>
              {/* A sample card. Ratings in the app are out of 10 and
                  personal; there are no review counts, so none is shown. */}
              <div className="lp-card-rating">
                <span className="lp-stars">★</span>
                <span className="lp-score">9.6</span>
                <span className="lp-score-sub">/10 · your rating</span>
              </div>
              <div className="lp-card-setlist-head">Set II: The White Album, front to back</div>
              <div className="lp-card-setlist">
                <div><span className="lp-num">01</span>Back in the U.S.S.R.</div>
                <div><span className="lp-num">02</span>Dear Prudence</div>
                <div><span className="lp-num">03</span>Glass Onion</div>
                <div><span className="lp-num">04</span>Ob-La-Di, Ob-La-Da</div>
                <div><span className="lp-num">05</span>Wild Honey Pie</div>
                <div><span className="lp-num">06</span>The Continuing Story of Bungalow Bill</div>
              </div>
            </div>
          </div>
          <div className="lp-stats-float">
            <div className="lp-n">87</div>
            <div className="lp-l">Shows this year</div>
          </div>
        </div>
      </section>

      {/* ── Data sources bar ── */}
      <div className="lp-logos">
        <div className="lp-logos-inner">
          <div className="lp-logos-label">Setlist data from</div>
          <div className="lp-logos-row">
            <span>setlist.fm</span>
            {PLAYLIST_CREATION_ENABLED && (
              <>
                <span>Spotify</span>
                <span>Apple Music</span>
              </>
            )}
            {/* Only sources the app actually pulls setlists from today
                (lib/setlistSources.js): setlist.fm for everything, and a
                band's own archive where one is enabled. Bandsintown and
                relisten.net are not setlist sources. */}
            <span>phish.net</span>
            <span>elgoose.net</span>
            <span>Internet Archive</span>
          </div>
        </div>
      </div>

      {/* ── Features ── */}
      <section className="lp-features">
        <div className="lp-section-head">
          <div className="lp-section-kicker">Features</div>
          <h2>Built for the fan who calls the opener.</h2>
          <p>Not just a list. A searchable, sortable, sharable record of every live moment — with the setlists, venues, tour stops, and memories that make each show its own.</p>
        </div>
        <div className="lp-feature-grid">
          <Card padding="none" interactive className="lp-feature">
            <div className="lp-feature-icon">
              <svg className="lp-ico lp-ico-lg" viewBox="0 0 24 24">
                <path d="M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" />
              </svg>
            </div>
            <h3>Auto-import your shows</h3>
            <p>Scan a ticket, upload a photo of past ticket purchases, or search for a show</p>
          </Card>
          <Card padding="none" interactive className="lp-feature lp-amber">
            <div className="lp-feature-icon">
              <svg className="lp-ico lp-ico-lg" viewBox="0 0 24 24">
                <polygon points="12 2 15 9 22 9 17 14 19 22 12 17 5 22 7 14 2 9 9 9 12 2" fill="currentColor" opacity="0.15" stroke="none" />
                <polygon points="12 2 15 9 22 9 17 14 19 22 12 17 5 22 7 14 2 9 9 9 12 2" />
              </svg>
            </div>
            <h3>Rate &amp; remember</h3>
            <p>Rate shows and songs out of 10, keep private notes, add photos from your camera roll. Your show history reads like a music journal — because it is one.</p>
          </Card>
          <Card padding="none" interactive className="lp-feature lp-navy">
            <div className="lp-feature-icon">
              <svg className="lp-ico lp-ico-lg" viewBox="0 0 24 24">
                <path d="M3 3v18h18M7 14l3-3 4 4 5-6" />
              </svg>
            </div>
            <h3>Stats that actually matter</h3>
            <p>
              How many &quot;Tweezer&quot;s have you heard? Top venues, songs seen live, your year by year.
              {PLAYLIST_CREATION_ENABLED
                ? ' Year-end wraps that beat Spotify’s.'
                : ' Year-end wraps worth sharing.'}
            </p>
          </Card>
          <Card padding="none" interactive className="lp-feature">
            <div className="lp-feature-icon">
              <svg className="lp-ico lp-ico-lg" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="10" />
                <path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
              </svg>
            </div>
            <h3>Follow friends &amp; bands</h3>
            <p>See which friends were at the 10/31 show. Compare tour runs. Follow a band and we&apos;ll email you when they announce a tour, or a date at a venue on your bucket list.</p>
          </Card>
          {PLAYLIST_CREATION_ENABLED && (
            <Card padding="none" interactive className="lp-feature lp-amber">
              <div className="lp-feature-icon">
                <svg className="lp-ico lp-ico-lg" viewBox="0 0 24 24">
                  <path d="M9 18V5l12-2v13" />
                  <circle cx="6" cy="18" r="3" />
                  <circle cx="18" cy="16" r="3" />
                </svg>
              </div>
              <h3>One-click Spotify playlists</h3>
              <p>Export any setlist to Spotify or Apple Music. Re-live the show on your drive home — in the order it happened.</p>
            </Card>
          )}
          <Card padding="none" interactive className="lp-feature lp-navy">
            <div className="lp-feature-icon">
              <svg className="lp-ico lp-ico-lg" viewBox="0 0 24 24">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <path d="M3 9h18M9 21V9" />
              </svg>
            </div>
            <h3>Wishlist the ones you missed</h3>
            <p>Build a &quot;should have been there&quot; list of the legendary shows you missed. And if a show you saw is on Relisten, its page links straight to the recording.</p>
          </Card>
        </div>
      </section>

      {/* ── Showcase (app mock) ── */}
      <section className="lp-showcase">
        <div className="lp-showcase-inner">
          <div className="lp-showcase-grid">
            <div>
              <div className="lp-kicker">The web app</div>
              <h2>Your library, sortable, searchable, alive.</h2>
              <p>Every show you&apos;ve logged, one keystroke away. Filter by artist, tour, year, venue. Jump to any setlist in two clicks.</p>
              <ul className="lp-showcase-list">
                <li><span className="lp-check">✓</span><span>Advanced search — &quot;Phish at Madison Square Garden before 2000&quot; just works</span></li>
                <li><span className="lp-check">✓</span><span>Tours, runs and festivals grouped for you automatically</span></li>
                <li><span className="lp-check">✓</span><span>Native iOS app with ticket scanning</span></li>
              </ul>
            </div>
            <div className="lp-app-mock">
              <div className="lp-app-chrome">
                <span className="lp-d lp-r" /><span className="lp-d lp-y" /><span className="lp-d lp-g" />
                <span className="lp-url">mysetlists.net/library</span>
              </div>
              <div className="lp-app-body">
                <div className="lp-app-sb">
                  <div className="lp-app-sb-logo">
                    <PickSimple size={20} />
                    <div className="lp-wm"><span className="lp-my">my</span><span className="lp-set">setlists</span></div>
                  </div>
                  <div className="lp-app-sb-item lp-active">
                    <svg className="lp-ico lp-ico-sm" viewBox="0 0 24 24"><line x1="8" x2="21" y1="6" y2="6" /><line x1="8" x2="21" y1="12" y2="12" /><line x1="8" x2="21" y1="18" y2="18" /><line x1="3" x2="3.01" y1="6" y2="6" /><line x1="3" x2="3.01" y1="12" y2="12" /><line x1="3" x2="3.01" y1="18" y2="18" /></svg>
                    My Shows <span className="lp-ct">87</span>
                  </div>
                  <div className="lp-app-sb-item">
                    <svg className="lp-ico lp-ico-sm" viewBox="0 0 24 24"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" /></svg>
                    Wishlist <span className="lp-ct">12</span>
                  </div>
                  <div className="lp-app-sb-item">
                    <svg className="lp-ico lp-ico-sm" viewBox="0 0 24 24"><path d="M3 3v18h18" /><path d="M18 17V9" /><path d="M13 17V5" /><path d="M8 17v-3" /></svg>
                    Stats
                  </div>
                  <div className="lp-app-sb-item">
                    <svg className="lp-ico lp-ico-sm" viewBox="0 0 24 24"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
                    Profile
                  </div>
                </div>
                <div className="lp-app-main">
                  <div className="lp-app-mainbar">
                    <div className="lp-app-search">
                      <svg className="lp-ico lp-ico-sm" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
                      Search your 87 shows…
                    </div>
                  </div>
                  <h3>My shows</h3>
                  <div className="lp-app-shows">
                    {/* Sample shows, all real, rated out of 10 like the app. Phish
                        carries the same rating as the hero card above. */}
                    {[
                      { date: 'Oct 31 · 1994', artist: 'Phish', venue: 'Glens Falls Civic Center', tags: [['amber', '★ 9.6'], ['green', 'White Album']] },
                      { date: 'Feb 17 · 2024', artist: 'Billy Strings', venue: 'ExploreAsheville.com Arena', tags: [['amber', '★ 9.4'], ['green', '3N Run']] },
                      { date: 'Jun 24 · 2022', artist: 'Goose', venue: 'Radio City Music Hall', tags: [['amber', '★ 9.2']] },
                      { date: 'Nov 29 · 2025', artist: 'Trey Anastasio Band', venue: 'Beacon Theatre · NYC', tags: [['amber', '★ 9.0']] },
                    ].map((show) => (
                      <div key={show.artist + show.date} className="lp-app-show">
                        <div className="lp-s-date">{show.date}</div>
                        <div className="lp-s-artist">{show.artist}</div>
                        <div className="lp-s-venue">{show.venue}</div>
                        <div className="lp-s-tags">
                          {show.tags.map(([color, label]) => (
                            <Badge key={label} tone={color} size="sm" uppercase={false}>{label}</Badge>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Stats ── */}
      {showCommunityCounts && (
        <div className="lp-stats-section">
          <div className="lp-stats-grid">
            <div className="lp-stat">
              <div className="lp-n">{totalShows.toLocaleString()}</div>
              <div className="lp-l">Shows logged</div>
            </div>
            <div className="lp-stat">
              <div className="lp-n">{totalUsers.toLocaleString()}</div>
              <div className="lp-l">Active trackers</div>
            </div>
          </div>
        </div>
      )}

      {/* ── How it works ── */}
      <section className="lp-how">
        <div className="lp-section-head">
          <div className="lp-section-kicker">How it works</div>
          <h2>Three steps to your complete show history.</h2>
        </div>
        <div className="lp-how-grid">
          <Card padding="none" className="lp-step">
            <div className="lp-step-visual">
              <div style={{ fontFamily: 'source-code-pro, monospace', fontSize: 12, color: 'var(--lp-text-muted)', marginBottom: 10 }}>SEARCH</div>
              <div style={{ background: 'var(--lp-bg-surface)', borderRadius: 8, padding: '10px 14px', fontFamily: 'source-code-pro, monospace', fontSize: 11, color: 'var(--lp-text-secondary)', border: '1px solid var(--lp-border-subtle)', display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ color: 'var(--lp-green-primary)' }}>●</span>Phish · Glens Falls · 1994
              </div>
              <div style={{ marginTop: 10, fontSize: 11, color: 'var(--lp-text-muted)' }}>→ adds date, venue and the full setlist</div>
            </div>
            <div className="lp-step-num">Step 01</div>
            <h3>Import anything</h3>
            <p>Scan a ticket, upload a photo of past ticket purchases, or search for a show</p>
          </Card>
          <Card padding="none" className="lp-step">
            <div className="lp-step-visual">
              <div style={{ fontFamily: 'source-code-pro, monospace', fontSize: 12, color: 'var(--lp-text-muted)', marginBottom: 10 }}>RATE &amp; NOTE</div>
              <div style={{ fontSize: 22, color: 'var(--lp-amber)', fontWeight: 700, marginBottom: 8 }}>★ 9.6<span style={{ fontSize: 13, fontWeight: 400, color: 'var(--lp-text-muted)' }}>/10</span></div>
              <div style={{ fontSize: 12, color: 'var(--lp-text-secondary)', fontStyle: 'italic' }}>&quot;Type II Tweezer &gt; Makisupa. Ghost encore. Life-changing.&quot;</div>
            </div>
            <div className="lp-step-num">Step 02</div>
            <h3>Remember the night</h3>
            <p>Ratings out of 10, notes, photos. Tag the highlights so you can find them years later.</p>
          </Card>
          <Card padding="none" className="lp-step">
            <div className="lp-step-visual">
              <div style={{ fontFamily: 'source-code-pro, monospace', fontSize: 12, color: 'var(--lp-text-muted)', marginBottom: 12 }}>YEAR IN REVIEW</div>
              {/* The same three counts, in the same colors, as the real
                  Year in Review page (app/year-in-review/YearInReviewClient.jsx):
                  Shows green, Bands amber, Venues white. */}
              <div style={{ display: 'flex', gap: 18, alignItems: 'flex-end' }}>
                {[
                  ['27', 'shows', 'var(--lp-green-primary)'],
                  ['12', 'bands', 'var(--lp-amber)'],
                  ['9', 'venues', 'var(--lp-text-primary)'],
                ].map(([n, label, color]) => (
                  <div key={label}>
                    <div style={{ fontSize: 32, fontWeight: 800, color, letterSpacing: '-0.03em', lineHeight: 1 }}>{n}</div>
                    <div style={{ fontSize: 12, color: 'var(--lp-text-secondary)', marginTop: 4 }}>{label}</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="lp-step-num">Step 03</div>
            <h3>See the patterns</h3>
            <p>Stats, streaks, and a Year in Review — shows, bands, venues — that reveals what you actually love seeing live.</p>
          </Card>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="lp-cta-section">
        <div className="lp-cta-card">
          <h2>Your show log is one click away.</h2>
          <p>Free. No ads. Built by fans who&apos;ve lost too many stub ticket memories already.</p>
          <Button variant="secondary" size="lg" onClick={onSignUp}>Claim your profile →</Button>
          <p style={{ marginTop: 16, fontSize: 12, color: 'rgba(255,255,255,0.4)', marginBottom: 0 }}>
            By signing up you agree to our{' '}
            <Link href="/terms" style={{ color: 'rgba(255,255,255,0.5)', textDecoration: 'underline' }}>Terms</Link>
            {' '}and{' '}
            <Link href="/privacy" style={{ color: 'rgba(255,255,255,0.5)', textDecoration: 'underline' }}>Privacy Policy</Link>.
          </p>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="lp-footer">
        <div className="lp-footer-inner">
          <div className="lp-footer-brand">
            <div className="lp-footer-wordmark">
              <svg width="22" height="26" viewBox="0 0 160 190">
                <path d="M 95 15 C 130 15, 158 36, 158 65 C 158 94, 138 122, 95 175 C 52 122, 32 94, 32 65 C 32 36, 60 15, 95 15 Z" fill="#4bc86a" />
              </svg>
              <span><span className="lp-fmy">my</span><span className="lp-fset">setlists</span></span>
            </div>
            <p>Your show history, beautifully kept. Track the live music moments that make up a life.</p>
          </div>
          <div className="lp-footer-col">
            <h4>Resources</h4>
            <Link href="/how-to-use">How to use</Link>
            {/* Website-only — see the note in components/layout/Sidebar.jsx. */}
            {isWeb && (
              <a href="https://buymeacoffee.com/phillipd" target="_blank" rel="noopener noreferrer">Support this project</a>
            )}
            {/* Signed out, /community shows this landing page again, so the
                link used to loop. It starts guest mode (read-only) and opens
                the board (5.60.1). */}
            <Link href="/community" onClick={() => onGuest?.()}>Community</Link>
          </div>
          {!isNative && (
            <div className="lp-footer-col">
              <h4>Bands</h4>
              {FOOTER_BANDS.map(band => (
                <a key={band.slug} href={`/artist/${band.slug}/`}>{band.name}</a>
              ))}
              <a href="/artists/">All bands</a>
              <a href="/heard/">Songs I&apos;ve heard</a>
            </div>
          )}
          {/* Web pages, not app screens: in the iOS app these open
              mysetlists.net in the system browser (lib/comparePages.js). */}
          <div className="lp-footer-col">
            <h4>Compare</h4>
            {COMPARE_PAGES.map(page => (
              <a key={page.path} href={page.path} onClick={(e) => comparePageClick(e, page.path)}>{page.label}</a>
            ))}
          </div>
          <div className="lp-footer-col">
            <h4>Company</h4>
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/terms#community-guidelines">Community Guidelines</Link>
            <Link href="/cookies">Cookies</Link>
            {/* Published contact information, on the signed-out landing
                page — App Store Guideline 1.2 wants it findable by
                someone who has not made an account. */}
            <a href="mailto:support@mysetlists.net">support@mysetlists.net</a>
          </div>
        </div>
        <div className="lp-footer-bottom">
          <span>© 2026 MySetlists.net · Built by fans, for fans</span>
          <span>v{packageJson.version}</span>
        </div>
      </footer>

    </div>
  );
}
