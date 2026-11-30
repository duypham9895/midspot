type Coordinates = [number, number];

export interface RouteFeatures {
  type: 'FeatureCollection';
  features: {
    type: 'Feature';
    properties: { originId: string; color: string };
    geometry: { type: 'LineString'; coordinates: Coordinates[] };
  }[];
}

interface Bounds { extend(point: Coordinates): void; }

export interface VietmapInstance {
  addSource(id: string, source: { type: 'geojson'; data: RouteFeatures }): void;
  getSource(id: string): { setData(data: RouteFeatures): void } | undefined;
  addLayer(layer: { id: string; type: 'line'; source: string; layout?: Record<string, unknown>; paint: Record<string, unknown> }): void;
  getLayer?(id: string): unknown;
  setPaintProperty(layer: string, property: string, value: unknown): void;
  addControl(control: unknown, position: 'top-right'): void;
  fitBounds(
    bounds: Bounds,
    options: { padding: number | { top: number; bottom: number; left: number; right: number }; maxZoom: number; duration: number },
  ): void;
  jumpTo(options: { center: Coordinates; zoom: number }): void;
  project(point: Coordinates): { x: number; y: number };
  on(event: 'moveend', handler: () => void): void;
  off(event: 'moveend', handler: () => void): void;
  on(event: 'error', handler: (event: { error: Error & { status?: number } }) => void): void;
  on(event: 'click' | 'mouseenter' | 'mouseleave', layer: string, handler: (event: { features?: { properties?: { originId?: string } }[] }) => void): void;
  off(event: 'click' | 'mouseenter' | 'mouseleave', layer: string, handler: (event: { features?: { properties?: { originId?: string } }[] }) => void): void;
  getCanvas?(): HTMLElement;
  once(event: 'load', handler: () => void): void;
  remove(): void;
  resize(): void;
}

interface Marker {
  addTo(map: VietmapInstance): Marker;
  setLngLat(point: Coordinates): Marker;
  setOffset(offset: Coordinates): Marker;
  remove(): void;
}

export interface VietmapSdk {
  Map: new (options: {
    container: HTMLElement;
    style: string;
    center: Coordinates;
    zoom: number;
    maxZoom: number;
    attributionControl: { compact: boolean };
  }) => VietmapInstance;
  Marker: new (options: { element: HTMLElement; anchor: 'center' | 'bottom' }) => Marker;
  NavigationControl: new () => unknown;
  LngLatBounds: new () => Bounds;
}

let pending: Promise<VietmapSdk> | undefined;

export function loadVietmapSdk() {
  return pending ??= new Promise<VietmapSdk>((resolve, reject) => {
    const base = 'https://unpkg.com/@vietmap/vietmap-gl-js@6.0.1/dist/vietmap-gl';
    const stylesheet = document.createElement('link');
    stylesheet.rel = 'stylesheet';
    stylesheet.href = `${base}.css`;
    document.head.append(stylesheet);

    const script = document.createElement('script');
    script.src = `${base}.js`;
    script.async = true;
    script.onload = () => {
      const sdk = (window as Window & { vietmapgl?: VietmapSdk }).vietmapgl;
      if (sdk) resolve(sdk);
      else reject(new Error('VIETMAP SDK is unavailable'));
    };
    script.onerror = () => reject(new Error('VIETMAP SDK did not load'));
    document.head.append(script);
  });
}
