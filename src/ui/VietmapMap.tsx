
import { useEffect, useRef, useState } from 'react';
import { loadVietmapSdk, type RouteFeatures, type VietmapInstance, type VietmapSdk } from './vietmapSdk';
import type { RoadRouteItem, RoadRouteVehicle } from '../adapters/workerClient';
import { LIMITS, type MidspotViewState, type OriginPoint, type VenueCandidate } from '../contracts/midspot';

const env = (import.meta as ImportMeta & { env: { VITE_VIETMAP_TILEMAP_KEY?: string } }).env;
export const hasVietmapTilemapKey = Boolean(env.VITE_VIETMAP_TILEMAP_KEY?.trim());

const routeEndpoint = '/api/preview/vietmap-routes';
const routeSourceId = 'midspot-venue-routes';
const routeCasingLayerId = 'midspot-venue-routes-casing';
const routeLineLayerId = 'midspot-venue-routes-line';
const ringSourceId = 'midspot-midpoint-ring';
const ringLayerId = 'midspot-midpoint-ring-line';
const emptyRoutes: RouteFeatures = { type: 'FeatureCollection', features: [] };
const routePalette = ['#0f766e', '#1d4ed8', '#b45309', '#7c3aed', '#be123c', '#0369a1'] as const;

const kmFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });
const etaFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });

function mapFitPadding(container: HTMLElement | null) {
  if (container && container.clientWidth >= 1024) {
    return { top: 56, right: 56, bottom: 56, left: 424 };
  }
  return 48;
}

const cityCenters = {
  hcmc: [106.704, 10.784],
  hanoi: [105.843, 21.029],
} satisfies Record<MidspotViewState['city'], [number, number]>;

interface MapPin {
  coordinates: [number, number];
  label: string;
  description: string;
  kind: 'origin' | 'midpoint' | 'venue';
  originId?: string;
  venueId?: string;
}

