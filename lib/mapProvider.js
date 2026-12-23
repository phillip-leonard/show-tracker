// lib/mapProvider.js
//
// Whose map the website draws (5.60.79): Apple's or Google's, as the user
// picks, kept on this device. Each needs its own public key, limited to our
// domains where it was made (.env.example). With neither, or when the picked
// one can't load, OpenStreetMap's is drawn.

import { isNativePlatform } from '@/lib/platform';

export const APPLE_TOKEN = process.env.NEXT_PUBLIC_APPLE_MAPS_TOKEN || '';
export const GOOGLE_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY || '';
export const PROVIDER_NAMES = { apple: 'Apple Maps', google: 'Google Maps', osm: 'OpenStreetMap' };

const STORAGE_KEY = 'mysetlists_map_provider';

/** The ones to choose from. Apple first: it's the default. */
export function mapProviders() {
  // The Capacitor app's pages have no domain, so neither key is valid there.
  if (isNativePlatform()) return [];
  return [APPLE_TOKEN && 'apple', GOOGLE_KEY && 'google'].filter(Boolean);
}

export function savedMapProvider() {
  const choices = mapProviders();
  let saved = null;
  try { saved = localStorage.getItem(STORAGE_KEY); } catch { /* private browsing */ }
  return choices.includes(saved) ? saved : choices[0] || 'osm';
}

export function saveMapProvider(provider) {
  try { localStorage.setItem(STORAGE_KEY, provider); } catch { /* it still changes for this visit */ }
}
