'use client';

import React, { useEffect, useState } from 'react';
import TicketScanner from '@/components/TicketScanner';
import ImportView from '@/components/ImportView';
import SetlistfmImport from '@/components/SetlistfmImport';
import GuestScanPrompt from '@/components/GuestScanPrompt';
import { Tabs } from '@/components/ui';

function ScanImportView({ onImport, onUpdateShow, existingShows, importedIds, onNavigate, onImportAttended, guestMode = false }) {
  const [activeTab, setActiveTab] = useState('scan');

  // /scan-import/?import=1 opens on the file import: the "Switching from
  // Concert Archives" page links here (IMPORT_HREF in lib/comparePages.js).
  // ?setlistfm=1 opens on the setlist.fm account import (My Shows' empty state).
  // Read after mount rather than with useSearchParams, which would cost
  // the page its static HTML (see components/SearchParamsListener.jsx).
  // A guest opens on the file import too: scanning needs an account, and
  // the Scan tab only holds the sign-up prompt for them.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has('setlistfm')) setActiveTab('setlistfm');
    else if (guestMode || params.has('import')) setActiveTab('import');
  }, [guestMode]);

  return (
    <div className="max-w-4xl mx-auto">
      <Tabs
        value={activeTab}
        onChange={setActiveTab}
        className="mb-6"
        tabs={[
          { id: 'scan', label: 'Scan Tickets' },
          { id: 'import', label: 'Import File' },
          { id: 'setlistfm', label: 'setlist.fm' },
        ]}
      />

      {/* Scanning needs an account (analyze-tickets requires a sign-in),
          so a guest gets the sign-up prompt in the scanner's place. */}
      {activeTab === 'scan' && (guestMode
        ? <GuestScanPrompt />
        : <TicketScanner onImport={onImport} importedIds={importedIds} existingShows={existingShows} />
      )}
      {activeTab === 'setlistfm' && (
        <SetlistfmImport onImport={onImportAttended} onNavigate={onNavigate} guestMode={guestMode} />
      )}
      {activeTab === 'import' && (
        <ImportView onImport={onImport} existingShows={existingShows} onNavigate={onNavigate} guestMode={guestMode} />
      )}
    </div>
  );
}

export default ScanImportView;
