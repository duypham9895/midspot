export interface MapPoint {
  lat: number;
  lng: number;
}

interface GoogleMap {
  fitBounds(bounds: GoogleBounds, padding: number): void;
  setCenter(point: MapPoint): void;
  setZoom(zoom: number): void;
  addListener(event: 'mapcapabilities_changed', listener: () => void): { remove(): void };
  getMapCapabilities(): { isAdvancedMarkersAvailable?: boolean };
}

interface GoogleBounds {
  extend(point: MapPoint): void;
}

export interface GoogleMarker extends HTMLElement {
  map: GoogleMap | null;
  zIndex: number;
}

interface MapsLibrary {
  Map: new (element: HTMLElement, options: {
    center: MapPoint;
    zoom: number;
    maxZoom: number;
    mapId: string;
    gestureHandling: 'cooperative';
  }) => GoogleMap;
  LatLngBounds: new () => GoogleBounds;
}

interface MarkerLibrary {
  AdvancedMarkerElement: new (options: {
    map: GoogleMap;
    position: MapPoint;
    title: string;
    gmpClickable: boolean;
    zIndex: number;
    anchorLeft?: string;
    anchorTop?: string;
  }) => GoogleMarker;
}

interface PolylineStyle {
  strokeColor: string;
  strokeOpacity: number;
  strokeWeight: number;
  zIndex: number;
}

export interface GooglePolyline {
  setMap(map: GoogleMap | null): void;
  setOptions(options: PolylineStyle): void;
}

export interface GoogleRoute {
  distanceMeters?: number;
  durationMillis?: number;
  path?: MapPoint[];
  createPolylines(): GooglePolyline[];
}

interface RoutesLibrary {
  Route: { computeRoutes(request: {
    origin: MapPoint;
    destination: MapPoint;
    travelMode: 'DRIVING';
    routingPreference: 'TRAFFIC_UNAWARE';
    fields: string[];
  }): Promise<{ routes?: GoogleRoute[] }> };
}

export async function measureGoogleRoute(origin: MapPoint, destination: MapPoint) {
  const api = (window as MapsWindow).google?.maps;
  if (!api || authFailed) throw new Error('Google Maps Routes is unavailable.');
  const { Route } = await api.importLibrary('routes') as RoutesLibrary;
  const { routes } = await Route.computeRoutes({
    origin,
    destination,
    travelMode: 'DRIVING',
    routingPreference: 'TRAFFIC_UNAWARE',
    fields: ['path', 'distanceMeters', 'durationMillis'],
  });
  return routes?.[0];
}

type MapsRuntime = MapsLibrary & MarkerLibrary;
type MapsWindow = Window & {
  google?: { maps?: { importLibrary: (library: string) => Promise<unknown> } };
  midspotMapsReady?: () => void;
  gm_authFailure?: () => void;
};

interface MapsEnv {
  VITE_GOOGLE_MAPS_API_KEY?: string;
  VITE_GOOGLE_MAPS_MAP_ID?: string;
  VITE_ENABLE_MEETING_ROUTES?: string;
}

const env = (import.meta as ImportMeta & { env: MapsEnv }).env;
const key = env.VITE_GOOGLE_MAPS_API_KEY?.trim();
const mapId = env.VITE_GOOGLE_MAPS_MAP_ID?.trim();
export const meetingRoutesEnabled = env.VITE_ENABLE_MEETING_ROUTES === '1';
export const googleMapsConfig = key && mapId ? { key, mapId } : null;

let loading: Promise<MapsRuntime> | undefined;
let authFailed = false;
const authListeners = new Set<() => void>();

export function onMapsAuthFailure(listener: () => void) {
  authListeners.add(listener);
  return () => { authListeners.delete(listener); };
}

export function loadGoogleMaps(key: string): Promise<MapsRuntime> {
  if (authFailed) return Promise.reject(new Error('Google Maps authorization failed.'));
  return loading ??= new Promise<MapsRuntime>((resolve, reject) => {
    const host = window as MapsWindow;
    const script = document.createElement('script');

    function finish(error: Error) {
      window.clearTimeout(timeout);
      delete host.midspotMapsReady;
      reject(error);
    }

    const timeout = window.setTimeout(() => finish(new Error('Google Maps loading timed out.')), 12_000);
    const previousAuthFailure = host.gm_authFailure;
    host.gm_authFailure = () => {
      authFailed = true;
      finish(new Error('Google Maps authorization failed.'));
      authListeners.forEach((listener) => listener());
      previousAuthFailure?.();
    };

    host.midspotMapsReady = async () => {
      try {
        const api = host.google?.maps;
        if (!api) throw new Error('Google Maps is unavailable.');
        const [maps, marker, core] = await Promise.all([
          api.importLibrary('maps') as Promise<Pick<MapsLibrary, 'Map'>>,
          api.importLibrary('marker') as Promise<MarkerLibrary>,
          api.importLibrary('core') as Promise<Pick<MapsLibrary, 'LatLngBounds'>>,
        ]);
        window.clearTimeout(timeout);
        delete host.midspotMapsReady;
        resolve({ ...maps, ...marker, ...core });
      } catch {
        finish(new Error('Google Maps libraries are unavailable.'));
      }
    };

    script.async = true;
    script.onerror = () => finish(new Error('Could not load Google Maps.'));
    const query = new URLSearchParams({
      key,
      callback: 'midspotMapsReady',
      loading: 'async',
      v: 'weekly',
      language: 'vi',
      region: 'VN',
    });
    script.src = `https://maps.googleapis.com/maps/api/js?${query}`;
    document.head.append(script);
  });
}