function buildRadiusRing(center: [number, number], radiusKm: number, steps = 48): [number, number][] {
  const [lng, lat] = center;
  const dLat = radiusKm / 111.32;
  const dLng = radiusKm / (111.32 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  const ring: [number, number][] = [];
  for (let i = 0; i <= steps; i += 1) {
    const theta = (i / steps) * Math.PI * 2;
    ring.push([lng + Math.cos(theta) * dLng, lat + Math.sin(theta) * dLat]);
  }
  return ring;
}

interface MeasuredVenueRoute {
  originId: string;
  originIndex: number;
  originLabel: string;
  color: string;
  distanceMeters: number;
  durationMillis: number;
  coordinates: [number, number][];
}

type RouteStatus =
  | null
  | {
    kind: 'loading' | 'ready' | 'partial' | 'error';
    venueLabel: string;
    venueName: string;
    measured: number;
    total: number;
  };

function safeSetSourceData(map: VietmapInstance, id: string, data: RouteFeatures) {
  try {
    map.getSource(id)?.setData(data);
  } catch {
    // Ignore when map.style has already been cleared during unmount.
  }
}

function formatRouteDistance(distanceMeters: number) {
  return `${kmFormat.format(distanceMeters / 1000)} km`;
}

function formatRouteEta(durationMillis: number) {
  if (durationMillis <= 0) return '0 phút';
  if (durationMillis < 60_000) return '< 1 phút';
  return `${etaFormat.format(Math.round(durationMillis / 60_000))} phút`;
}

function polylineMidpoint(
  coordinates: [number, number][],
  fallbackOrigin: OriginPoint,
  fallbackDest: { lat: number; lng: number },
  fraction = 0.5,
): [number, number] {
  if (coordinates.length < 2) {
    return [(fallbackOrigin.lng + fallbackDest.lng) / 2, (fallbackOrigin.lat + fallbackDest.lat) / 2];
  }
  let total = 0;
  const lengths: number[] = [];
  for (let i = 1; i < coordinates.length; i += 1) {
    const dx = coordinates[i][0] - coordinates[i - 1][0];
    const dy = coordinates[i][1] - coordinates[i - 1][1];
    const seg = Math.hypot(dx, dy);
    lengths.push(seg);
    total += seg;
  }
  if (total <= 0) return coordinates[Math.floor(coordinates.length / 2)];
  const targetDistance = total * fraction;
  let walked = 0;
  for (let i = 0; i < lengths.length; i += 1) {
    const seg = lengths[i];
    if (walked + seg >= targetDistance && seg > 0) {
      const t = (targetDistance - walked) / seg;
      const [x1, y1] = coordinates[i];
      const [x2, y2] = coordinates[i + 1];
      return [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t];
    }
    walked += seg;
  }
  return coordinates[Math.floor(coordinates.length / 2)];
}

export function VietmapMap({
  state,
  routeVenue,
  roadRoutes = [],
  roadRoutesLoading = false,
  roadRoutesError = false,
  vehicle = 'motorcycle',
  activeOriginId: controlledActiveOriginId,
  onSelectOrigin,
  onFailure,
  onSelectVenue,
}: {
  state: MidspotViewState;
  routeVenue?: VenueCandidate;
  roadRoutes?: readonly RoadRouteItem[];
  roadRoutesLoading?: boolean;
  roadRoutesError?: boolean;
  vehicle?: RoadRouteVehicle;
  activeOriginId?: string | null;
  onSelectOrigin?: (id: string | null) => void;
  onFailure: () => void;
  onSelectVenue: (id: string) => void;
}) {
  const target = useRef<HTMLDivElement>(null);
  const initialCity = useRef(state.city);
  const [runtime, setRuntime] = useState<{ sdk: VietmapSdk; map: VietmapInstance }>();
  const [routeResults, setRouteResults] = useState<MeasuredVenueRoute[]>([]);
  const [routeStatus, setRouteStatus] = useState<RouteStatus>(null);
  const [internalActiveOriginId, setInternalActiveOriginId] = useState<string | null>(null);
  const activeOriginId = controlledActiveOriginId !== undefined ? controlledActiveOriginId : internalActiveOriginId;
  const selectOriginRef = useRef(onSelectOrigin);
  selectOriginRef.current = onSelectOrigin;
  function updateActiveOrigin(nextOrUpdater: string | null | ((current: string | null) => string | null)) {
    const next = typeof nextOrUpdater === 'function' ? nextOrUpdater(activeOriginId) : nextOrUpdater;
    if (selectOriginRef.current) selectOriginRef.current(next);
    else setInternalActiveOriginId(next);
  }
  const failure = useRef(onFailure);
  const selectVenue = useRef(onSelectVenue);
  const originPins = useRef(new Map<string, HTMLElement>());
  const venuePins = useRef(new Map<string, HTMLButtonElement>());
  const routeLabelEls = useRef(new Map<string, HTMLButtonElement>());

  useEffect(() => {
    failure.current = onFailure;
    selectVenue.current = onSelectVenue;
  }, [onFailure, onSelectVenue]);

  useEffect(() => {
    const container = target.current;
    const key = env.VITE_VIETMAP_TILEMAP_KEY?.trim();
    if (!container || !key) return;
    let active = true;
    let map: VietmapInstance | undefined;
    const timer = window.setTimeout(() => failure.current(), 12000);
    const observer = new ResizeObserver(() => map?.resize());
    observer.observe(container);

    void loadVietmapSdk().then((sdk) => {
      if (!active) return;
      const style = new URL('https://maps.vietmap.vn/maps/styles/tm/style.json');
      style.searchParams.set('apikey', key);
      map = new sdk.Map({ container, style: style.href, center: cityCenters[initialCity.current], zoom: 12,
        maxZoom: 18, attributionControl: { compact: false } });
      const instance = map;
      map.addControl(new sdk.NavigationControl(), 'top-right');
      map.on('error', ({ error }) => {
        const status = (error as Error & { status?: number }).status;
        if (active && (status === 401 || status === 403)) failure.current();
      });
      map.once('load', () => {
        if (!active) return;
        window.clearTimeout(timer);
        try {
          instance.addSource(ringSourceId, { type: 'geojson', data: emptyRoutes });
          instance.addLayer({
            id: ringLayerId,
            type: 'line',
            source: ringSourceId,
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: { 'line-color': '#0f766e', 'line-width': 2, 'line-dasharray': [4, 3], 'line-opacity': 0.75 },
          });
          instance.addSource(routeSourceId, { type: 'geojson', data: emptyRoutes });
          instance.addLayer({
            id: routeCasingLayerId,
            type: 'line',
            source: routeSourceId,
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: { 'line-color': '#ffffff', 'line-width': 7, 'line-opacity': 0.9 },
          });
          instance.addLayer({
            id: routeLineLayerId,
            type: 'line',
            source: routeSourceId,
            layout: { 'line-cap': 'round', 'line-join': 'round' },
            paint: { 'line-color': ['get', 'color'], 'line-width': 4.5, 'line-opacity': 0.92 },
          });
        } catch {
          // Keep map usable even if style layer registration is unsupported.
        }
        setRuntime({ sdk, map: instance });
      });
    }).catch(() => { if (active) failure.current(); });

    return () => {
      active = false;
      window.clearTimeout(timer);
      observer.disconnect();
      map?.remove();
    };
  }, []);

  const { city, origins, midpoint, venues, selectedVenueId } = state;
  const visibleVenues = venues.slice(0, LIMITS.MAX_VENUES_PER_SEARCH);
  const routeVenueIndex = routeVenue ? visibleVenues.findIndex((venue) => venue.placeId === routeVenue.placeId) : -1;
  const routeVenueLabel = routeVenueIndex >= 0 ? `Q${routeVenueIndex + 1}` : 'Quán';

  useEffect(() => {
    if (!runtime) return;
    const { sdk, map } = runtime;
    const points: MapPin[] = origins.map(({ id, label, lat, lng }, index) => ({
      coordinates: [lng, lat] as [number, number],
      label: String(index + 1),
      description: `Mốc ${index + 1}: ${label}`,
      kind: 'origin',
      originId: id,
    }));
    if (midpoint) {
      points.push({
        coordinates: [midpoint.lng, midpoint.lat],
        label: 'Tâm hẹn',
        description: `Tâm hẹn công bằng: ${midpoint.zoneLabel}`,
        kind: 'midpoint',
      });
    }
    venues.slice(0, LIMITS.MAX_VENUES_PER_SEARCH).forEach((venue, index) => points.push({
      coordinates: [venue.lng, venue.lat],
      label: `Q${index + 1}`,
      description: `Quán gợi ý ${index + 1}: ${venue.name}`,
      kind: 'venue',
      venueId: venue.placeId,
    }));

    const events = new AbortController();
    const offsets: [number, number][] = [[0, 0], [50, 0], [-50, 0], [0, 50], [0, -50], [50, 50], [-50, 50], [50, -50], [-50, -50]];
    const markers = points.map((point) => {
      const venueId = point.venueId;
      const element = venueId ? document.createElement('button') : document.createElement('span');
      element.className = `google-pin google-pin--${point.kind}`;
      if (element instanceof HTMLButtonElement && venueId) {
        element.type = 'button';
        element.classList.add('vietmap-venue-pin');
        const number = document.createElement('span');
        number.textContent = point.label;
        element.append(number);
        venuePins.current.set(venueId, element);
        element.addEventListener('click', (event) => {
          event.stopPropagation();
          selectVenue.current(venueId);
        }, { signal: events.signal });
      } else {
        element.textContent = point.label;
        if (point.originId) originPins.current.set(point.originId, element);
      }
      element.title = point.description;
      element.setAttribute('aria-label', point.description);
      const marker = new sdk.Marker({ element, anchor: 'center' })
        .setLngLat(point.coordinates).addTo(map);
      return { marker, element, point };
    });

    function separateVenues() {
      const used: { x: number; y: number }[] = [];
      for (const { marker, element, point } of markers) {
        if (!point.venueId) continue;
        const { x, y } = map.project(point.coordinates);
        const offset = offsets.find(([dx, dy]) => used.every((other) =>
          Math.abs(x + dx - other.x) >= 46 || Math.abs(y + dy - other.y) >= 46)) ?? offsets[0];
        const [dx, dy] = offset;
        used.push({ x: x + dx, y: y + dy });
        marker.setOffset(offset);
        element.dataset.offset = String(Boolean(dx || dy));
        element.style.setProperty('--pin-anchor-x', `${-dx}px`);
        element.style.setProperty('--pin-anchor-y', `${-dy}px`);
      }
    }

    map.on('moveend', separateVenues);
    separateVenues();

    function fitIfVisible() {
      const element = target.current;
      if (!element?.clientWidth || !element.clientHeight) return false;
      map.resize();
      const unique = new Set(points.map(({ coordinates }) => coordinates.join(',')));
      if (unique.size > 1) {
        const bounds = new sdk.LngLatBounds();
        points.forEach(({ coordinates }) => bounds.extend(coordinates));
        map.fitBounds(bounds, { padding: mapFitPadding(element), maxZoom: 16, duration: 0 });
      } else {
        map.jumpTo({ center: points[0]?.coordinates ?? cityCenters[city], zoom: points.length ? 15 : 12 });
      }
      return true;
    }

    const observer = new ResizeObserver(() => { if (fitIfVisible()) observer.disconnect(); });
    if (!fitIfVisible() && target.current) observer.observe(target.current);
    return () => {
      observer.disconnect();
      events.abort();
      originPins.current.clear();
      venuePins.current.clear();
      map.off('moveend', separateVenues);
      markers.forEach(({ marker }) => {
        try { marker.remove(); } catch { /* Ignore cleanup after map.remove(). */ }
      });
    };
  }, [city, runtime, origins, midpoint, venues]);

  useEffect(() => {
    venuePins.current.forEach((button, id) => {
      const selected = id === selectedVenueId;
      button.setAttribute('aria-pressed', String(selected));
      button.classList.toggle('is-selected', selected);
    });
  }, [city, runtime, origins, venues, selectedVenueId]);

  useEffect(() => {
    if (!runtime) return;
    const { sdk, map } = runtime;
    safeSetSourceData(map, routeSourceId, emptyRoutes);
    safeSetSourceData(map, ringSourceId, emptyRoutes);
    setRouteResults([]);

    if (!routeVenue && midpoint && origins.length >= LIMITS.MIN_ORIGINS) {
      const center: [number, number] = [midpoint.lng, midpoint.lat];
      const ringCoords = buildRadiusRing(center, 1.5);
      safeSetSourceData(map, ringSourceId, {
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: { originId: 'midpoint-ring', color: '#0f766e' },
            geometry: { type: 'LineString', coordinates: ringCoords },
          },
        ],
      });

      const element = target.current;
      if (roadRoutesLoading) {
        if (element?.clientWidth && element.clientHeight) {
          const bounds = new sdk.LngLatBounds();
          origins.forEach((origin) => bounds.extend([origin.lng, origin.lat]));
          bounds.extend(center);
          ringCoords.forEach((coord) => bounds.extend(coord));
          map.fitBounds(bounds, { padding: mapFitPadding(element), maxZoom: 16, duration: 0 });
        }
        setRouteStatus({
          kind: 'loading',
          venueLabel: vehicle === 'car' ? 'tâm hẹn (Ô tô)' : 'tâm hẹn (Xe máy)',
          venueName: midpoint.zoneLabel,
          measured: 0,
          total: origins.length,
        });
        return () => {
          safeSetSourceData(map, routeSourceId, emptyRoutes);
          safeSetSourceData(map, ringSourceId, emptyRoutes);
        };
      }

      const byOriginId = new Map(roadRoutes.map((item) => [item.id, item.metrics]));
      const nextResults: MeasuredVenueRoute[] = [];
      origins.forEach((origin, index) => {
        const metrics = byOriginId.get(origin.id);
        if (!metrics || !Array.isArray(metrics.coordinates) || metrics.coordinates.length < 2) return;
        nextResults.push({
          originId: origin.id,
          originIndex: index + 1,
          originLabel: origin.label,
          color: routePalette[index % routePalette.length],
          distanceMeters: metrics.distanceMeters,
          durationMillis: metrics.durationMillis,
          coordinates: metrics.coordinates,
        });
      });

      const featureCollection: RouteFeatures = {
        type: 'FeatureCollection',
        features: nextResults.map((route) => ({
          type: 'Feature',
          properties: { originId: route.originId, color: route.color },
          geometry: { type: 'LineString', coordinates: route.coordinates },
        })),
      };
      safeSetSourceData(map, routeSourceId, featureCollection);

      if (element?.clientWidth && element.clientHeight) {
        const bounds = new sdk.LngLatBounds();
        origins.forEach((origin) => bounds.extend([origin.lng, origin.lat]));
        bounds.extend(center);
        ringCoords.forEach((coord) => bounds.extend(coord));
        nextResults.forEach((route) => route.coordinates.forEach((coord) => bounds.extend(coord)));
        map.fitBounds(bounds, { padding: mapFitPadding(element), maxZoom: 16, duration: 0 });
      }

      const modeLabel = vehicle === 'car' ? 'Ô tô' : 'Xe máy';
      setRouteResults(nextResults);
      setRouteStatus({
        kind: nextResults.length === origins.length
          ? 'ready'
          : nextResults.length > 0
            ? 'partial'
            : (roadRoutesError ? 'error' : 'loading'),
        venueLabel: `${modeLabel} · Tâm hẹn`,
        venueName: midpoint.zoneLabel,
        measured: nextResults.length,
        total: origins.length,
      });

      return () => {
        safeSetSourceData(map, routeSourceId, emptyRoutes);
        safeSetSourceData(map, ringSourceId, emptyRoutes);
      };
    }

    if (!routeVenue || origins.length === 0) {
      setRouteStatus(null);
      return;
    }

    const controller = new AbortController();
    setRouteStatus({
      kind: 'loading',
      venueLabel: routeVenueLabel,
      venueName: routeVenue.name,
      measured: 0,
      total: origins.length,
    });

    void fetch(routeEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        origins: origins.map(({ id, lat, lng }) => ({ id, lat, lng })),
        destination: { lat: routeVenue.lat, lng: routeVenue.lng },
      }),
    }).then(async (response) => {
      if (!response.ok) throw new Error('Routes unavailable');
      return response.json() as Promise<{
        results?: {
          id: string;
          metrics: { distanceMeters: number; durationMillis: number; coordinates?: [number, number][] } | null;
        }[];
      }>;
    }).then((data) => {
      if (controller.signal.aborted) return;
      const byOriginId = new Map((data.results ?? []).map((item) => [item.id, item.metrics]));
      const nextResults: MeasuredVenueRoute[] = [];
      origins.forEach((origin, index) => {
        const metrics = byOriginId.get(origin.id);
        if (!metrics || !Number.isFinite(metrics.distanceMeters)) return;
        const durationMillis = Number.isFinite(metrics.durationMillis) && metrics.durationMillis >= 0
          ? metrics.durationMillis
          : 0;
        nextResults.push({
          originId: origin.id,
          originIndex: index + 1,
          originLabel: origin.label,
          color: routePalette[index % routePalette.length],
          distanceMeters: metrics.distanceMeters,
          durationMillis,
          coordinates: Array.isArray(metrics.coordinates) ? metrics.coordinates : [],
        });
      });

      const featureCollection: RouteFeatures = {
        type: 'FeatureCollection',
        features: nextResults
          .filter((route) => route.coordinates.length >= 2)
          .map((route) => ({
            type: 'Feature',
            properties: { originId: route.originId, color: route.color },
            geometry: { type: 'LineString', coordinates: route.coordinates },
          })),
      };
      safeSetSourceData(map, routeSourceId, featureCollection);

      const element = target.current;
      if (element?.clientWidth && element.clientHeight && nextResults.length > 0) {
        const bounds = new sdk.LngLatBounds();
        origins.forEach((origin) => bounds.extend([origin.lng, origin.lat]));
        bounds.extend([routeVenue.lng, routeVenue.lat]);
        nextResults.forEach((route) => route.coordinates.forEach((coord) => bounds.extend(coord)));
        map.fitBounds(bounds, { padding: mapFitPadding(element), maxZoom: 16, duration: 0 });
      }

      setRouteResults(nextResults);
      setRouteStatus({
        kind: nextResults.length === origins.length
          ? 'ready'
          : nextResults.length > 0 ? 'partial' : 'error',
        venueLabel: routeVenueLabel,
        venueName: routeVenue.name,
        measured: nextResults.length,
        total: origins.length,
      });
    }).catch(() => {
      if (controller.signal.aborted) return;
      safeSetSourceData(map, routeSourceId, emptyRoutes);
      setRouteResults([]);
      setRouteStatus({
        kind: 'error',
        venueLabel: routeVenueLabel,
        venueName: routeVenue.name,
        measured: 0,
        total: origins.length,
      });
    });

    return () => {
      controller.abort();
      safeSetSourceData(map, routeSourceId, emptyRoutes);
      safeSetSourceData(map, ringSourceId, emptyRoutes);
    };
  }, [runtime, routeVenue, routeVenueLabel, origins, midpoint, city, roadRoutes, roadRoutesLoading, roadRoutesError, vehicle]);

  useEffect(() => {
    if (!runtime || (!routeVenue && !midpoint) || routeResults.length === 0) return;
    const { sdk, map } = runtime;
    const targetPoint = routeVenue ?? midpoint!;
    const targetName = routeVenue ? routeVenue.name : midpoint!.zoneLabel;
    const originById = new Map(origins.map((origin) => [origin.id, origin]));
    const events = new AbortController();
    const offsets: [number, number][] = [[0, 0], [0, -36], [0, 36], [72, 0], [-72, 0], [0, -72], [0, 72]];

    const labelRecords = routeResults.flatMap((route) => {
      const origin = originById.get(route.originId);
      if (!origin) return [];
      const km = formatRouteDistance(route.distanceMeters);
      const eta = formatRouteEta(route.durationMillis);
      const anchorCoord = polylineMidpoint(route.coordinates, origin, targetPoint, 0.5);

      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'vietmap-route-label';
      button.setAttribute('aria-pressed', 'false');
      button.setAttribute(
        'aria-label',
        `Tuyến mốc ${route.originIndex} (${route.originLabel}) đến ${targetName}: ${km}, ${eta}`,
      );

      const pill = document.createElement('span');
      pill.className = 'vietmap-route-label__pill';

      const idxSpan = document.createElement('span');
      idxSpan.className = 'vietmap-route-label__index num';
      idxSpan.style.background = route.color;
      idxSpan.textContent = String(route.originIndex);

      const textSpan = document.createElement('span');
      textSpan.className = 'vietmap-route-label__text num';
      textSpan.textContent = `${km} · ${eta}`;

      pill.append(idxSpan, textSpan);
      button.append(pill);

      routeLabelEls.current.set(route.originId, button);
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        updateActiveOrigin((current) => (current === route.originId ? null : route.originId));
      }, { signal: events.signal });

      const marker = new sdk.Marker({ element: button, anchor: 'center' })
        .setLngLat(anchorCoord)
        .addTo(map);
      return [{ marker, anchorCoord }];
    });

    function separateRouteLabels() {
      const used: { x: number; y: number }[] = [];
      for (const { marker, anchorCoord } of labelRecords) {
        const { x, y } = map.project(anchorCoord);
        const offset = offsets.find(([dx, dy]) => used.every((other) =>
          Math.abs(x + dx - other.x) >= 92 || Math.abs(y + dy - other.y) >= 34)) ?? offsets[0];
        used.push({ x: x + offset[0], y: y + offset[1] });
        marker.setOffset(offset);
      }
    }

    map.on('moveend', separateRouteLabels);
    separateRouteLabels();

    const handleLayerClick = (event: { features?: { properties?: { originId?: string } }[] }) => {
      const clickedId = event.features?.[0]?.properties?.originId;
      if (clickedId) updateActiveOrigin((current) => (current === clickedId ? null : clickedId));
    };
    const handleLayerEnter = () => {
      const canvas = map.getCanvas?.();
      if (canvas) canvas.style.cursor = 'pointer';
    };
    const handleLayerLeave = () => {
      const canvas = map.getCanvas?.();
      if (canvas) canvas.style.cursor = '';
    };

    try {
      map.on('click', routeLineLayerId, handleLayerClick);
      map.on('mouseenter', routeLineLayerId, handleLayerEnter);
      map.on('mouseleave', routeLineLayerId, handleLayerLeave);
    } catch {
      // Ignore if SDK instance omits layer-scoped event delegation.
    }

    return () => {
      events.abort();
      routeLabelEls.current.clear();
      map.off('moveend', separateRouteLabels);
      try {
        map.off('click', routeLineLayerId, handleLayerClick);
        map.off('mouseenter', routeLineLayerId, handleLayerEnter);
        map.off('mouseleave', routeLineLayerId, handleLayerLeave);
      } catch {
        // Ignore cleanup failure.
      }
      labelRecords.forEach(({ marker }) => {
        try { marker.remove(); } catch { /* Ignore cleanup after map.remove(). */ }
      });
    };
  }, [runtime, routeResults, routeVenue, midpoint, origins]);

  useEffect(() => {
    if (!runtime) return;
    const { map } = runtime;
    const focused = activeOriginId !== null && routeResults.some((route) => route.originId === activeOriginId);
    try {
      if (focused && activeOriginId) {
        map.setPaintProperty(routeLineLayerId, 'line-width', ['case', ['==', ['get', 'originId'], activeOriginId], 6.5, 3.5]);
        map.setPaintProperty(routeLineLayerId, 'line-opacity', ['case', ['==', ['get', 'originId'], activeOriginId], 1, 0.28]);
        map.setPaintProperty(routeCasingLayerId, 'line-width', ['case', ['==', ['get', 'originId'], activeOriginId], 9, 5]);
        map.setPaintProperty(routeCasingLayerId, 'line-opacity', ['case', ['==', ['get', 'originId'], activeOriginId], 0.95, 0.25]);
      } else {
        map.setPaintProperty(routeLineLayerId, 'line-width', 4.5);
        map.setPaintProperty(routeLineLayerId, 'line-opacity', 0.92);
        map.setPaintProperty(routeCasingLayerId, 'line-width', 7);
        map.setPaintProperty(routeCasingLayerId, 'line-opacity', 0.85);
      }
    } catch {
      // Ignore style paint errors when layer is absent.
    }

    routeLabelEls.current.forEach((button, originId) => {
      const isActive = focused && originId === activeOriginId;
      button.classList.toggle('is-active', isActive);
      button.classList.toggle('is-dimmed', focused && !isActive);
      button.setAttribute('aria-pressed', String(isActive));
    });

    originPins.current.forEach((pin, originId) => {
      pin.classList.toggle('is-selected', focused && originId === activeOriginId);
    });
  }, [runtime, activeOriginId, routeResults]);

  return (
    <>
      <div className="vietmap-map-canvas" ref={target} aria-label="Bản đồ đường phố VIETMAP" />
      {!runtime && <p className="google-map-live__status" role="status">Đang mở bản đồ VIETMAP…</p>}
      {runtime && routeStatus && (
        <div className="vietmap-route-status" role="status">
          <span>
            {routeStatus.kind === 'loading' && `Đang đo tuyến đến ${routeStatus.venueLabel}…`}
            {routeStatus.kind === 'ready' && `Tuyến đến ${routeStatus.venueLabel} · ${routeStatus.venueName}`}
            {routeStatus.kind === 'partial' && `Đã đo ${routeStatus.measured}/${routeStatus.total} tuyến đến ${routeStatus.venueLabel}`}
            {routeStatus.kind === 'error' && `Chưa đo được tuyến đến ${routeStatus.venueLabel}`}
          </span>
          {activeOriginId && routeResults.length > 1 && (
            <button type="button" className="vietmap-route-reset" onClick={() => updateActiveOrigin(null)}>
              Hiện cả {routeResults.length} tuyến
            </button>
          )}
        </div>
      )}
    </>
  );
}
