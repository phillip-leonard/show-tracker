// OpenStreetMap through Leaflet: when there's no Apple or Google key, or the
// one picked can't load. Same shape as apple.js.
//
// OpenStreetMap's own tiles, under its tile policy
// (operations.osmfoundation.org/policies/tiles): this address, the credit
// always on the map, no prefetching and nothing kept for offline use.

import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const CREDIT = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';

export default async function create(el, { onZoom, onFail }) {
  const map = L.map(el, { scrollWheelZoom: false, worldCopyJump: true, minZoom: 1 }).setView([30, 0], 2);
  map.attributionControl.setPrefix(false);
  const tiles = L.tileLayer(TILES, { attribution: CREDIT, maxZoom: 19, className: 'show-map-tiles', referrerPolicy: 'strict-origin-when-cross-origin' }).addTo(map);
  // A tile can fail on its own; several with none drawn means there's no map.
  let drawn = false;
  let errors = 0;
  tiles.on('tileload', () => { drawn = true; });
  tiles.on('tileerror', () => {
    errors += 1;
    if (!drawn && errors === 4) onFail(new Error('OpenStreetMap: no tiles'));
  });
  const layer = L.layerGroup().addTo(map);
  map.on('zoomend', () => onZoom());
  const resized = new ResizeObserver(() => map.invalidateSize({ pan: false }));
  resized.observe(el);
  return {
    zoom: () => map.getZoom(),
    setPins(pins) {
      layer.clearLayers();
      pins.forEach(({ lat, lng, node }) => {
        L.marker([lat, lng], { icon: L.divIcon({ html: node, className: 'show-pin-at', iconSize: [0, 0] }), interactive: false, keyboard: false }).addTo(layer);
      });
    },
    fit({ south, west, north, east }) {
      map.invalidateSize({ pan: false });
      // Not animated: Leaflet drops a zoom asked for while another is running,
      // as when a picked city's venues arrive.
      map.fitBounds([[south, west], [north, east]], { animate: false });
    },
    destroy() { resized.disconnect(); map.remove(); },
  };
}
