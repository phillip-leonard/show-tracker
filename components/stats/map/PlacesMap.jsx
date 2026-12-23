'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { circleRadius, placeLabel } from '@/lib/showMap';

// OpenStreetMap's own tiles, under its tile policy
// (operations.osmfoundation.org/policies/tiles): this address, the credit
// always on the map, no prefetching and nothing kept for offline use. They
// can withdraw access, so the list under the map never depends on it.
const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const CREDIT = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';

/** One circle per city: bigger and hotter with more shows. */
function look(shows, most, selected) {
  const heat = most > 1 ? Math.log(shows) / Math.log(most) : 0;
  return {
    radius: circleRadius(shows),
    color: selected ? '#ffffff' : 'rgba(255,255,255,0.55)',
    weight: selected ? 3 : 1,
    fillColor: `hsl(${Math.round(48 - 48 * heat)} 95% 55%)`,
    fillOpacity: 0.75,
  };
}

export default function PlacesMap({ cities, selected, onSelect }) {
  const el = useRef(null);
  const map = useRef(null);
  const layer = useRef(null);

  useEffect(() => {
    const m = L.map(el.current, { scrollWheelZoom: false, worldCopyJump: true, minZoom: 1 }).setView([30, 0], 2);
    m.attributionControl.setPrefix(false);
    L.tileLayer(TILES, { attribution: CREDIT, maxZoom: 19, className: 'show-map-tiles', referrerPolicy: 'strict-origin-when-cross-origin' }).addTo(m);
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    return () => { m.remove(); map.current = null; };
  }, []);

  // Every circle in view when the map opens and when the year changes.
  useEffect(() => {
    if (!map.current || !cities.length) return;
    map.current.fitBounds(L.latLngBounds(cities.map((c) => [c.lat, c.lng])), { padding: [44, 44], maxZoom: 9, animate: false });
  }, [cities]);

  useEffect(() => {
    if (!layer.current) return;
    layer.current.clearLayers();
    const most = Math.max(...cities.map((c) => c.shows), 1);
    // Biggest first, so a small circle is never hidden under a big one.
    [...cities].sort((a, b) => b.shows - a.shows).forEach((c) => {
      const label = `${placeLabel(c)}: ${c.shows} ${c.shows === 1 ? 'show' : 'shows'}`;
      L.circleMarker([c.lat, c.lng], look(c.shows, most, c === selected))
        .bindTooltip(label.replace(/[<>&]/g, ''), { direction: 'top' })
        .on('click', () => onSelect(c))
        .addTo(layer.current);
    });
  }, [cities, selected, onSelect]);

  return (
    <div data-no-swipe className="show-map relative z-0 rounded-2xl overflow-hidden border border-subtle">
      <div ref={el} role="region" aria-label="Map of the cities where you've seen shows. The same places are listed below." className="h-[380px] md:h-[520px] bg-surface" />
    </div>
  );
}
