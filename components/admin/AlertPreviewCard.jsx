'use client';

// components/admin/AlertPreviewCard.jsx
//
// Admin → Emails: one alert's email and push, by sample. Preview shows both;
// "Send test to me" sends both to your own address and devices, marked
// [Test]. The server does all of it (netlify/functions/lib/adminAlertPreview.js).
// Used by AnniversaryEmailCard and MorningAfterCard.

import { useState } from 'react';
import { Eye, Send } from 'lucide-react';
import { authedFetch } from '@/lib/api';
import { Card, Modal, Tabs } from '@/components/ui';

async function call(endpoint, body) {
  const res = await authedFetch(`/.netlify/functions/${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Failed (${res.status})`);
  return data;
}

const SOURCE = {
  your_shows: 'From your own shows: links open them.',
  sample: 'Sample data: you don’t have shows for this case, so its links lead nowhere.',
};

export default function AlertPreviewCard({ icon: Icon, title, description, endpoint, samples }) {
  const [sample, setSample] = useState(samples[0].id);
  const [preview, setPreview] = useState(null); // { subject, html, push, source, items }
  const [loading, setLoading] = useState(false);
  const [testState, setTestState] = useState(null); // null | 'sending' | { ok, message }
  const label = samples.find((s) => s.id === sample).label;

  const openPreview = async () => {
    setLoading(true);
    setTestState(null);
    try {
      setPreview(await call(endpoint, { sample, action: 'preview' }));
    } catch (e) {
      setTestState({ ok: false, message: e.message });
    } finally {
      setLoading(false);
    }
  };

  const sendTest = async () => {
    setTestState('sending');
    try {
      const r = await call(endpoint, { sample, action: 'send' });
      const parts = [r.emailed ? `Email sent to ${r.to}.` : 'Email not sent.'];
      if (!r.pushAllowed) parts.push('No push: that needs the admin claim.');
      else if (!r.devices) parts.push('No push: no devices registered.');
      else parts.push(r.reached ? `Push sent to ${r.devices} device${r.devices === 1 ? '' : 's'}.` : 'Push failed.');
      parts.push(SOURCE[r.source] || '');
      setTestState({ ok: r.emailed || r.reached, message: parts.join(' ') });
    } catch (e) {
      setTestState({ ok: false, message: e.message });
    }
  };

  // The preview Modal sits outside the card: backdrop-blur makes the card
  // the containing block for position: fixed (WelcomeEmailCard.jsx).
  return (
    <>
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-primary flex items-center gap-2">
              <Icon className="w-5 h-5 text-brand" /> {title}
            </h2>
            <p className="text-xs text-muted">{description}</p>
          </div>
          <div className="flex gap-2 shrink-0">
            <button type="button" onClick={openPreview} disabled={loading}
              className="flex items-center gap-1.5 px-3 py-2 bg-hover hover:bg-active border border-subtle rounded-xl text-sm font-medium text-secondary disabled:opacity-50">
              <Eye className="w-4 h-4" /> {loading ? 'Loading…' : 'Preview'}
            </button>
            <button type="button" onClick={sendTest} disabled={testState === 'sending'}
              className="flex items-center gap-1.5 px-3 py-2 bg-brand-subtle hover:bg-brand/20 border border-brand/30 rounded-xl text-sm font-medium text-brand disabled:opacity-50">
              <Send className="w-4 h-4" /> {testState === 'sending' ? 'Sending…' : 'Send test to me'}
            </button>
          </div>
        </div>
        <Tabs className="mt-3" tabs={samples} value={sample} onChange={(id) => { setSample(id); setTestState(null); }} />
        {testState && testState !== 'sending' && (
          <p className={`mt-2 text-xs ${testState.ok ? 'text-brand' : 'text-danger'}`}>{testState.message}</p>
        )}
      </Card>
      <Modal open={!!preview} onClose={() => setPreview(null)} title={`${title}: ${label}`} size="lg">
        {preview && (
          <div className="space-y-3">
            <div className="rounded-xl border border-subtle bg-hover p-3 text-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Push</p>
              <p className="font-semibold text-primary">{preview.push.title}</p>
              <p className="text-secondary">{preview.push.body}</p>
              <p className="text-xs text-muted break-all">Opens {preview.push.link}</p>
            </div>
            <p className="text-sm text-secondary"><span className="text-muted">Subject:</span> {preview.subject}</p>
            <p className="text-xs text-muted">{SOURCE[preview.source]}</p>
            <iframe title={`${title} preview`} srcDoc={preview.html} sandbox="" className="w-full h-[60vh] bg-white rounded-xl border border-subtle" />
          </div>
        )}
      </Modal>
    </>
  );
}
