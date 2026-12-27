'use client';

// components/admin/OldAppUse.jsx
//
// In Admin → Tools → App versions (5.60.91): is anyone still on the old
// Capacitor (3.x) app? Counts from netlify/functions/admin-old-app-use.js.

import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui';
import { authedFetch } from '@/lib/api';

function Count({ label, value }) {
  return (
    <div className="bg-base border border-subtle rounded-xl p-4">
      <dt className="text-sm text-secondary">{label}</dt>
      <dd className="text-primary">
        <span className="text-2xl font-bold">{value.accounts}</span>
        {value.includesYou && <span className="text-sm text-secondary"> including you</span>}
      </dd>
    </div>
  );
}

export default function OldAppUse() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await authedFetch('/.netlify/functions/admin-old-app-use');
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || `Couldn’t load (${res.status}).`);
      setData(body);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  return (
    <section className="mt-6 pt-6 border-t border-subtle" aria-labelledby="old-app-use">
      <h4 id="old-app-use" className="font-semibold text-primary mb-1">Still on the old app (3.x)</h4>
      <p className="text-secondary text-sm mb-4">
        Signed-in accounts that used the Capacitor app. Someone who has since moved to the new app still counts
        until their last use of the old one is out of range.
      </p>
      {data && (
        <>
          <dl className="grid gap-3 sm:grid-cols-2 mb-3">
            <Count label="Last 7 days" value={data.last7} />
            <Count label="Last 30 days" value={data.last30} />
          </dl>
          <p className="text-sm text-secondary mb-3">
            {data.lastRequestAt
              ? `Last used by anyone, signed in or not: ${new Date(data.lastRequestAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}, to within about an hour.`
              : 'Nobody has used it since counting started.'}
          </p>
          <p className="text-sm text-secondary mb-4">
            Counting started with version 5.60.91, so wait 30 days before relying on a zero. Someone who only
            browses can be missing from the counts but still moves the date above.
          </p>
        </>
      )}
      {error && <p className="text-sm text-danger mb-3" role="alert">{error}</p>}
      <Button variant="ghost" size="sm" icon={RefreshCw} loading={loading} onClick={load}>{error ? 'Try again' : 'Refresh'}</Button>
    </section>
  );
}
