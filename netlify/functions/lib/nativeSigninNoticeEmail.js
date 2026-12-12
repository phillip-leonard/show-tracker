/**
 * nativeSigninNoticeEmail — the wording of the one-off "sign in once more"
 * email (native app cutover, Q-01), in its two variants. Who gets it and
 * how it's sent: lib/nativeSigninNotice.js and admin-native-signin-notice.js.
 * Requires nothing server-only: the admin card renders its preview with it.
 */

const { wrapEmail, escapeHtml } = require('./emailLayout');

const APP_STORE_URL = 'https://apps.apple.com/us/app/mysetlists-concert-tracker/id6760633144';
const SUBJECT = "The new MySetlists app: sign in once and you're set";
const VARIANTS = ['apple', 'password'];
const SIGN_IN_METHOD = { apple: 'Sign in with Apple', password: 'your email and password' };
const SAMPLE_FIRST_NAME = 'Alex';

const GREEN_DARK = '#059669';

// ── What ─────────────────────────────────────────────────────────────

const WHATS_NEW = [
  'Faster everywhere, with standard iPhone navigation, swipe-back and sheets',
  'Setlist-first show cards that call out the new songs you heard that night',
  'Bustouts, gaps and debuts highlighted in every setlist',
  "Song history: tap any song to see every time you've heard it, plus the band's full history with it (times played, first and last played, current gap)",
  'Band pages: tours, stats and your history with every band you\'ve seen',
  'Long-press any show to rate it, tag friends, or follow the band',
  'Tap any stat to jump straight to those shows, bands or venues',
  'Listen to the night: Internet Archive recordings of a show when they exist',
  'Show filters and search that match the website',
  'The Community leaderboard is back',
];

const INTRO = "MySetlists has been rebuilt from the ground up as a native iPhone app. It's faster and smoother, and the setlist is front and center on every show.";
const signInLine = (method) => `One quick thing: when you update, the app will ask you to sign in again. Use the same way you signed in before (${method}), and all your shows, stats, friends and photos will be right where you left them. Nothing has been lost.`;
const FORGOT = 'Forgot your password? Tap "Forgot password" on the sign-in screen and we\'ll email you a reset link.';
const FRIENDS = 'One last thing: shows are always better with friends. Share your invite link from the Friends tab so they can join you on MySetlists, then tag them in the shows you saw together.';
const THANKS = 'Thanks for being part of this. If anything looks off after you sign in, just reply to this email.';

/**
 * nativeSigninNoticeEmail({ variant, firstName }) → { subject, html, text }
 * The html is wrapped in the shared layout, with the unsubscribe marker
 * that buildEmail() fills; the text gets its unsubscribe lines there too.
 */
function nativeSigninNoticeEmail({ variant, firstName = '' } = {}) {
  if (!VARIANTS.includes(variant)) throw new Error(`Unknown variant: ${variant}`);
  const name = String(firstName || '').trim();
  const method = SIGN_IN_METHOD[variant];
  const withForgot = variant === 'password';

  const text = [
    `Hi ${name || 'there'},`,
    INTRO,
    signInLine(method),
    ...(withForgot ? [FORGOT] : []),
    ['What\'s new:', ...WHATS_NEW.map((line) => `• ${line}`)].join('\n'),
    `Update in the App Store: ${APP_STORE_URL}`,
    FRIENDS,
    THANKS,
    'Phillip\nMySetlists',
  ].join('\n\n');

  const para = (inner, margin = '0 0 16px') => `<p style="margin:${margin}">${inner}</p>`;
  const html = wrapEmail(`
    ${para(`Hi ${name ? escapeHtml(name) : 'there'},`, '0 0 16px;font-size:16px')}
    ${para(escapeHtml(INTRO))}
    ${para(escapeHtml(signInLine(method)).replace(escapeHtml(method), `<strong style="color:#111827">${escapeHtml(method)}</strong>`))}
    ${withForgot ? para(escapeHtml(FORGOT)) : ''}
    ${para('<strong style="color:#111827">What&#39;s new:</strong>', '0 0 6px')}
    <ul style="margin:0 0 16px;padding-left:20px">
      ${WHATS_NEW.map((line) => `<li style="margin:0 0 4px">${escapeHtml(line)}</li>`).join('\n      ')}
    </ul>
    ${para(`Update in the App Store: <a href="${escapeHtml(APP_STORE_URL)}" class="ms-link" style="color:${GREEN_DARK};font-weight:600;text-decoration:underline;word-break:break-all">${escapeHtml(APP_STORE_URL)}</a>`)}
    ${para(escapeHtml(FRIENDS))}
    ${para(escapeHtml(THANKS))}
    ${para('Phillip<br><span class="ms-muted" style="color:#6b7280">MySetlists</span>', '12px 0 0')}
  `, { darkMode: true });

  return { subject: SUBJECT, html, text };
}

module.exports = { APP_STORE_URL, SUBJECT, VARIANTS, SIGN_IN_METHOD, SAMPLE_FIRST_NAME, nativeSigninNoticeEmail };
