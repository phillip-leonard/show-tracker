/**
 * nativeSigninNotice — the one-off "sign in once more" email (native app
 * cutover, Q-01): who gets it, which variant, and what it says. Pure; the
 * reads, the sends and the send record are scripts/send-native-signin-notice.js.
 *
 * WHY. Installing the native app over the Capacitor app keeps a Google
 * session (the Capacitor plugin also signed Google users in natively) but
 * not an Apple or email one (docs/ios-native/Q01-SIGNIN-CARRYOVER.md).
 * Those people land on the sign-in screen and may think their shows are gone.
 *
 * WHO (Part 1, approved 2026-12-12):
 *   - an account whose Firebase Auth providers include apple.com or password
 *   - also when the account is linked to Google: carry-over depends on how
 *     the phone was signed in, not on which providers the account has, and
 *     Firebase doesn't record which method was used last
 *   - every such account, not only iOS ones: nothing per account says
 *     reliably that it used the iOS app
 *   - skipped: guests (no providers), disabled accounts, no address, opted
 *     out of announcements (lib/emailPolicy.js decideCanEmail), already sent
 *
 * VARIANT. 'apple' when the account has apple.com (a password, if it also
 * has one, isn't needed), else 'password'.
 */

const { wrapEmail, escapeHtml } = require('../../netlify/functions/lib/emailLayout');
const { decideCanEmail } = require('../../netlify/functions/lib/emailPolicy');
const { hashEmail, normalizeEmail } = require('../../netlify/functions/lib/unsubscribeToken');
const { isAnonymousAuthUser } = require('../../netlify/functions/lib/firebaseAdmin');
const { firstNameOf } = require('../../netlify/functions/lib/welcomeEmail');

const CAMPAIGN = 'nativeSigninNotice';
const SENT_COLLECTION = `oneOffEmails/${CAMPAIGN}/sent`;
const SOURCE = `announcement:${CAMPAIGN}`;
const APP_STORE_URL = 'https://apps.apple.com/us/app/mysetlists-concert-tracker/id6760633144';
const SUBJECT = "The new MySetlists app: sign in once and you're set";
const VARIANTS = ['apple', 'password'];
const SIGN_IN_METHOD = { apple: 'Sign in with Apple', password: 'your email and password' };
const SAMPLE_FIRST_NAME = 'Alex';

const GREEN_DARK = '#059669';

// ── Who ──────────────────────────────────────────────────────────────

function providerIds(user) {
  return new Set((user?.providerData || []).map((p) => p && p.providerId).filter(Boolean));
}

/** 'apple' | 'password' | null for an Auth user. */
function variantFor(user) {
  const ids = providerIds(user);
  if (ids.has('apple.com')) return 'apple';
  if (ids.has('password')) return 'password';
  return null;
}

/**
 * The decision for one Auth user.
 *   profile           — userProfiles/{uid} data, or null
 *   suppressionScope  — emailSuppressions scope for the address, or null
 *   alreadySent       — the send record says 'sent'
 * → { include: true, variant } | { include: false, reason }
 */
function classify(user, { profile = null, suppressionScope = null, alreadySent = false } = {}) {
  if (isAnonymousAuthUser(user)) return { include: false, reason: 'anonymous' };
  const variant = variantFor(user);
  if (!variant) return { include: false, reason: 'otherProvider' };
  if (user.disabled) return { include: false, reason: 'disabled', variant };
  if (!normalizeEmail(user.email)) return { include: false, reason: 'noEmail', variant };
  if (!decideCanEmail({ profile, suppressionScope, category: 'announcement' })) return { include: false, reason: 'optedOut', variant };
  if (alreadySent) return { include: false, reason: 'alreadySent', variant };
  return { include: true, variant };
}

/**
 * Everyone who gets it, and the counts the dry run prints.
 *   users        — Auth users (listUsers)
 *   profiles     — Map uid → profile data
 *   suppressions — Map sha256(address) → scope
 *   sentUids     — Set of uids whose send record says 'sent'
 */
function buildRecipients(users, { profiles = new Map(), suppressions = new Map(), sentUids = new Set() } = {}) {
  const counts = {
    accounts: 0,
    anonymous: 0,
    otherProvider: 0,
    apple: 0,
    password: 0,
    alsoGoogle: 0,
    applePrivateRelay: 0,
    skipped: { disabled: 0, noEmail: 0, optedOut: 0, alreadySent: 0 },
    toSend: { apple: 0, password: 0, total: 0 },
  };
  const recipients = [];
  for (const user of users || []) {
    counts.accounts++;
    const email = normalizeEmail(user.email);
    const profile = profiles.get(user.uid) || null;
    const decision = classify(user, {
      profile,
      suppressionScope: email ? suppressions.get(hashEmail(email)) || null : null,
      alreadySent: sentUids.has(user.uid),
    });
    if (decision.reason === 'anonymous' || decision.reason === 'otherProvider') {
      counts[decision.reason]++;
      continue;
    }
    counts[decision.variant]++;
    if (providerIds(user).has('google.com')) counts.alsoGoogle++;
    if (decision.variant === 'apple' && /@privaterelay\.appleid\.com$/.test(email)) counts.applePrivateRelay++;
    if (!decision.include) {
      counts.skipped[decision.reason]++;
      continue;
    }
    counts.toSend[decision.variant]++;
    counts.toSend.total++;
    recipients.push({ uid: user.uid, email, variant: decision.variant, firstName: firstNameOf(profile) });
  }
  return { recipients, counts };
}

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
    ${para(escapeHtml(THANKS))}
    ${para('Phillip<br><span class="ms-muted" style="color:#6b7280">MySetlists</span>', '12px 0 0')}
  `, { darkMode: true });

  return { subject: SUBJECT, html, text };
}

module.exports = {
  CAMPAIGN, SENT_COLLECTION, SOURCE, APP_STORE_URL, SUBJECT, VARIANTS, SIGN_IN_METHOD, SAMPLE_FIRST_NAME,
  providerIds, variantFor, classify, buildRecipients, nativeSigninNoticeEmail,
};
