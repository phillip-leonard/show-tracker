/**
 * nativeSigninNotice — the one-off "sign in once more" email (native app
 * cutover, Q-01): who gets it and which variant. Pure; the reads, the
 * sends and the send record are netlify/functions/admin-native-signin-notice.js,
 * and the wording is lib/nativeSigninNoticeEmail.js (also used by the
 * admin card's preview, so it requires nothing server-only).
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

const { decideCanEmail } = require('./emailPolicy');
const { hashEmail, normalizeEmail } = require('./unsubscribeToken');
const { isAnonymousAuthUser } = require('./firebaseAdmin');
const { firstNameOf } = require('./welcomeEmail');
const content = require('./nativeSigninNoticeEmail');

const CAMPAIGN = 'nativeSigninNotice';
const CAMPAIGN_DOC = `oneOffEmails/${CAMPAIGN}`;
const SENT_COLLECTION = `${CAMPAIGN_DOC}/sent`;
const SOURCE = `announcement:${CAMPAIGN}`;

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
 *   failedBefore      — the send record says 'failed' (left out unless the
 *                       admin asks to retry failures)
 * → { include: true, variant } | { include: false, reason }
 */
function classify(user, { profile = null, suppressionScope = null, alreadySent = false, failedBefore = false } = {}) {
  if (isAnonymousAuthUser(user)) return { include: false, reason: 'anonymous' };
  const variant = variantFor(user);
  if (!variant) return { include: false, reason: 'otherProvider' };
  if (user.disabled) return { include: false, reason: 'disabled', variant };
  if (!normalizeEmail(user.email)) return { include: false, reason: 'noEmail', variant };
  if (!decideCanEmail({ profile, suppressionScope, category: 'announcement' })) return { include: false, reason: 'optedOut', variant };
  if (alreadySent) return { include: false, reason: 'alreadySent', variant };
  if (failedBefore) return { include: false, reason: 'failedBefore', variant };
  return { include: true, variant };
}

/**
 * Everyone who gets it, and the counts the admin card shows.
 *   users        — Auth users (listUsers)
 *   profiles     — Map uid → profile data
 *   suppressions — Map sha256(address) → scope
 *   statuses     — Map uid → the send record's status
 *   retryFailed  — include uids whose record says 'failed'
 * A record still 'sending' (a call that died mid-batch) stays in the list:
 * the sender re-posts it under its original Idempotency-Key.
 */
function buildRecipients(users, { profiles = new Map(), suppressions = new Map(), statuses = new Map(), retryFailed = false } = {}) {
  const counts = {
    accounts: 0,
    anonymous: 0,
    otherProvider: 0,
    apple: 0,
    password: 0,
    alsoGoogle: 0,
    applePrivateRelay: 0,
    skipped: { disabled: 0, noEmail: 0, optedOut: 0, alreadySent: 0, failedBefore: 0 },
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
      alreadySent: statuses.get(user.uid) === 'sent',
      failedBefore: !retryFailed && statuses.get(user.uid) === 'failed',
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

module.exports = {
  CAMPAIGN, CAMPAIGN_DOC, SENT_COLLECTION, SOURCE,
  providerIds, variantFor, classify, buildRecipients,
  ...content,
};
