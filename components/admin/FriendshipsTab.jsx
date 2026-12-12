// components/admin/FriendshipsTab.jsx
//
// Admin → Friendships (5.60.61). Read-only: every friend connection, one row
// per pair, and the tiles that say whether the friend loop is working.
// Nothing here edits, removes or creates a friendship, and records that
// shouldn't exist (one-sided edges, duplicates, a block that left an edge
// behind) are flagged, never hidden or fixed.
//
// Data comes from netlify/functions/admin-friendships.js; the browser never
// reads anyone's friends list. Search, filter, sort and the CSV are
// lib/adminFriendships.js, over the one response.

'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronRight, ChevronUp, Download, RefreshCw, UserPlus, X } from 'lucide-react';
import { Card, Button, Tabs, Badge, Spinner, EmptyState, StatTile, SearchField, Avatar } from '@/components/ui';
import Tip from '@/components/ui/Tip';
import { auth } from '@/lib/firebase';
import { apiUrl } from '@/lib/api';
import { today as localToday } from '@/lib/showDate';
import { filterFriendships, sortFriendships, friendshipsCsv, STATUS_LABELS, ISSUE_LABELS } from '@/lib/adminFriendships';

const STATUS_TONES = { friends: 'green', pending: 'amber', 'one-sided': 'red' };
const SORTS = [
  { key: 'since', label: 'Since', desc: 'Newest first', asc: 'Oldest first' },
  { key: 'a', label: 'User A', desc: 'Z to A', asc: 'A to Z' },
  { key: 'b', label: 'User B', desc: 'Z to A', asc: 'A to Z' },
  { key: 'status', label: 'Status', desc: 'One-sided first', asc: 'Friends first' },
  { key: 'issues', label: 'Issues', desc: 'Most first', asc: 'Fewest first' },
];
const th = 'px-3 py-3 text-xs font-semibold text-secondary uppercase tracking-wide whitespace-nowrap text-left';

function fmt(ms) {
  return ms ? new Date(ms).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : null;
}

