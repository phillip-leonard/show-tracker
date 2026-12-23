'use client';

// The panel, notice and buttons both imports are drawn with: a file
// (ImportView.jsx) and a setlist.fm account (SetlistfmImport.jsx).

import React from 'react';
import { AlertTriangle } from 'lucide-react';

export const Panel = ({ children }) => (
  <div className="bg-hover backdrop-blur-xl border border-subtle rounded-2xl p-5 sm:p-8">{children}</div>
);

export const Notice = ({ tone = 'danger', children }) => (
  <div className={`mt-4 p-4 rounded-xl flex items-start gap-3 border ${tone === 'danger' ? 'bg-danger/10 border-danger/30' : 'bg-amber-subtle border-amber/30'}`}>
    <AlertTriangle className={`w-5 h-5 flex-shrink-0 mt-0.5 ${tone === 'danger' ? 'text-danger' : 'text-amber'}`} />
    <div className={`text-sm ${tone === 'danger' ? 'text-danger' : 'text-primary'}`}>{children}</div>
  </div>
);

export const PrimaryButton = ({ className = '', ...props }) => (
  <button
    {...props}
    className={`px-5 py-2.5 min-h-touch bg-gradient-to-r from-brand to-amber text-[#1f1f3a] rounded-xl font-semibold transition-all shadow-lg shadow-brand/20 disabled:opacity-40 disabled:cursor-not-allowed ${className}`}
  />
);

export const SecondaryButton = ({ className = '', ...props }) => (
  <button
    {...props}
    className={`px-5 py-2.5 min-h-touch bg-hover hover:bg-active border border-subtle text-secondary rounded-xl font-medium transition-colors disabled:opacity-40 ${className}`}
  />
);
