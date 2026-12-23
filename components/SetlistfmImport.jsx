'use client';

// components/SetlistfmImport.jsx
//
// Bring over a setlist.fm account: every show marked "I was there", for
// every band (Scan / Import → setlist.fm; accounts only).
//
//   start -> confirm ("Is this you?") -> reading -> review -> importing -> done
//
// netlify/functions/setlistfm-attended.js reads one page of the list per
// call and compares the rows with My Shows; the paging, its pace and its
// retries are heardImportPaging.js, the same as the Songs I've heard tool.
// What is ticked is saved by normalize-show in batches (lib/showAdd.js
// commitAttendedRows). Nothing is saved before the review, stopping keeps
// what is saved, and running it again adds only what is missing.
//
// setlist.fm's terms don't let us keep its setlists, so these shows come in
// without songs (docs/setlistfm-compliance.md). The first screen says so.

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ListChecks, Loader2 } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { Button, EmptyState, Input } from '@/components/ui';
import { Panel, Notice, PrimaryButton, SecondaryButton } from '@/components/importParts';
import { SetlistfmCredit } from '@/components/shows/SetlistfmAttribution';
import { authedFetch } from '@/lib/api';
import { formatDate } from '@/lib/utils';
import { today } from '@/lib/showDate';
import { uniqueRows, groupByYear } from '@/lib/attendedImport';
import { importAttended } from '@/netlify/functions/lib/heardImportPaging';

