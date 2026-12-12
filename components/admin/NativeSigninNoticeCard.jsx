// components/admin/NativeSigninNoticeCard.jsx
//
// Admin → Announcements → the one-off "sign in once more" email to Apple
// and email/password accounts (native app cutover, Q-01). It only drives
// netlify/functions/admin-native-signin-notice.js, which owns who gets it,
// the opt-outs, the signed unsubscribe links and never-twice sending.
//
// Like the announcements send, it's a loop: each call works for a few
// seconds and returns { remaining }; this keeps calling until it's 0.
// Closing the tab mid-send is safe: Resume carries on, and nobody already
// sent to is sent to again.

'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Send, Eye, Mail, RefreshCw, AlertTriangle, Check, Download, KeyRound } from 'lucide-react';
import { Card, Button, Input, Modal } from '@/components/ui';
import { auth } from '@/lib/firebase';
import { apiUrl } from '@/lib/api';
import { injectUnsubscribeFooter } from '@/netlify/functions/lib/emailLayout';
import { nativeSigninNoticeEmail, SAMPLE_FIRST_NAME } from '@/netlify/functions/lib/nativeSigninNoticeEmail';

async function callNotice(body) {
  const idToken = await auth.currentUser.getIdToken();
  const res = await fetch(apiUrl('/.netlify/functions/admin-native-signin-notice'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
    body: JSON.stringify(body),
  });
  let data = {};
  try { data = await res.json(); } catch { /* non-JSON error page */ }
  return { status: res.status, ok: res.ok, data };
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const VARIANT_LABEL = { apple: 'Apple', password: 'Email' };

function downloadCsv(recipients) {
  const cell = (v) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const csv = ['email,variant', ...recipients.map((r) => `${cell(r.email)},${r.variant}`)].join('\n') + '\n';
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'native-signin-notice-recipients.csv';
  a.click();
  URL.revokeObjectURL(url);
}

function Stat({ label, value, tone }) {
  return (
    <div className="bg-base border border-subtle rounded-xl p-3">
      <div className={`text-2xl font-extrabold ${tone || 'text-primary'}`}>{value}</div>
      <div className="text-xs text-muted mt-0.5">{label}</div>
    </div>
  );
}

export default function NativeSigninNoticeCard({ busy, setBusy }) {
  const [variant, setVariant] = useState('apple');
  const [preview, setPreview] = useState(null); // admin-native-signin-notice preview answer
  const [progress, setProgress] = useState(null); // { counts, remaining, status }
  const [message, setMessage] = useState(null);
  const [confirm, setConfirm] = useState(null); // { count, retryFailed }
  const [typed, setTyped] = useState('');
  const cancelled = useRef(false);
  useEffect(() => () => { cancelled.current = true; }, []);

  const html = useMemo(() => {
    const email = nativeSigninNoticeEmail({ variant, firstName: SAMPLE_FIRST_NAME });
    // No mailing address in this email (admin-native-signin-notice.js).
    return injectUnsubscribeFooter(email.html, { url: '#', scope: 'announcements' });
  }, [variant]);

  const fail = (e) => setMessage({ tone: 'error', text: e.message });

  const loadPreview = async () => {
    const r = await callNotice({ mode: 'preview' });
    if (!r.ok) throw new Error(r.data.error || `Preview failed (${r.status})`);
    setPreview(r.data);
    return r.data;
  };

  const handlePreview = async () => {
    setBusy('notice-preview'); setMessage(null);
    try { await loadPreview(); } catch (e) { fail(e); } finally { setBusy(null); }
  };

  const handleTest = async (v) => {
    setBusy(`notice-test-${v}`); setMessage(null);
    try {
      const r = await callNotice({ mode: 'test', variant: v });
      if (!r.ok) throw new Error(r.data.error || `Test send failed (${r.status})`);
      setMessage({ tone: 'ok', text: `${VARIANT_LABEL[v]} test sent to ${r.data.sentTo}. Don't click its unsubscribe link: it's real.` });
    } catch (e) { fail(e); } finally { setBusy(null); }
  };

  const runSend = async (firstBody) => {
    setBusy('notice-send'); setMessage(null);
    let body = firstBody;
    try {
      for (;;) {
        if (cancelled.current) return;
        const r = await callNotice({ mode: 'send', ...body });
        if (r.status === 409 && r.data.busy) {
          setProgress({ counts: r.data.counts, remaining: r.data.remaining, status: 'sending' });
          await wait(4000);
          body = { resume: true };
          continue;
        }
        if (!r.ok) throw new Error(r.data.error || `Send failed (${r.status})`);
        setProgress(r.data);
        if (!r.data.remaining) break;
        body = { resume: true };
      }
      setMessage({ tone: 'ok', text: 'Sent.' });
    } catch (e) {
      setMessage({ tone: 'error', text: `${e.message}. Nobody already sent to will be sent to again; use Resume to carry on.` });
    } finally {
      setBusy(null);
      loadPreview().catch(() => {});
    }
  };

  const startConfirm = (count, retryFailed = false) => { setTyped(''); setConfirm({ count, retryFailed }); };
  const confirmSend = () => {
    const { count, retryFailed } = confirm;
    setConfirm(null);
    runSend({ confirmCount: count, ...(retryFailed ? { retryFailed: true } : {}) });
  };

  const counts = preview?.counts;
  const missing = preview?.missingConfig || [];
  const shown = progress?.counts || preview?.progress;
  const toSend = counts?.toSend.total ?? null;
  const started = !!preview?.campaign;
  const failed = shown?.failed || 0;
  // Something left over from a send that stopped part-way: it carries on
  // without a new confirmation.
  const unfinished = started && preview?.campaign?.status === 'sending' && toSend > 0;

  return (
    <Card>
      <div className="flex items-center gap-2 mb-1">
        <KeyRound className="w-5 h-5 text-brand" />
        <h2 className="text-lg font-bold text-primary">&ldquo;Sign in once more&rdquo; email (native app)</h2>
      </div>
      <p className="text-sm text-secondary mb-4">
        A one-off email to every account that signs in with Apple or an email and password: their session doesn&apos;t carry over to the
        native app. Opt-outs are respected, nobody gets it twice, and nothing sends until you type the count. Send it before raising
        the minimum supported iOS version to a native one.
      </p>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="flex gap-4" role="radiogroup" aria-label="Which version to preview">
            {['apple', 'password'].map((v) => (
              <label key={v} className="flex items-center gap-2 text-sm text-primary">
                <input type="radio" name="notice-variant" value={v} checked={variant === v} onChange={() => setVariant(v)} />
                {VARIANT_LABEL[v]} version
              </label>
            ))}
          </div>

          {counts && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                <Stat label="Will receive" value={counts.toSend.total} tone="text-brand" />
                <Stat label="Apple version" value={counts.toSend.apple} />
                <Stat label="Email version" value={counts.toSend.password} />
                <Stat label="Opted out" value={counts.skipped.optedOut} />
                <Stat label="Already sent" value={counts.skipped.alreadySent} />
                <Stat label="Failed earlier" value={counts.skipped.failedBefore} />
              </div>
              <p className="text-xs text-muted">
                {counts.accounts} accounts: {counts.apple} Apple ({counts.applePrivateRelay} private relay), {counts.password} email and password
                ({counts.alsoGoogle} of these also linked to Google, included). Left out: {counts.otherProvider} Google-only,
                {' '}{counts.anonymous} guests, {counts.skipped.disabled} disabled, {counts.skipped.noEmail} with no address.
              </p>
              {preview.recipients?.length > 0 && (
                <Button variant="ghost" size="sm" icon={Download} onClick={() => downloadCsv(preview.recipients)}>Download the list (CSV)</Button>
              )}
            </div>
          )}

          {shown && (started || progress) && (
            <p className="text-sm text-secondary">
              Progress: {shown.sent} sent · {shown.failed} failed · {shown.skipped} skipped · {shown.pending} remaining
            </p>
          )}

          {missing.length > 0 && (
            <p className="text-sm text-danger flex items-start gap-1.5">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" /> Sending is disabled until these are set in Netlify: {missing.join(', ')}.
            </p>
          )}

          {message && (
            <div className={`flex items-start gap-2 text-sm ${message.tone === 'error' ? 'text-danger' : 'text-brand'}`}>
              {message.tone === 'error' ? <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" /> : <Check className="w-4 h-4 mt-0.5 shrink-0" />}
              <span>{message.text}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" icon={Eye} loading={busy === 'notice-preview'} disabled={!!busy} onClick={handlePreview}>See counts</Button>
            <Button variant="secondary" icon={Mail} loading={busy === 'notice-test-apple'} disabled={!!busy} onClick={() => handleTest('apple')}>Send Apple test to me</Button>
            <Button variant="secondary" icon={Mail} loading={busy === 'notice-test-password'} disabled={!!busy} onClick={() => handleTest('password')}>Send email test to me</Button>
          </div>
          <div className="flex flex-wrap gap-3">
            {unfinished ? (
              <Button icon={RefreshCw} loading={busy === 'notice-send'} disabled={!!busy || missing.length > 0} onClick={() => runSend({ resume: true })}>
                Resume ({toSend} remaining)
              </Button>
            ) : (
              <Button
                icon={Send}
                loading={busy === 'notice-send'}
                disabled={!!busy || !toSend || missing.length > 0}
                onClick={() => startConfirm(toSend)}
              >
                {toSend != null ? `Send to ${toSend} ${toSend === 1 ? 'person' : 'people'}` : 'Send (see counts first)'}
              </Button>
            )}
            {busy !== 'notice-send' && failed > 0 && counts && (
              <Button variant="secondary" icon={RefreshCw} disabled={!!busy || missing.length > 0} onClick={() => startConfirm(toSend + failed, true)}>
                Retry {failed} failed
              </Button>
            )}
          </div>
        </div>
        <iframe title="Sign in once more email preview" sandbox="" srcDoc={html} className="w-full min-h-[480px] rounded-xl border border-subtle bg-white" />
      </div>

      <Modal
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={confirm?.retryFailed ? 'Retry the failed sends?' : 'Send the "sign in once more" email?'}
        size="sm"
        footer={(
          <>
            <Button variant="secondary" onClick={() => setConfirm(null)}>Cancel</Button>
            <Button icon={Send} disabled={typed.trim() !== String(confirm?.count)} onClick={confirmSend}>Send to {confirm?.count}</Button>
          </>
        )}
      >
        <p className="text-sm text-secondary mb-3">
          It will be emailed to <strong className="text-primary">{confirm?.count} {confirm?.count === 1 ? 'person' : 'people'}</strong>. This can&apos;t be
          undone. Type <strong className="text-primary">{confirm?.count}</strong> to confirm.
        </p>
        <Input label="Recipient count" value={typed} onChange={(e) => setTyped(e.target.value)} inputMode="numeric" autoFocus />
      </Modal>
    </Card>
  );
}
