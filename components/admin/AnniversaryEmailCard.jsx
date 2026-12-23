'use client';

// components/admin/AnniversaryEmailCard.jsx
//
// Admin → Emails: the daily anniversary email and push (5.60.71), one per
// user per day. Built from your own shows where you have the right ones;
// sample data otherwise (netlify/functions/admin-anniversary-preview.js).

import { CalendarHeart } from 'lucide-react';
import AlertPreviewCard from './AlertPreviewCard';

const SAMPLES = [
  { id: 'single_show', label: 'One show' },
  { id: 'single_festival', label: 'One festival' },
  { id: 'several', label: 'Several shows' },
  { id: 'festival_plus_show', label: 'Festival + show' },
];

export default function AnniversaryEmailCard() {
  return (
    <AlertPreviewCard
      icon={CalendarHeart}
      title="Anniversary email and push"
      description="One a day per person, covering every show on that date; a festival once a year, on its first day."
      endpoint="admin-anniversary-preview"
      samples={SAMPLES}
    />
  );
}
