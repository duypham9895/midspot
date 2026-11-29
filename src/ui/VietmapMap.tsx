
import { useEffect, useRef, useState } from 'react';
import { loadVietmapSdk, type VietmapInstance, type VietmapSdk } from './vietmapSdk';
import type { MidspotViewState } from '../contracts/midspot';

const env = (import.meta as ImportMeta & { env: { VITE_VIETMAP_TILEMAP_KEY?: string } }).env;
export const hasVietmapTilemapKey = Boolean(env.VITE_VIETMAP_TILEMAP_KEY?.trim());

const cityCenters = {
  hcmc: [106.704, 10.784],
  hanoi: [105.843, 21.029],
} satisfies Record<MidspotViewState['city'], [number, number]>;

export function VietmapMap({ state, onFailure }: { state: MidspotViewState; onFailure: () => void }) {
  const target = useRef<HTMLDivElement>(null);
  const initialCity = useRef(state.city);
  const [runtime, setRuntime] = useState<{ sdk: VietmapSdk; map: VietmapInstance }>();
  const failure = useRef(onFailure);

  useEffect(() => { failure.current = onFailure; }, [onFailure]);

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

  const { city, origins, midpoint } = state;

  useEffect(() => {
    if (!runtime) return;
    const { sdk, map } = runtime;
    const points = origins.map(({ label, lat, lng }, index) => ({
      coordinates: [lng, lat] as [number, number],
      label: String(index + 1),
      description: `Mốc ${index + 1}: ${label}`,
      kind: 'origin',
    }));
    if (midpoint) points.push({
      coordinates: [midpoint.lng, midpoint.lat],
      label: 'Điểm hẹn đề xuất',
      description: midpoint.zoneLabel,
      kind: 'midpoint',
    });

    const markers = points.map((point) => {
      const element = document.createElement('span');
      element.className = `google-pin google-pin--${point.kind}`;
      element.textContent = point.label;
      element.title = point.description;
      element.setAttribute('aria-label', point.description);
      return new sdk.Marker({ element }).setLngLat(point.coordinates).addTo(map);
    });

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
      markers.forEach((marker) => marker.remove());
    };
  }, [city, runtime, midpoint, origins]);

  return (
    <>
      <div className="vietmap-map-canvas" ref={target} aria-label="Bản đồ đường phố VIETMAP" />
      {!runtime && <p className="google-map-live__status" role="status">Đang mở bản đồ VIETMAP…</p>}
    </>
  );
}
