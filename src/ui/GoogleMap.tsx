import { useEffect, useRef, useState } from 'react';
import { LIMITS, type MidspotViewState } from '../contracts/midspot';
import { googleMapsConfig, loadGoogleMaps, measureGoogleRoute, meetingRoutesEnabled, onMapsAuthFailure, type GooglePolyline, type GoogleRoute, type MapPoint } from './googleMaps';
import { MeetingRoutes, type RouteMetrics } from './MeetingRoutes';

const cityCenters = {
  hcmc: { lat: 10.784, lng: 106.704 },
  hanoi: { lat: 21.029, lng: 105.843 },
};

type Runtime = Awaited<ReturnType<typeof loadGoogleMaps>>;
type MapInstance = InstanceType<Runtime['Map']>;
type MarkerKind = 'origin' | 'midpoint' | 'venue';

interface MarkerData {
  point: MapPoint;
  kind: MarkerKind;
  title: string;
  label: string;
  venueId?: string;
  originId?: string;
}

function makeMarker(runtime: Runtime, map: MapInstance, data: MarkerData, stackIndex: number) {
  // Keep coincident coordinates intact while separating their labels.
  const angle = ((stackIndex - 1) / LIMITS.MAX_ORIGINS) * Math.PI * 2;
  const anchor = (offset: number) => `calc(-50% ${offset < 0 ? '-' : '+'} ${Math.abs(offset)}px)`;
  const marker = new runtime.AdvancedMarkerElement({
    map,
    position: data.point,
    title: data.title,
    gmpClickable: Boolean(data.venueId || data.originId),
    zIndex: data.kind === 'midpoint' ? 30 : 10,
    anchorLeft: stackIndex ? anchor(Math.round(Math.cos(angle) * 76)) : '-50%',
    anchorTop: stackIndex ? anchor(Math.round(Math.sin(angle) * 76)) : '-50%',
  });
  const label = document.createElement('span');
  label.className = `google-pin google-pin--${data.kind}`;
  label.textContent = data.label;
  label.setAttribute('aria-hidden', 'true');
  marker.append(label);
  return { marker, label, data };
}

function fitPoints(runtime: Runtime, map: MapInstance, points: MapPoint[]) {
  const [first] = points;
  if (!first) return;
  if (points.every(({ lat, lng }) => first.lat === lat && first.lng === lng)) {
    map.setCenter(first);
    map.setZoom(15);
    return;
  }
  const bounds = new runtime.LatLngBounds();
  points.forEach((point) => bounds.extend(point));
  map.fitBounds(bounds, 56);
}

interface MeasuredRoute extends RouteMetrics {
  route?: GoogleRoute;
}

interface RouteBatch {
  signature: string;
  routes: Map<string, MeasuredRoute>;
}

interface GoogleMapProps {
  state: MidspotViewState;
  onFailure: () => void;
  onSelectVenue: (id: string) => void;
}

