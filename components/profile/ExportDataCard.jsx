'use client';

// Profile → Export your data (5.60.74): three files of the person's own
// shows, songs and lists, made by netlify/functions/export-my-data.js.
//
// Two steps, because a browser only opens the share sheet straight from a
// tap: "Prepare my files" fetches all three, then each has its own button.

import React, { useState } from 'react';
import { Download, Share2 } from 'lucide-react';
import { Card, Button } from '@/components/ui';
import { authedFetch, apiErrorMessage } from '@/lib/api';
import { isNativePlatform } from '@/lib/platform';

const FILES = [
  { file: 'shows.csv', label: 'Shows', detail: 'One row a show. Opens in Excel or Google Sheets, and can be imported back.' },
  { file: 'songs.csv', label: 'Songs', detail: 'One row a song, with your rating and note.' },
  { file: 'everything.json', label: 'Everything', detail: 'All of it, with upcoming shows, lists, followed bands and settings.' },
];

async function fetchFile(file) {
  const res = await authedFetch('/.netlify/functions/export-my-data', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ file }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(apiErrorMessage(res, data, 'Couldn’t make your files. Please try again.', { tooLarge: data?.error }));
  }
  // The text as sent: res.text() would drop the byte order mark Excel needs.
  return new File([await res.arrayBuffer()], `mysetlists-${file}`, { type: file.endsWith('.csv') ? 'text/csv' : 'application/json' });
}

function download(f) {
  const url = URL.createObjectURL(f);
  const a = document.createElement('a');
  a.href = url;
  a.download = f.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export default function ExportDataCard() {
  const [state, setState] = useState({ status: 'idle', files: {}, error: '' });
  // The app's WebView can't save a download; its share sheet has Save to Files.
  const native = isNativePlatform();

  const prepare = async () => {
    setState({ status: 'working', files: {}, error: '' });
    try {
      const made = await Promise.all(FILES.map(({ file }) => fetchFile(file)));
      setState({ status: 'ready', files: Object.fromEntries(FILES.map(({ file }, i) => [file, made[i]])), error: '' });
    } catch (e) {
      const offline = e instanceof TypeError;
      setState({ status: 'idle', files: {}, error: offline ? 'You seem to be offline. Try again when you’re connected.' : e.message });
    }
  };

  const save = (f) => {
    if (!native) { download(f); return; }
    if (!navigator.canShare?.({ files: [f] })) {
      setState((s) => ({ ...s, error: 'This iPhone can’t save the file from here. Open mysetlists.net in Safari to export.' }));
      return;
    }
    navigator.share({ files: [f] }).catch((e) => {
      if (e?.name !== 'AbortError') setState((s) => ({ ...s, error: 'Couldn’t open the share sheet. Please try again.' }));
    });
  };

  return (
    <Card padding="md">
      <h3 className="text-lg font-semibold text-primary mb-2 flex items-center gap-2">
        <Download className="w-5 h-5 text-brand" />
        Export your data
      </h3>
      <p className="text-secondary text-sm mb-2">
        Keep a copy of your shows, ratings, notes and lists.
      </p>
      <p className="text-muted text-xs mb-4">
        setlist.fm and phish.net don’t let us hand out their setlists. For shows from those sites you get the songs you
        rated, wrote about or added, and a link to the full setlist. Friends’ names and comments aren’t included.
      </p>
      {state.status === 'ready' ? (
        <ul className="space-y-3">
          {FILES.map(({ file, label, detail }) => (
            <li key={file} className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-primary text-sm font-medium">{label}</div>
                <div className="text-muted text-xs">{detail}</div>
              </div>
              <Button size="sm" variant="secondary" icon={native ? Share2 : Download} onClick={() => save(state.files[file])}
                aria-label={`${native ? 'Save or share' : 'Download'} ${file}`}>
                {native ? 'Save' : 'Download'}
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <Button variant="secondary" icon={Download} onClick={prepare} loading={state.status === 'working'}>
          {state.status === 'working' ? 'Preparing your files…' : 'Prepare my files'}
        </Button>
      )}
      {state.error && <p className="text-danger text-sm mt-3" role="alert">{state.error}</p>}
    </Card>
  );
}
