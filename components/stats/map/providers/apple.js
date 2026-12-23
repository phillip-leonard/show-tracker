// Apple Maps on the web (MapKit JS). Same shape as google.js and osm.js:
// create(el, { onZoom, onFail }) -> { setPins, fit, zoom, destroy }.

import { APPLE_TOKEN } from '@/lib/mapProvider';
import loadScript from './loadScript';

let loading = null;
let refused = null; // a bad token stays bad until the page is loaded again
const listeners = new Set();

function load() {
  if (!loading) {
    loading = loadScript({
      src: 'https://cdn.apple-mapkit.com/mk/5.x.x/mapkit.core.js',
      callback: '__showMapApple',
      attributes: { crossorigin: 'anonymous', 'data-callback': '__showMapApple', 'data-libraries': 'map,annotations', 'data-token': APPLE_TOKEN },
      // The script is here but its libraries aren't: a refused token (expired,
      // or not for this domain) is reported between the two, once.
      onLoad: () => window.mapkit.addEventListener('error', (e) => {
        refused = new Error(`Apple Maps: ${e.status || 'error'}`);
        listeners.forEach((fail) => fail(refused));
      }),
    });
    loading.catch(() => { loading = null; });
  }
  return loading;
}

export default async function create(el, { onZoom, onFail }) {
  await load();
  if (refused) throw refused;
  listeners.add(onFail);
  const { mapkit } = window;
  const map = new mapkit.Map(el, {
    colorScheme: mapkit.Map.ColorSchemes.Dark,
    mapType: mapkit.Map.MapTypes.MutedStandard,
    pointOfInterestFilter: mapkit.PointOfInterestFilter.excludingAll,
    isRotationEnabled: false,
    showsMapTypeControl: false,
    showsCompass: mapkit.FeatureVisibility.Hidden,
    showsZoomControl: true,
  });
  const zoom = () => Math.log2((360 * (el.clientWidth || 1)) / (256 * Math.max(1e-6, map.region.span.longitudeDelta)));
  map.addEventListener('region-change-end', () => onZoom());
  return {
    zoom,
    setPins(pins) {
      map.removeAnnotations(map.annotations);
      map.addAnnotations(pins.map(({ lat, lng, node, onPick }) => {
        const a = new mapkit.Annotation(new mapkit.Coordinate(lat, lng), () => node, { calloutEnabled: false, animates: false, displayPriority: 1000 });
        // The map can take the tap before the button in the pin sees it.
        a.addEventListener('select', () => { map.selectedAnnotation = null; onPick(); });
        return a;
      }));
    },
    fit({ south, west, north, east }, animate) {
      map.setRegionAnimated(new mapkit.BoundingRegion(north, east, south, west).toCoordinateRegion(), animate);
    },
    destroy() { listeners.delete(onFail); map.destroy(); },
  };
}