export function GoogleMap({ state, onFailure, onSelectVenue }: GoogleMapProps) {
  const target = useRef<HTMLDivElement>(null);
  const [instance, setInstance] = useState<{ runtime: Runtime; map: MapInstance } | null>(null);
  const [routeBatch, setRouteBatch] = useState<RouteBatch | null>(null);
  const [measuring, setMeasuring] = useState(false);
  const [activeOrigin, setActiveOrigin] = useState<string | null>(null);
  const measuringRef = useRef(false);
  const polylines = useRef<{ originId: string; line: GooglePolyline }[]>([]);
  const pins = useRef<ReturnType<typeof makeMarker>[]>([]);
  const callbacks = useRef({ onFailure, onSelectVenue });
  const initialCity = useRef(state.city);
  const boundsSignature = useRef('');
  const { city, origins, midpoint, venues, selectedVenueId } = state;
  const routeSignature = JSON.stringify([
    city, midpoint?.lat, midpoint?.lng, origins.map(({ id, lat, lng }) => [id, lat, lng]),
  ]);
  const measuredRoutes = routeBatch?.signature === routeSignature ? routeBatch.routes : undefined;
  const showRoutePanel = meetingRoutesEnabled && instance && origins.length >= LIMITS.MIN_ORIGINS;

  async function measureRoutes() {
    if (!meetingRoutesEnabled || !instance || !midpoint || origins.length < LIMITS.MIN_ORIGINS || measuringRef.current) return;
    measuringRef.current = true;
    setMeasuring(true);
    setActiveOrigin(null);
    const destination = { lat: midpoint.lat, lng: midpoint.lng };

    try {
      const routes = new Map(measuredRoutes);
      const missing = origins.slice(0, LIMITS.MAX_ORIGINS).filter((origin) => !routes.has(origin.id));
      const measurements = await Promise.allSettled(missing.map(async (origin) => {
        const start = { lat: origin.lat, lng: origin.lng };
        if (start.lat === destination.lat && start.lng === destination.lng) {
          return [origin.id, { distanceMeters: 0, durationMillis: 0 }] as const;
        }
        const route = await measureGoogleRoute(start, destination);
        if (!route || !route.path?.length || route.distanceMeters === undefined
          || !Number.isFinite(route.distanceMeters) || route.distanceMeters < 0) return null;
        const duration = route.durationMillis;
        return [origin.id, {
          distanceMeters: route.distanceMeters,
          durationMillis: duration !== undefined && Number.isFinite(duration) && duration >= 0 ? duration : undefined,
          route,
        }] as const;
      }));
      measurements.forEach((result) => {
        if (result.status !== 'fulfilled' || !result.value) return;
        const [originId, measurement] = result.value;
        routes.set(originId, measurement);
      });
      setRouteBatch({ signature: routeSignature, routes });
    } finally {
      measuringRef.current = false;
      setMeasuring(false);
    }
  }


  useEffect(() => { callbacks.current = { onFailure, onSelectVenue }; }, [onFailure, onSelectVenue]);

  useEffect(() => {
    const config = googleMapsConfig;
    const element = target.current;
    if (!config || !element) return;
    let active = true;
    let capabilityListener: ReturnType<MapInstance['addListener']> | undefined;
    const unsubscribe = onMapsAuthFailure(() => callbacks.current.onFailure());

    void loadGoogleMaps(config.key).then((runtime) => {
      if (!active) return;
      const map = new runtime.Map(element, {
        center: cityCenters[initialCity.current],
        zoom: 12,
        maxZoom: 17,
        mapId: config.mapId,
        gestureHandling: 'cooperative',
      });
      capabilityListener = map.addListener('mapcapabilities_changed', () => {
        if (map.getMapCapabilities().isAdvancedMarkersAvailable === false) callbacks.current.onFailure();
      });
      setInstance({ runtime, map });
    }).catch(() => {
      if (active) callbacks.current.onFailure();
    });

    return () => {
      active = false;
      unsubscribe();
      capabilityListener?.remove();
    };
  }, []);

  useEffect(() => {
    if (!instance) return;
    const { runtime, map } = instance;
    const data: MarkerData[] = [];
    if (midpoint) data.push({
      point: midpoint, kind: 'midpoint',
      title: `Điểm hẹn đề xuất: ${midpoint.zoneLabel}`, label: 'Điểm hẹn đề xuất',
    });
    origins.forEach((origin, index) => data.push({
      point: origin, kind: 'origin',
      title: `Mốc ${index + 1}: ${origin.label}`, label: String(index + 1), originId: origin.id,
    }));
    venues.slice(0, LIMITS.MAX_VENUES_PER_SEARCH).forEach((venue, index) => data.push({
      point: venue, kind: 'venue',
      title: venue.name, label: String(index + 1), venueId: venue.placeId,
    }));

    const stacks = new Map<string, number>();
    const events = new AbortController();
    const records = data.map((item) => {
      const coordinate = `${item.point.lat},${item.point.lng}`;
      const index = stacks.get(coordinate) ?? 0;
      stacks.set(coordinate, index + 1);
      const record = makeMarker(runtime, map, item, index);
      const { originId, venueId } = item;
      if (originId) {
        record.marker.addEventListener('gmp-click', () => setActiveOrigin((current) => current === originId ? null : originId),
          { signal: events.signal });
      }
      if (venueId) {
        record.marker.addEventListener('gmp-click', () => callbacks.current.onSelectVenue(venueId), { signal: events.signal });
      }
      return record;
    });
    pins.current = records;

    const points = data.map(({ point }) => point);
    const signature = JSON.stringify([city, points.map(({ lat, lng }) => [lat, lng])]);
    const element = target.current;
    function fitIfVisible() {
      if (!element?.clientWidth || !element.clientHeight || boundsSignature.current === signature) return;
      fitPoints(runtime, map, points.length ? points : [cityCenters[city]]);
      boundsSignature.current = signature;
    }
    fitIfVisible();
    const observer = new ResizeObserver(fitIfVisible);
    if (element) observer.observe(element);
    return () => {
      observer.disconnect();
      events.abort();
      records.forEach(({ marker }) => { marker.map = null; });
      pins.current = [];
    };
  }, [city, instance, midpoint, origins, venues]);

  useEffect(() => {
    pins.current.forEach(({ data, label, marker }) => {
      if (data.originId) {
        const active = data.originId === activeOrigin && Boolean(measuredRoutes?.has(data.originId));
        label.classList.toggle('is-selected', active);
        marker.setAttribute('aria-pressed', String(active));
        marker.zIndex = active ? 25 : 10;
      }
      if (data.kind !== 'venue') return;
      const active = data.venueId === selectedVenueId;
      label.classList.toggle('is-selected', active);
      marker.setAttribute('aria-pressed', String(active));
      marker.zIndex = active ? 20 : 10;
    });
  }, [activeOrigin, city, instance, measuredRoutes, midpoint, origins, selectedVenueId, venues]);

  useEffect(() => {
    if (!instance || !measuredRoutes) return;
    const records = [...measuredRoutes].flatMap(([originId, { route }]) =>
      (route?.createPolylines() ?? []).map((line) => ({ originId, line })));
    records.forEach(({ line }) => line.setMap(instance.map));
    polylines.current = records;
    const paths = [...measuredRoutes.values()].flatMap(({ route }) => route?.path ?? []);
    const element = target.current;
    if (element?.clientWidth && element.clientHeight && paths.length) {
      fitPoints(instance.runtime, instance.map, [...paths, ...origins, ...(midpoint ? [midpoint] : [])]);
    }
    return () => {
      records.forEach(({ line }) => line.setMap(null));
      polylines.current = [];
    };
  }, [instance, measuredRoutes, midpoint, origins]);

  useEffect(() => {
    const focused = activeOrigin !== null && polylines.current.some(({ originId }) => originId === activeOrigin);
    polylines.current.forEach(({ originId, line }) => {
      const active = focused && originId === activeOrigin;
      line.setOptions({
        strokeColor: active ? '#064eaa' : '#1866a3',
        strokeOpacity: focused && !active ? 0.28 : 0.9,
        strokeWeight: active ? 7 : 4,
        zIndex: active ? 2 : 1,
      });
    });
  }, [activeOrigin, instance, measuredRoutes, midpoint, origins]);

  return (
    <div className="google-map-live">
      <div className="google-map-live__canvas" ref={target} />
      {!instance && <p role="status" className="google-map-live__status">Đang mở Google Maps…</p>}
      {showRoutePanel && midpoint ? (
        <MeetingRoutes origins={origins} midpoint={midpoint} results={measuredRoutes}
          selected={activeOrigin && measuredRoutes?.has(activeOrigin) ? activeOrigin : null}
          pending={measuring} onMeasure={() => { void measureRoutes(); }}
          onSelect={(id) => setActiveOrigin((current) => current === id ? null : id)} />
      ) : instance && <div className="google-map-live__legend">
        <span>Ghim đậm: mốc xuất phát</span>
        {midpoint && <span>Vùng hẹn gợi ý</span>}
        {venues.length > 0 && <span>Ghim viền: quán gợi ý</span>}
      </div>}
    </div>
  );
}