function downloadCsv(filename, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// Opening a user replaces the whole admin page, so this tab unmounts. What
// it showed and how it was filtered come back with it; the data reloads.
let saved = null;

export default function FriendshipsTab({ onOpenUser, openableIds }) {
  const [data, setData] = useState(saved?.data || null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState(saved?.status || 'all');
  const [search, setSearch] = useState(saved?.search || '');
  const [focus, setFocus] = useState(saved?.focus || null);
  const [sort, setSort] = useState(saved?.sort || { key: 'since', dir: 'desc' });
  useEffect(() => { saved = { data, status, search, focus, sort }; }, [data, status, search, focus, sort]);

  const load = async () => {
    setLoading(true); setError(null);
    try {
      const idToken = await auth.currentUser.getIdToken();
      const res = await fetch(apiUrl('/.netlify/functions/admin-friendships'), {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || `Failed to load (${res.status})`);
      setData(body);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  const people = useMemo(() => data?.people || {}, [data]);
  const rows = useMemo(() => data?.rows || [], [data]);

  // Status counts follow the search and "Friends of…", so each tab says
  // how many rows it would show.
  const scoped = useMemo(() => filterFriendships(rows, { status: 'all', search, focus }, people), [rows, search, focus, people]);
  const counts = useMemo(() => ({
    all: scoped.length,
    friends: scoped.filter((r) => r.status === 'friends').length,
    pending: scoped.filter((r) => r.status === 'pending').length,
    'one-sided': scoped.filter((r) => r.status === 'one-sided').length,
    issues: scoped.filter((r) => r.issues.length).length,
  }), [scoped]);
  const visible = useMemo(
    () => sortFriendships(filterFriendships(scoped, { status }, people), sort, people),
    [scoped, status, sort, people],
  );

  const nameOf = (uid) => (people[uid] && people[uid].name) || '';
  const clickSort = (key) => setSort((s) => (s.key === key ? { key, dir: s.dir === 'desc' ? 'asc' : 'desc' } : { key, dir: key === 'a' || key === 'b' ? 'asc' : 'desc' }));
  const exportCsv = () => downloadCsv(`friendships-${focus ? `${(nameOf(focus) || 'user').replace(/\W+/g, '-').toLowerCase()}-` : ''}${localToday()}.csv`, friendshipsCsv(visible, people));

  if (!data) {
    return (
      <Card>
        {error ? (
          <div className="flex flex-wrap items-center gap-3 text-danger text-sm">
            <AlertTriangle className="w-4 h-4" /> {error}
            <Button variant="ghost" size="sm" icon={RefreshCw} loading={loading} onClick={load}>Try again</Button>
          </div>
        ) : (
          <div className="flex justify-center py-8"><Spinner /></div>
        )}
      </Card>
    );
  }

  const s = data.summary;
  const SortHeader = ({ k, label }) => {
    const active = sort.key === k;
    const Icon = active && sort.dir === 'asc' ? ChevronUp : ChevronDown;
    return (
      <th className={th} aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
        <button type="button" onClick={() => clickSort(k)} className={`inline-flex items-center gap-1 uppercase tracking-wide hover:text-primary ${active ? 'text-brand' : ''}`}>
          {label}
          <Icon className={`w-3.5 h-3.5 ${active ? '' : 'opacity-30'}`} />
        </button>
      </th>
    );
  };

  const Person = ({ uid }) => {
    const p = people[uid];
    if (!p) {
      return (
        <div className="min-w-0">
          <div className="text-secondary italic">Deleted account</div>
          <div className="text-xs text-muted font-mono truncate">{uid.slice(0, 8)}</div>
        </div>
      );
    }
    return (
      <div className="flex items-center gap-2.5 min-w-0">
        <Avatar src={p.photoURL || undefined} name={p.name || p.email} size="sm" className="shrink-0" />
        <div className="min-w-0">
          <Tip text={`Show ${p.name || 'this user'}’s connections`}>
            <button type="button" onClick={() => setFocus(uid)} className="block max-w-full text-left font-medium text-primary truncate hover:text-brand hover:underline">
              {p.name || 'Anonymous'}
            </button>
          </Tip>
          <div className="text-xs text-muted truncate">{p.email || '—'}</div>
        </div>
        {openableIds && openableIds.has(uid) && (
          <Tip text="Open in Users">
            <button type="button" onClick={() => onOpenUser(uid)} aria-label={`Open ${p.name || 'user'} in Users`}
              className="shrink-0 p-1 rounded-lg text-muted hover:text-primary hover:bg-hover">
              <ChevronRight className="w-4 h-4" />
            </button>
          </Tip>
        )}
      </div>
    );
  };

  const currentSort = SORTS.find((x) => x.key === sort.key);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile value={s.friendships.toLocaleString()} label="Friendships" tone="brand" />
        <StatTile value={s.pending.toLocaleString()} label="Pending requests" tone="amber" />
        <StatTile value={s.usersWithFriends.toLocaleString()} label={`Users with a friend · ${s.usersWithFriendsPct}%`} />
        <StatTile value={s.usersWithoutFriends.toLocaleString()} label={`Users with none · ${s.usersWithoutFriendsPct}%`} />
      </div>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <StatTile value={s.avgFriends} label="Average friends, among users with one" />
        <Card>
          <div className="text-[13px] text-secondary font-medium mb-3">Most connected</div>
          {s.topConnected.length === 0 ? (
            <div className="text-sm text-muted">No friendships yet</div>
          ) : (
            <ol className="space-y-2">
              {s.topConnected.map((t, i) => (
                <li key={t.uid} className="flex items-center gap-3 text-sm">
                  <span className="w-4 text-muted tabular-nums">{i + 1}</span>
                  <Avatar src={people[t.uid]?.photoURL || undefined} name={nameOf(t.uid)} size="sm" className="shrink-0" />
                  <button type="button" onClick={() => setFocus(t.uid)} className="min-w-0 flex-1 text-left text-primary truncate hover:text-brand hover:underline">
                    {nameOf(t.uid) || 'Anonymous'}
                  </button>
                  <span className="text-secondary tabular-nums">{t.friends} {t.friends === 1 ? 'friend' : 'friends'}</span>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>

      {(s.oneSided > 0 || s.withIssues > 0) && (
        <button type="button" onClick={() => setStatus('issues')}
          className="w-full flex items-start gap-2 text-left bg-amber/10 border border-amber/30 text-amber rounded-xl px-4 py-3 text-sm">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>
            {s.withIssues.toLocaleString()} {s.withIssues === 1 ? 'pair has' : 'pairs have'} records that shouldn&rsquo;t exist
            {s.oneSided ? `, ${s.oneSided.toLocaleString()} of them one-sided` : ''}. Shown, not fixed. Click to see them.
          </span>
        </button>
      )}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <Tabs
            value={status}
            onChange={setStatus}
            tabs={[
              { id: 'all', label: 'All', count: counts.all },
              { id: 'friends', label: 'Friends', count: counts.friends },
              { id: 'pending', label: 'Pending', count: counts.pending },
              { id: 'one-sided', label: 'One-sided', count: counts['one-sided'] },
              { id: 'issues', label: 'Issues', count: counts.issues },
            ]}
          />
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" icon={RefreshCw} loading={loading} onClick={load}>Refresh</Button>
            <Button variant="secondary" size="sm" icon={Download} onClick={exportCsv} disabled={visible.length === 0}>Export CSV</Button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <SearchField value={search} onChange={setSearch} placeholder="Search either user by name or email" className="flex-1" />
          {focus && (
            <button type="button" onClick={() => setFocus(null)}
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-brand-subtle text-brand border border-brand/30">
              Friends of {nameOf(focus) || 'this user'}
              <X className="w-3.5 h-3.5" aria-label="Clear" />
            </button>
          )}
          {/* Headers sort on wider screens; this is the same control for a
              phone, where the table scrolls sideways. */}
          <div className="flex gap-2 md:hidden">
            <select aria-label="Sort by" value={sort.key} onChange={(e) => setSort({ key: e.target.value, dir: 'desc' })}
              className="flex-1 bg-base border border-subtle rounded-lg px-3 py-2 text-sm text-primary focus:outline-none focus:ring-2 focus:ring-brand">
              {SORTS.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
            </select>
            <button type="button" onClick={() => setSort((x) => ({ ...x, dir: x.dir === 'desc' ? 'asc' : 'desc' }))}
              className="shrink-0 px-3 py-2 rounded-lg text-xs font-medium bg-hover border border-subtle text-secondary">
              {currentSort?.[sort.dir]}
            </button>
          </div>
        </div>

        {visible.length === 0 ? (
          <EmptyState icon={UserPlus} title={rows.length ? 'Nothing matches' : 'No friendships yet'}
            body={rows.length ? 'No connections match this search and filter.' : 'Nobody has a friend or a pending request yet.'} />
        ) : (
          <div className="overflow-x-auto -mx-4 md:mx-0">
            <table className="w-full min-w-[900px] text-sm">
              <thead>
                <tr className="border-b border-subtle">
                  <SortHeader k="a" label="User A" />
                  <SortHeader k="b" label="User B" />
                  <SortHeader k="status" label="Status" />
                  <SortHeader k="since" label="Since" />
                  <SortHeader k="issues" label="Issues" />
                </tr>
              </thead>
              <tbody className="divide-y divide-subtle">
                {visible.map((r) => (
                  <tr key={r.id} className="align-top">
                    <td className="px-3 py-3 max-w-[260px]"><Person uid={r.a} /></td>
                    <td className="px-3 py-3 max-w-[260px]"><Person uid={r.b} /></td>
                    <td className="px-3 py-3">
                      <Badge size="sm" tone={STATUS_TONES[r.status]}>{STATUS_LABELS[r.status]}</Badge>
                      {r.status === 'pending' && r.sentBy && (
                        <div className="text-xs text-muted mt-1">Sent by {nameOf(r.sentBy) || 'a deleted account'}</div>
                      )}
                      {r.status === 'one-sided' && (
                        <div className="text-xs text-muted mt-1">Only {nameOf(r.a) || 'User A'} lists them</div>
                      )}
                    </td>
                    <td className="px-3 py-3 text-secondary whitespace-nowrap">
                      {fmt(r.since) || <span className="text-muted italic">Unknown</span>}
                      {r.status === 'pending' && <div className="text-xs text-muted">requested</div>}
                    </td>
                    <td className="px-3 py-3">
                      {r.issues.length === 0 ? <span className="text-muted">—</span> : (
                        <div className="flex flex-wrap gap-1">
                          {r.issues.map((i) => <Badge key={i} size="sm" tone="amber">{ISSUE_LABELS[i] || i}</Badge>)}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="text-xs text-muted mt-3">
          {visible.length.toLocaleString()} of {rows.length.toLocaleString()} {rows.length === 1 ? 'pair' : 'pairs'}
          {data.generatedAt && <> · loaded {new Date(data.generatedAt).toLocaleTimeString()}</>}
        </div>
      </Card>
    </div>
  );
}
