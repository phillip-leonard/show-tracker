// Google Maps (Maps JavaScript API). Same shape as apple.js. Google counts
// and bills each map made, so it's only loaded when the user picks it.

import { GOOGLE_KEY } from '@/lib/mapProvider';
import loadScript from './loadScript';

let loading = null;
function load() {
  if (!loading) {
    const params = new URLSearchParams({ key: GOOGLE_KEY, v: 'quarterly', loading: 'async', callback: '__showMapGoogle' });
    loading = loadScript({ src: `https://maps.googleapis.com/maps/api/js?${params}`, callback: '__showMapGoogle' });
    loading.catch(() => { loading = null; });
  }
  return loading;
}

export default async function create(el, { onZoom, onFail }) {
  // Google calls this by name when it refuses the key.
  window.gm_authFailure = () => onFail(new Error('Google Maps refused the key'));
  await load();
  const { maps } = window.google;
  const map = new maps.Map(el, {
    center: { lat: 30, lng: 0 },
    zoom: 2,
    minZoom: 1,
    colorScheme: 'DARK',
    // The page scrolls past the map with a wheel; a finger on the map moves the map.
    gestureHandling: window.matchMedia('(pointer: coarse)').matches ? 'greedy' : 'cooperative',
    clickableIcons: false,
    mapTypeControl: false,
    streetViewControl: false,
    fullscreenControl: false,
    rotateControl: false,
    zoomControl: true,
  });

  class Pin extends maps.OverlayView {
    constructor({ lat, lng, node }) { super(); this.at = new maps.LatLng(lat, lng); this.node = node; }

    onAdd() { this.node.style.position = 'absolute'; this.getPanes().overlayMouseTarget.appendChild(this.node); }

    draw() {
      // No projection once the map is gone, and Google still asks for one more draw.
      const p = this.getProjection()?.fromLatLngToDivPixel(this.at);
      if (p) { this.node.style.left = `${p.x}px`; this.node.style.top = `${p.y}px`; }
    }

    onRemove() { this.node.remove(); }
  }

  let shown = [];
  map.addListener('zoom_changed', () => onZoom());
  return {
    zoom: () => map.getZoom() ?? 2,
    setPins(pins) {
      shown.forEach((p) => p.setMap(null));
      shown = pins.map((pin) => { const p = new Pin(pin); p.setMap(map); return p; });
    },
    fit(bounds) { map.fitBounds(bounds, 0); },
    destroy() { shown.forEach((p) => p.setMap(null)); maps.event.clearInstanceListeners(map); el.replaceChildren(); },
  };
}
