'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronDown } from 'lucide-react';
import { Button, Card } from '@/components/ui';
import { showHref } from '@/lib/showRouting';
import { optionFields, optionLabel } from '@/lib/showMap';
import { findable, findStates } from '@/lib/findStates';

const WHY = {
  'no-city': 'No city saved.',
  unknown: "We don't have this city on our list.",
  ambiguous: 'More than one place has this name. Which is it?',
};

const SOURCE = { setlistfm: 'setlist.fm', ticketmaster: 'Ticketmaster' };
const rowKey = (u) => `${u.venue}|${u.city}|${u.state}|${u.country}`;
const showCount = (n) => (n === 1 ? '1 show' : `${n} shows`);

/**
 * "Find these for me": looks up which place each city is, shows what it
 * found, and saves nothing until you say so (5.60.86).
 */
function FindStates({ rows, onSaveRow }) {
  const [stage, setStage] = useState('idle'); // idle | looking | found | saving | done
  const [progress, setProgress] = useState([0, 0]);
  const [result, setResult] = useState({ found: [], problem: null });
  const [saved, setSaved] = useState([0, 0]); // shows saved, shows that failed
  const total = result.found.reduce((n, f) => n + f.row.ids.length, 0);

  const look = async () => {
    setStage('looking');
    setProgress([0, rows.length]);
    setResult(await findStates(rows, { onProgress: (n, of) => setProgress([n, of]) }));
    setStage('found');
  };
  const save = async () => {
    setStage('saving');
    let good = 0;
    for (const f of result.found) if (await onSaveRow(f.row, f.option)) good += f.row.ids.length;
    setSaved([good, total - good]);
    setStage('done');
  };

  if (!rows.length && stage === 'idle') return null;
  return (
    <div className="pb-4 mb-4 border-b border-subtle" aria-live="polite">
      {stage === 'idle' && (
        <>
          <p className="text-sm text-secondary mb-3">We can look up the state for {rows.length === 1 ? 'this venue' : `${rows.length} venues`} on setlist.fm and Ticketmaster. You see what we found before anything is saved.</p>
          <Button size="sm" onClick={look}>Find these for me</Button>
        </>
      )}
      {stage === 'looking' && <p className="text-sm text-secondary">Looking up {progress[1] === 1 ? '1 venue' : `${progress[1]} venues`}: {progress[0]} done</p>}
      {(stage === 'found' || stage === 'saving') && (
        <>
          <p className="text-primary font-medium">{result.found.length ? `Found ${showCount(total)}. Check them before you save.` : "We couldn't tell for any of these. Pick the place yourself below."}</p>
          {result.problem && <p className="text-sm text-danger mt-1" role="alert">{result.problem}</p>}
          <ul className="my-3 space-y-2">
            {result.found.map((f) => (
              <li key={rowKey(f.row)} className="text-sm text-secondary">
                <span className="text-primary">{f.row.venue || 'A venue'}, {f.row.city}, {optionLabel(f.option)}</span> · {showCount(f.row.ids.length)} · from {SOURCE[f.source] || 'a lookup'}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            {result.found.length > 0 && <Button size="sm" loading={stage === 'saving'} onClick={save}>{total === 1 ? 'Save 1 show' : `Save all ${total} shows`}</Button>}
            <Button size="sm" variant="ghost" disabled={stage === 'saving'} onClick={() => setStage('idle')}>{result.found.length ? "Don't save" : 'Close'}</Button>
          </div>
        </>
      )}
      {stage === 'done' && <p className="text-sm text-secondary">Saved {showCount(saved[0])}. They move onto the map in a moment.{saved[1] > 0 && <span className="text-danger"> {showCount(saved[1])} didn’t save. Try again.</span>}</p>}
    </div>
  );
}

/**
 * "3 shows aren't on the map": the shows whose city could be several places,
 * or isn't in the list. We don't guess. Picking one saves the state and
 * country on those shows, and the server places them on its next count.
 */
export default function UnplacedShows({ unplaced, count, shows, onSave }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState({}); // row -> 'saving' | 'saved' | 'failed'
  if (!count) return null;

  const pick = async (row, u, option) => {
    setSaving((s) => ({ ...s, [row]: 'saving' }));
    try {
      // onSave answers false when the write failed.
      for (const id of u.ids) if (await onSave(id, optionFields(option)) === false) throw new Error('not saved');
      setSaving((s) => ({ ...s, [row]: 'saved' }));
      return true;
    } catch {
      setSaving((s) => ({ ...s, [row]: 'failed' }));
      return false;
    }
  };

  return (
    <div className="mt-4">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="min-h-[44px] inline-flex items-center gap-2 text-secondary hover:text-primary">
        <ChevronDown className={`w-4 h-4 transition-transform ${open ? '' : '-rotate-90'}`} aria-hidden="true" />
        {count === 1 ? "1 show isn't on the map" : `${count} shows aren't on the map`}
      </button>
      {open && (
        <Card padding="lg" className="mt-2">
          <FindStates rows={findable(unplaced).filter((u) => saving[rowKey(u)] !== 'saved')} onSaveRow={(u, option) => pick(rowKey(u), u, option)} />
          <ul className="divide-y divide-subtle">
            {unplaced.map((u) => {
              const row = rowKey(u);
              const first = shows.get(u.ids[0]);
              return (
                <li key={row} className="py-3 first:pt-0 last:pb-0">
                  <button type="button" disabled={!first} onClick={() => first && router.push(showHref(first.id))} className="min-h-[44px] text-left text-primary font-medium enabled:hover:text-brand">
                    {[u.venue, u.city, u.state].filter(Boolean).join(', ') || first?.artist || 'A show'}
                    <span className="text-secondary font-normal"> · {u.ids.length === 1 ? '1 show' : `${u.ids.length} shows`}</span>
                  </button>
                  {saving[row] === 'saved'
                    ? <p className="text-sm text-secondary" role="status">Saved. It will move onto the map in a moment.</p>
                    : <p className="text-sm text-secondary">{u.reason === 'ambiguous' && !u.options.length ? "More than one place has this name, so we can't tell which it is." : WHY[u.reason]}</p>}
                  {saving[row] === 'failed' && <p className="text-sm text-danger" role="alert">{"That didn't save. Try again."}</p>}
                  {saving[row] !== 'saved' && u.options.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-2">
                      {u.options.map((o) => (
                        <Button key={optionLabel(o)} variant="secondary" size="sm" disabled={saving[row] === 'saving'} onClick={() => pick(row, u, o)}>{optionLabel(o)}</Button>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
