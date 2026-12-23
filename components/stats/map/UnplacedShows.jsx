'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronDown } from 'lucide-react';
import { Button, Card } from '@/components/ui';
import { showHref } from '@/lib/showRouting';
import { optionFields, optionLabel } from '@/lib/showMap';

const WHY = {
  'no-city': 'No city saved.',
  unknown: "We don't have this city on our list.",
  ambiguous: 'More than one place has this name. Which is it?',
};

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
    } catch {
      setSaving((s) => ({ ...s, [row]: 'failed' }));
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
          <ul className="divide-y divide-subtle">
            {unplaced.map((u) => {
              const row = `${u.venue}|${u.city}|${u.state}|${u.country}`;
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
