'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { SpinnerBlock } from '@/components/ui';
import { boundsOf, clusterPins, heat, pinSize } from '@/lib/showMap';

const PROVIDERS = {
  apple: () => import('./providers/apple'),
  google: () => import('./providers/google'),
  osm: () => import('./providers/osm'),
};

const showsText = (n) => `${n} ${n === 1 ? 'show' : 'shows'}`;
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A numbered pin. The wrapper has no size, so every map puts its centre on the place. */
function pinNode({ shows, label, venue, selected, most, onPick }) {
  const node = document.createElement('div');
  node.className = 'show-pin-point';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `show-pin${venue ? ' show-pin-venue' : ''}${selected ? ' show-pin-on' : ''}`;
  button.style.setProperty('--pin', `${pinSize(shows)}px`);
  button.style.setProperty('--hue', String(Math.round(48 - 48 * heat(shows, most))));
  button.textContent = String(shows);
  button.title = label;
  button.setAttribute('aria-label', label);
  // Dragging the map by a pin ends in a click on that pin.
  let from = null;
  button.addEventListener('pointerdown', (e) => { from = [e.clientX, e.clientY]; });
  button.addEventListener('click', (e) => {
    if (e.detail && from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 8) return;
    onPick();
  });
  node.appendChild(button);
  return node;
}

/**
 * The map: numbered pins that join where they'd overlap, drawn the same on
 * Apple's, Google's and OpenStreetMap's.
 *
 *   pins      [{ id, lat, lng, shows, label, venue? }]
 *   selected  Set of pin ids
 *   focus     { key, points, km }: what to bring into view when `key` changes
 */
export default function PlacesMap({ provider, pins, selected, focus, onPick, onFail }) {
  const box = useRef(null);
  const [map, setMap] = useState(null);
  const [zoom, setZoom] = useState(2);
  const latest = useRef({});
  latest.current = { onPick, onFail, focus };

  useEffect(() => {
    let live = true;
    let made = null;
    // A new element each time: a map leaves its own things on the one it had.
    const el = document.createElement('div');
    el.className = 'absolute inset-0';
    box.current.appendChild(el);
    const fail = (err) => {
      if (!live) return;
      console.warn('[show-map]', err.message);
      latest.current.onFail(provider);
    };
    PROVIDERS[provider]()
      .then((m) => m.default(el, { onZoom: () => { if (live && made) setZoom(made.zoom()); }, onFail: fail }))
      .then((m) => {
        if (!live) { m.destroy(); return; }
        made = m;
        setMap(m);
      })
      .catch(fail);
    return () => {
      live = false;
      setMap(null);
      // The effects below still run once more with this map in hand.
      if (made) { made.gone = true; made.destroy(); }
      el.remove();
    };
  }, [provider]);

  const fit = useCallback((points, km) => {
    if (!map || map.gone || !points.length) return;
    map.fit(boundsOf(points, km), !calm());
    setZoom(map.zoom());
  }, [map]);

  // Bring what was picked into view: only when that changes, not when pins do.
  useEffect(() => {
    const { points, km } = latest.current.focus;
    fit(points, km);
  }, [fit, focus.key]);

  useEffect(() => {
    if (!map || map.gone) return;
    const most = Math.max(1, ...pins.map((p) => p.shows));
    map.setPins(clusterPins(pins, zoom, selected).reverse().map((c) => {
      const [pin] = c.pins;
      const one = c.pins.length === 1;
      const pick = () => (one ? latest.current.onPick(pin) : fit(c.pins, 2));
      return {
        lat: c.lat,
        lng: c.lng,
        onPick: pick,
        node: pinNode({
          shows: c.shows,
          most,
          venue: one && pin.venue,
          selected: one && selected.has(pin.id),
          label: one ? `${pin.label}: ${showsText(c.shows)}` : `${c.pins.length} places, ${showsText(c.shows)}. Zoom in`,
          onPick: pick,
        }),
      };
    }));
  }, [map, pins, zoom, selected, fit]);

  return (
    <div data-no-swipe className="show-map relative z-0 rounded-2xl overflow-hidden border border-subtle">
      <div ref={box} role="region" aria-label="Map of the places where you've seen shows. The same places are listed below." className="relative h-[340px] md:h-[560px] bg-surface" />
      {!map && <SpinnerBlock label="Loading the map…" className="absolute inset-0 pointer-events-none" />}
    </div>
  );
}
