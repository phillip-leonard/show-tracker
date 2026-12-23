'use client';

// components/admin/MorningAfterCard.jsx
//
// Admin → Emails: the morning-after push and email (5.60.73). Built from
// your latest shows as if they were last night
// (netlify/functions/admin-morning-after-preview.js).

import { Sunrise } from 'lucide-react';
import AlertPreviewCard from './AlertPreviewCard';

const SAMPLES = [
  { id: 'confirmed', label: 'In your shows' },
  { id: 'unconfirmed', label: 'Upcoming' },
  { id: 'no_setlist', label: 'No setlist yet' },
  { id: 'several', label: 'Two shows' },
];

export default function MorningAfterCard() {
  return (
    <AlertPreviewCard
      icon={Sunrise}
      title="Morning after a show"
      description="Once, the day after a show, about 10 am their time or later that day when the setlist is in. Email is off unless they turn it on."
      endpoint="admin-morning-after-preview"
      samples={SAMPLES}
    />
  );
}