const OFFLINE = 'Couldn’t reach MySetlists. Check your connection and try again.';
const plural = (n, one, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function ask(body) {
  const res = await authedFetch('/.netlify/functions/setlistfm-attended', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

const CAN_ADD = new Set(['new', 'possible']);

const STATUS_TEXT = {
  logged: () => 'Already in your shows',
  repeat: () => 'Same band, venue and day as another show here. One is kept.',
  possible: (row) => `Maybe already in your shows${row.existing?.venue ? `, at ${row.existing.venue}` : ''}. Tick it if it’s a different show.`,
};

function Bar({ done, total, label }) {
  return (
    <div
      className="mt-4 h-2 rounded-full bg-active overflow-hidden"
      role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={total || 1} aria-valuenow={done}
    >
      <div className="h-full bg-brand transition-all" style={{ width: `${total ? Math.min(100, (done / total) * 100) : 0}%` }} />
    </div>
  );
}

function YearGroup({ year, rows, open, onToggleOpen, picked, onPick }) {
  const addable = rows.filter((r) => CAN_ADD.has(r.status));
  const ticked = addable.filter((r) => picked.has(r.setlistfmId)).length;
  const all = addable.length > 0 && ticked === addable.length;
  return (
    <section className="border-b border-subtle">
      <div className="flex items-center gap-3">
        <label className="flex items-center justify-center w-8 min-h-touch flex-shrink-0">
          <input
            type="checkbox"
            className="w-5 h-5 accent-brand"
            checked={all}
            disabled={!addable.length}
            ref={(el) => { if (el) el.indeterminate = ticked > 0 && !all; }}
            onChange={() => onPick(addable, !all)}
            aria-label={`Import every show from ${year}`}
          />
        </label>
        <button type="button" onClick={onToggleOpen} aria-expanded={open} className="flex-1 flex items-center justify-between min-h-touch text-left">
          <span className="text-primary font-semibold">{year}</span>
          <span className="flex items-center gap-2 text-sm text-secondary">
            {addable.length ? `${ticked} of ${plural(addable.length, 'show')}` : 'All in your shows'}
            <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
          </span>
        </button>
      </div>
      {open && (
        <ul className="divide-y divide-subtle border-t border-subtle">
          {rows.map((r) => {
            const can = CAN_ADD.has(r.status);
            const where = [r.venue, [r.city, r.state || r.country].filter(Boolean).join(', ')].filter(Boolean).join(' · ');
            return (
              <li key={r.setlistfmId}>
                <label className={`flex gap-3 py-2.5 ${can ? 'cursor-pointer' : 'opacity-60'}`}>
                  <span className="w-8 flex justify-center pt-0.5 flex-shrink-0">
                    <input
                      type="checkbox"
                      className="w-5 h-5 accent-brand"
                      checked={can && picked.has(r.setlistfmId)}
                      disabled={!can}
                      onChange={(e) => onPick([r], e.target.checked)}
                    />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-primary text-sm font-medium">{r.artist}</span>
                    <span className="block text-secondary text-xs">{formatDate(r.date)}{where ? ` · ${where}` : ''}</span>
                    {STATUS_TEXT[r.status] && (
                      <span className={`block text-xs mt-0.5 ${r.status === 'possible' ? 'text-amber' : 'text-muted'}`}>{STATUS_TEXT[r.status](r)}</span>
                    )}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default function SetlistfmImport({ onImport, onNavigate, guestMode = false }) {
  const { openAuthModal } = useApp();
  const [step, setStep] = useState('start');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [account, setAccount] = useState(null); // { username, total, sample }
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [list, setList] = useState(null);       // { rows, future, unreadable, missed, note }
  const [picked, setPicked] = useState(() => new Set());
  const [openYears, setOpenYears] = useState(() => new Set());
  const [result, setResult] = useState(null);
  // The reading or saving under way. A new one, Cancel or leaving the page
  // moves the number on, which stops the one before; what is saved stays.
  const run = useRef(0);

  useEffect(() => () => { run.current += 1; }, []);

  // A long review leaves the page scrolled down; each step starts at its top.
  const top = useRef(null);
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    requestAnimationFrame(() => top.current?.scrollIntoView({ block: 'start', behavior: 'instant' }));
  }, [step]);

  const years = useMemo(() => (list ? groupByYear(list.rows) : []), [list]);
  const toSave = useMemo(() => (list ? list.rows.filter((r) => CAN_ADD.has(r.status) && picked.has(r.setlistfmId)) : []), [list, picked]);

  if (guestMode) {
    return (
      <EmptyState
        icon={ListChecks}
        tone="brand"
        title="Create a free account to bring over your setlist.fm shows"
        body="Type your setlist.fm username and we’ll add every show you marked “I was there”. It needs an account so your shows are saved."
        action={<Button onClick={() => openAuthModal('signup')}>Create free account</Button>}
      />
    );
  }

  const startOver = (message = '') => {
    run.current += 1;
    setStep('start'); setError(message); setAccount(null); setList(null); setResult(null); setPicked(new Set());
  };

  const find = async (e) => {
    e.preventDefault();
    const username = name.trim().replace(/^@/, '');
    if (!username) { setError('Type your setlist.fm username.'); return; }
    setBusy(true); setError('');
    let res = null;
    try { res = await ask({ action: 'page', username, page: 1 }); } catch { /* offline, below */ }
    setBusy(false);
    if (!res) { setError(OFFLINE); return; }
    const { json } = res;
    if (!json.ok) {
      setError(json.error === 'busy'
        ? 'setlist.fm is busy right now. Wait a minute and try again.'
        : json.message || 'Something went wrong. Try again in a few minutes.');
      return;
    }
    if (!json.total) {
      setError(`${username} has no attended shows on setlist.fm. Shows you mark “I was there” on setlist.fm will appear here.`);
      return;
    }
    const past = json.rows.filter((r) => r.date <= today());
    setAccount({ username, total: json.total, sample: (past.length ? past : json.rows).slice(0, 3) });
    setStep('confirm');
  };

  const readAll = async () => {
    const mine = ++run.current;
    const stopped = () => run.current !== mine;
    setError('');
    setProgress({ done: 0, total: account.total });
    setStep('reading');
    let unreadable = 0;
    const out = await importAttended({
      sleep,
      cancelled: stopped,
      merge: (rows) => { const unique = uniqueRows(rows); return { rows: unique, attended: unique.length }; },
      onProgress: (p) => !stopped() && setProgress({ done: p.checked, total: p.total }),
      fetchPage: async (page) => {
        const { status, json } = await ask({ action: 'page', username: account.username, page });
        if (json.ok) unreadable += json.unreadable || 0;
        return { status, json: { ...json, nights: json.rows } };
      },
    });
    if (stopped()) return;
    if (out.error) { startOver(out.error === 'busy' ? 'setlist.fm is busy right now. Wait a minute and try again.' : 'setlist.fm isn’t answering right now. Try again in a few minutes.'); return; }

    let reviewed = null;
    try { reviewed = await ask({ action: 'review', rows: out.rows, today: today() }); } catch { /* offline, below */ }
    if (stopped()) return;
    if (!reviewed || !reviewed.json.ok) { startOver(reviewed ? reviewed.json.message || OFFLINE : OFFLINE); return; }
    const all = out.rows.map((r, i) => ({ ...r, ...reviewed.json.reviews[i] }));
    const rows = all.filter((r) => r.status !== 'future');
    const missed = Math.max(0, out.total - out.checked);
    setList({
      rows, future: all.length - rows.length, unreadable, missed,
      note: out.stoppedBy === 'daily_limit' ? 'limit' : missed ? 'pages' : '',
    });
    setPicked(new Set(rows.filter((r) => r.status === 'new').map((r) => r.setlistfmId)));
    const groups = groupByYear(rows);
    setOpenYears(new Set((rows.length <= 60 ? groups : groups.slice(0, 1)).map((g) => g.year)));
    setStep('review');
  };

  const pick = (rows, on) => setPicked((prev) => {
    const next = new Set(prev);
    rows.forEach((r) => (on ? next.add(r.setlistfmId) : next.delete(r.setlistfmId)));
    return next;
  });

  const save = async () => {
    const mine = ++run.current;
    setProgress({ done: 0, total: toSave.length });
    setStep('importing');
    try {
      const outcome = await onImport(toSave, {
        cancelled: () => run.current !== mine,
        onProgress: (n) => setProgress({ done: n, total: toSave.length }),
      });
      setResult(outcome);
    } catch {
      setResult({ added: [], already: 0, failed: [], left: toSave.length, stoppedBy: 'offline' });
    }
    setStep('done');
  };

  const already = list ? list.rows.filter((r) => r.status === 'logged').length : 0;

  return (
    <div ref={top} style={{ scrollMarginTop: 96 }}>
    <Panel>
      {step === 'start' && (
        <form onSubmit={find}>
          <h2 className="text-primary text-lg font-semibold">Bring over your setlist.fm shows</h2>
          <p className="text-secondary text-sm mt-2">
            Type your setlist.fm username to add every show you marked “I was there”. You&apos;ll check the list before anything is saved.
          </p>
          <div className="mt-4 flex flex-col sm:flex-row sm:items-end gap-3">
            <Input
              label="setlist.fm username"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="search"
              maxLength={65}
              containerClassName="flex-1"
            />
            <PrimaryButton type="submit" disabled={busy}>
              {busy ? <span className="inline-flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" />Looking</span> : 'Find my shows'}
            </PrimaryButton>
          </div>
          {error && <Notice>{error}</Notice>}
          <div className="mt-6 text-sm text-secondary space-y-2">
            <p className="text-primary font-medium">What comes over</p>
            <p>The band, date, venue, city and tour of each show, with a link to its setlist on setlist.fm.</p>
            <p>
              <span className="text-primary">Not the songs.</span> setlist.fm doesn&apos;t let other sites keep its setlists, so these shows
              count in your show, band and venue numbers but not your song stats. Goose shows do get their songs, from the band&apos;s own archive.
            </p>
          </div>
        </form>
      )}

      {step === 'confirm' && (
        <div>
          <h2 className="text-primary text-lg font-semibold">Is this you?</h2>
          <p className="text-secondary text-sm mt-2">
            <a href={`https://www.setlist.fm/user/${encodeURIComponent(account.username)}`} target="_blank" rel="noopener" className="text-brand font-semibold hover:underline">{account.username}</a>
            {' '}has {plural(account.total, 'attended show')} on setlist.fm. The latest:
          </p>
          <ul className="mt-3 space-y-1.5">
            {account.sample.map((r) => (
              <li key={r.setlistfmId} className="text-sm text-secondary">
                <span className="text-primary font-medium">{r.artist}</span> · {formatDate(r.date)}{r.venue ? ` · ${r.venue}` : ''}
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap gap-3">
            <PrimaryButton onClick={readAll}>Yes, get my shows</PrimaryButton>
            <SecondaryButton onClick={() => startOver()}>No, change username</SecondaryButton>
          </div>
          <SetlistfmCredit />
        </div>
      )}

      {step === 'reading' && (
        <div aria-live="polite">
          <h2 className="text-primary text-lg font-semibold">Reading {account.username}&apos;s shows</h2>
          <p className="text-secondary text-sm mt-2">{progress.done.toLocaleString()} of {plural(progress.total, 'show')} checked. Keep this page open.</p>
          <Bar done={progress.done} total={progress.total} label="Shows checked" />
          <SecondaryButton className="mt-6" onClick={() => startOver()}>Cancel</SecondaryButton>
        </div>
      )}

      {step === 'review' && (
        <div>
          <h2 className="text-primary text-lg font-semibold">
            {list.rows.some((r) => CAN_ADD.has(r.status)) ? 'Check your shows' : 'All of these are already in your shows'}
          </h2>
          <ul className="text-secondary text-sm mt-2 space-y-1">
            {already > 0 && <li>{plural(already, 'show is', 'shows are')} already in your shows.</li>}
            {list.future > 0 && <li>{plural(list.future, 'show', 'shows')} still to come {list.future === 1 ? 'was' : 'were'} left out.</li>}
            {list.unreadable > 0 && <li>{plural(list.unreadable, 'entry has', 'entries have')} no band or date on setlist.fm and can&apos;t be added.</li>}
          </ul>
          {list.note === 'limit' && <Notice tone="amber">That&apos;s as much of setlist.fm as one account can read in a day. {plural(list.missed, 'show')} {list.missed === 1 ? 'is' : 'are'} left: import these now, then come back tomorrow for the rest.</Notice>}
          {list.note === 'pages' && <Notice tone="amber">setlist.fm didn&apos;t answer for {plural(list.missed, 'show')}. Import these now, then run this again to get the rest.</Notice>}

          <div className="mt-4 border-t border-subtle">
            {years.map((g) => (
              <YearGroup
                key={g.year}
                year={g.year}
                rows={g.rows}
                open={openYears.has(g.year)}
                onToggleOpen={() => setOpenYears((prev) => { const next = new Set(prev); if (!next.delete(g.year)) next.add(g.year); return next; })}
                picked={picked}
                onPick={pick}
              />
            ))}
          </div>
          <SetlistfmCredit />
          <div className="mt-6 flex flex-wrap gap-3">
            <PrimaryButton onClick={save} disabled={!toSave.length}>Import {plural(toSave.length, 'show')}</PrimaryButton>
            <SecondaryButton onClick={() => startOver()}>Start over</SecondaryButton>
          </div>
        </div>
      )}

      {step === 'importing' && (
        <div aria-live="polite">
          <h2 className="text-primary text-lg font-semibold">Adding your shows</h2>
          <p className="text-secondary text-sm mt-2">{progress.done.toLocaleString()} of {plural(progress.total, 'show')} saved. Keep this page open.</p>
          <Bar done={progress.done} total={progress.total} label="Shows saved" />
          <SecondaryButton className="mt-6" onClick={() => { run.current += 1; }}>Stop (keeps what&apos;s saved)</SecondaryButton>
        </div>
      )}

      {step === 'done' && (
        <div>
          <h2 className="text-primary text-lg font-semibold flex items-center gap-2">
            {result.added.length > 0 && <Check className="w-5 h-5 text-success" aria-hidden="true" />}
            {result.added.length > 0 ? `${plural(result.added.length, 'show')} added` : 'No shows were added'}
          </h2>
          {result.already > 0 && <p className="text-secondary text-sm mt-2">{plural(result.already, 'show was', 'shows were')} already in your shows.</p>}
          {result.stoppedBy === 'cancelled' && result.left > 0 && <p className="text-secondary text-sm mt-2">You stopped with {plural(result.left, 'show')} to go. Run this again any time to add the rest.</p>}
          {result.stoppedBy === 'offline' && <Notice>We lost the connection with {plural(result.left, 'show')} to go. What&apos;s saved is safe. Run this again to add the rest.</Notice>}
          {result.stoppedBy === 'limit' && <Notice tone="amber">That&apos;s as many shows as one account can add in a day. Run this again tomorrow to add the last {plural(result.left, 'show')}.</Notice>}
          {result.failed.length > 0 && (
            <Notice>
              {plural(result.failed.length, 'show')} couldn&apos;t be saved:
              <ul className="mt-2 space-y-1">
                {result.failed.slice(0, 20).map((f) => <li key={f.row.setlistfmId}>{f.row.artist}, {formatDate(f.row.date)}</li>)}
              </ul>
            </Notice>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            <PrimaryButton onClick={() => onNavigate('shows')}>See my shows</PrimaryButton>
            <SecondaryButton onClick={() => startOver()}>{result.left > 0 ? 'Run it again' : 'Import another account'}</SecondaryButton>
          </div>
        </div>
      )}
    </Panel>
    </div>
  );
}
