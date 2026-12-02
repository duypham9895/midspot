import type { MidspotError } from '../src/contracts/midspot.ts';
import { jsonNoStore } from './googleProxy.ts';
import type { WorkerEnv } from './types.ts';

export type RoadRouteVehicle = 'motorcycle' | 'car';

export interface RoadRouteMetrics {
  distanceMeters: number;
  durationMillis: number;
  coordinates: [number, number][];
}

export interface RoadRouteResult {
  id: string;
  metrics: RoadRouteMetrics | null;
}

interface RoutePoint {
  id: string;
  lat: number;
  lng: number;
}

const OSRM_PROVIDERS = [
  'https://router.project-osrm.org/route/v1/driving',
  'https://routing.openstreetmap.de/routed-car/route/v1/driving',
] as const;

function isValidCoord(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180
  );
}

function invalidRoadRoutePayload(messageVi: string): Response {
  const error: MidspotError = {
    code: 'NETWORK_ERROR',
    messageVi,
    recoverableToEmbed: true,
  };
  return jsonNoStore({ error }, 400);
}

function decodePolyline(encoded: string): [number, number][] {
  if (!encoded) return [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  const coordinates: [number, number][] = [];

  const readDelta = (): number => {
    let result = 0;
    for (let shift = 0; shift <= 30 && index < encoded.length; shift += 5) {
      const byte = encoded.charCodeAt(index++) - 63;
      if (byte < 0 || byte > 63) break;
      result |= (byte & 31) << shift;
      if (byte < 32) return result & 1 ? ~(result >>> 1) : result >>> 1;
    }
    throw new Error('Invalid polyline');
  };

  try {
    while (index < encoded.length) {
      lat += readDelta();
      lng += readDelta();
      const latDeg = lat / 1e5;
      const lngDeg = lng / 1e5;
      if (!isValidCoord(latDeg, lngDeg)) return [];
      coordinates.push([lngDeg, latDeg]);
    }
    return coordinates;
  } catch {
    return [];
  }
}

function calibrateDurationMillis(
  distanceMeters: number,
  durationSeconds: number,
  vehicle: RoadRouteVehicle,
): number {
  const safeDistance = Math.max(0, distanceMeters);
  const safeDuration = Math.max(0, durationSeconds);
  const adjustedSeconds =
    vehicle === 'car'
      ? Math.max(safeDuration * 1.25, safeDistance / (19_000 / 3600))
      : Math.max(safeDuration, safeDistance / (25_000 / 3600));
  return Math.round(adjustedSeconds * 1000);
}

async function fetchVietmapRoute(
  key: string,
  origin: RoutePoint,
  destination: { lat: number; lng: number },
  vehicle: RoadRouteVehicle,
  fetchFn: typeof fetch,
): Promise<RoadRouteMetrics | null> {
  const query = new URLSearchParams({ apikey: key, vehicle });
  query.append('point', `${origin.lat},${origin.lng}`);
  query.append('point', `${destination.lat},${destination.lng}`);

  try {
    const res = await fetchFn(`https://maps.vietmap.vn/api/route/v4?${query.toString()}`, {
      signal: AbortSignal.timeout(7_000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      paths?: Array<{ distance?: number; time?: number; points?: string }>;
    };
    const path = data.paths?.[0];
    if (
      !path ||
      typeof path.distance !== 'number' ||
      !Number.isFinite(path.distance) ||
      path.distance < 0 ||
      typeof path.time !== 'number' ||
      !Number.isFinite(path.time) ||
      path.time < 0 ||
      typeof path.points !== 'string'
    ) {
      return null;
    }
    const coordinates = decodePolyline(path.points);
    if (coordinates.length < 2) return null;
    return {
      distanceMeters: Math.round(path.distance),
      durationMillis: Math.round(path.time),
      coordinates,
    };
  } catch {
    return null;
  }
}

async function fetchOsrmRoute(
  baseUrl: string,
  origin: RoutePoint,
  destination: { lat: number; lng: number },
  vehicle: RoadRouteVehicle,
  fetchFn: typeof fetch,
): Promise<RoadRouteMetrics | null> {
  const url = `${baseUrl}/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson`;
  try {
    const res = await fetchFn(url, {
      headers: {
        'User-Agent': 'midspot-router/1.0',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(7_000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      code?: string;
      routes?: Array<{
        distance?: number;
        duration?: number;
        geometry?: { coordinates?: unknown[] };
      }>;
    };
    const route = data.routes?.[0];
    if (
      data.code !== 'Ok' ||
      !route ||
      typeof route.distance !== 'number' ||
      !Number.isFinite(route.distance) ||
      route.distance < 0 ||
      typeof route.duration !== 'number' ||
      !Number.isFinite(route.duration) ||
      route.duration < 0 ||
      !Array.isArray(route.geometry?.coordinates)
    ) {
      return null;
    }

    const coordinates: [number, number][] = [];
    for (const pair of route.geometry.coordinates) {
      if (
        Array.isArray(pair) &&
        pair.length >= 2 &&
        typeof pair[0] === 'number' &&
        typeof pair[1] === 'number' &&
        isValidCoord(pair[1], pair[0])
      ) {
        coordinates.push([pair[0], pair[1]]);
      }
    }
    if (coordinates.length < 2) return null;

    return {
      distanceMeters: Math.round(route.distance),
      durationMillis: calibrateDurationMillis(route.distance, route.duration, vehicle),
      coordinates,
    };
  } catch {
    return null;
  }
}

async function routeSingleOrigin(
  origin: RoutePoint,
  destination: { lat: number; lng: number },
  vehicle: RoadRouteVehicle,
  env: WorkerEnv,
  fetchFn: typeof fetch,
): Promise<RoadRouteResult> {
  if (Math.abs(origin.lat - destination.lat) < 1e-5 && Math.abs(origin.lng - destination.lng) < 1e-5) {
    return { id: origin.id, metrics: { distanceMeters: 0, durationMillis: 0, coordinates: [] } };
  }

  const vietmapKey = env.VIETMAP_SERVICES_KEY?.trim();
  if (vietmapKey) {
    const vietmapMetrics = await fetchVietmapRoute(vietmapKey, origin, destination, vehicle, fetchFn);
    if (vietmapMetrics) {
      return { id: origin.id, metrics: vietmapMetrics };
    }
  }

  for (const baseUrl of OSRM_PROVIDERS) {
    const osrmMetrics = await fetchOsrmRoute(baseUrl, origin, destination, vehicle, fetchFn);
    if (osrmMetrics) {
      return { id: origin.id, metrics: osrmMetrics };
    }
  }

  return { id: origin.id, metrics: null };
}

/** Computes real street-following road routes per origin using zero-cost OSRM (or optional Vietmap). */
export async function handleRoadRoutes(
  body: Record<string, unknown>,
  env: WorkerEnv,
  fetchFn: typeof fetch = fetch,
): Promise<Response> {
  const rawVehicle = body.vehicle;
  let vehicle: RoadRouteVehicle;
  if (rawVehicle === undefined) {
    vehicle = 'motorcycle';
  } else if (rawVehicle === 'motorcycle' || rawVehicle === 'car') {
    vehicle = rawVehicle;
  } else {
    return invalidRoadRoutePayload('Phương tiện không hợp lệ (chỉ hỗ trợ Xe máy hoặc Ô tô).');
  }

  const rawDest = body.destination as { lat?: unknown; lng?: unknown } | undefined;
  if (!rawDest || typeof rawDest !== 'object' || !isValidCoord(rawDest.lat, rawDest.lng)) {
    return invalidRoadRoutePayload('Toạ độ điểm hẹn đích không hợp lệ.');
  }
  const destination = { lat: rawDest.lat as number, lng: rawDest.lng as number };

  const rawOrigins = body.origins;
  if (!Array.isArray(rawOrigins) || rawOrigins.length < 1 || rawOrigins.length > 10) {
    return invalidRoadRoutePayload('Cần từ 1 đến 10 mốc xuất phát hợp lệ để vẽ tuyến đường bộ.');
  }

  const origins: RoutePoint[] = [];
  const seenIds = new Set<string>();
  for (const item of rawOrigins) {
    if (!item || typeof item !== 'object') {
      return invalidRoadRoutePayload('Mốc xuất phát không hợp lệ.');
    }
    const candidate = item as { id?: unknown; lat?: unknown; lng?: unknown };
    const id = typeof candidate.id === 'string' ? candidate.id.trim() : '';
    if (!id || !isValidCoord(candidate.lat, candidate.lng) || seenIds.has(id)) {
      return invalidRoadRoutePayload('Danh sách mốc xuất phát chứa mã trùng hoặc toạ độ không hợp lệ.');
    }
    seenIds.add(id);
    origins.push({ id, lat: candidate.lat as number, lng: candidate.lng as number });
  }

  const results = await Promise.all(
    origins.map((origin) => routeSingleOrigin(origin, destination, vehicle, env, fetchFn)),
  );

  return jsonNoStore({ vehicle, results });
}
