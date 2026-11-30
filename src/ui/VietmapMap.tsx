
import { useEffect, useRef, useState } from 'react';
import { loadVietmapSdk, type VietmapInstance, type VietmapSdk } from './vietmapSdk';
import { LIMITS, type MidspotViewState } from '../contracts/midspot';

const env = (import.meta as ImportMeta & { env: { VITE_VIETMAP_TILEMAP_KEY?: string } }).env;
export const hasVietmapTilemapKey = Boolean(env.VITE_VIETMAP_TILEMAP_KEY?.trim());

const cityCenters = {
  hcmc: [106.704, 10.784],
  hanoi: [105.843, 21.029],
} satisfies Record<MidspotViewState['city'], [number, number]>;

interface MapPin {
  coordinates: [number, number];
  label: string;
  description: string;
  kind: 'origin' | 'midpoint' | 'venue';
  venueId?: string;
}

export function VietmapMap({ state, onFailure, onSelectVenue }: {
  state: MidspotViewState;
  onFailure: () => void;
  onSelectVenue: (id: string) => void;
}) {
  const target = useRef<HTMLDivElement>(null);
  const initialCity = useRef(state.city);
  const [runtime, setRuntime] = useState<{ sdk: VietmapSdk; map: VietmapInstance }>();
  const failure = useRef(onFailure);
  const selectVenue = useRef(onSelectVenue);
  const venuePins = useRef(new Map<string, HTMLButtonElement>());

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

  useEffect(() => {
    if (!runtime) return;
    const { sdk, map } = runtime;
    const points: MapPin[] = origins.map(({ label, lat, lng }, index) => ({
      coordinates: [lng, lat] as [number, number],
      label: String(index + 1),
      description: `Mốc ${index + 1}: ${label}`,
      kind: 'origin',
    }));
    if (midpoint) points.push({
      coordinates: [midpoint.lng, midpoint.lat],
      label: '',
      description: `Tâm điểm hẹn: ${midpoint.zoneLabel}`,
      kind: 'midpoint',
    });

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
      }
      element.title = point.description;
      element.setAttribute('aria-label', point.description);
      const marker = new sdk.Marker({ element, anchor: point.kind === 'midpoint' ? 'bottom' : 'center' })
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
        map.fitBounds(bounds, { padding: 48, maxZoom: 16, duration: 0 });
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
      venuePins.current.clear();
      map.off('moveend', separateVenues);
      markers.forEach(({ marker }) => marker.remove());
    };
  }, [city, runtime, midpoint, origins, venues]);

  useEffect(() => {
    venuePins.current.forEach((button, id) => {
      const selected = id === selectedVenueId;
      button.setAttribute('aria-pressed', String(selected));
      button.classList.toggle('is-selected', selected);
    });
  }, [city, runtime, midpoint, origins, venues, selectedVenueId]);

  return (
    <>
      <div className="vietmap-map-canvas" ref={target} aria-label="Bản đồ đường phố VIETMAP" />
      {!runtime && <p className="google-map-live__status" role="status">Đang mở bản đồ VIETMAP…</p>}
    </>
  );
}
