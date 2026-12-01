import type { CityId, MidpointCenter, OriginPoint } from '../contracts/midspot.ts';

export type GeoPoint = {
  lat: number;
  lng: number;
};

const EARTH_RADIUS_KM = 6371;
const KM_PER_DEG_LAT = 111.32;
const RIVER_SAFE_CLEARANCE_KM = 0.30;
const RIVER_NUDGE_OFFSET_KM = 0.55;
const RIVER_CROSS_PENALTY_KM = (7 / 60) * 22;

/** Major urban river centerlines used to detect bridge crossings and nudge midpoints onto land. */
export const RIVER_POLYLINES: Record<CityId, readonly GeoPoint[]> = {
  hcmc: [
    { lat: 10.8365, lng: 106.7275 }, // Bình Quới
    { lat: 10.8180, lng: 106.7215 }, // Thanh Đa
    { lat: 10.8068, lng: 106.7262 }, // Thảo Điền Tây
    { lat: 10.7985, lng: 106.7252 }, // Cầu Sài Gòn
    { lat: 10.7865, lng: 106.7192 }, // Vinhomes / Ba Son
    { lat: 10.7760, lng: 106.7095 }, // Thủ Thiêm
    { lat: 10.7712, lng: 106.7072 }, // Bến Bạch Đằng
    { lat: 10.7618, lng: 106.7088 }, // Khánh Hội / Q.4
    { lat: 10.7510, lng: 106.7255 }, // Tân Thuận
    { lat: 10.7395, lng: 106.7435 }, // Phú Mỹ
    { lat: 10.7150, lng: 106.7520 }, // Nhà Bè
  ],
  hanoi: [
    { lat: 21.0910, lng: 105.8215 }, // Nhật Tân
    { lat: 21.0645, lng: 105.8400 }, // Tứ Liên
    { lat: 21.0430, lng: 105.8595 }, // Long Biên
    { lat: 21.0345, lng: 105.8620 }, // Chương Dương
    { lat: 21.0050, lng: 105.8755 }, // Vĩnh Tuy
    { lat: 20.9905, lng: 105.9015 }, // Thanh Trì
  ],
};

const ZONE_ANCHORS: Record<CityId, readonly { label: string; lat: number; lng: number }[]> = {
  hcmc: [
    { label: 'Quận 1', lat: 10.7756, lng: 106.7019 },
    { label: 'Quận 3', lat: 10.7843, lng: 106.6889 },
    { label: 'Bình Thạnh', lat: 10.8020, lng: 106.7105 },
    { label: 'Phú Nhuận', lat: 10.7991, lng: 106.6824 },
    { label: 'Thủ Đức', lat: 10.8065, lng: 106.7380 },
    { label: 'Quận 7', lat: 10.7340, lng: 106.7195 },
    { label: 'Tân Bình', lat: 10.8014, lng: 106.6528 },
    { label: 'Quận 4', lat: 10.7578, lng: 106.7056 },
    { label: 'Quận 5', lat: 10.7540, lng: 106.6669 },
    { label: 'Quận 10', lat: 10.7746, lng: 106.6679 },
  ],
  hanoi: [
    { label: 'Hoàn Kiếm', lat: 21.0285, lng: 105.8542 },
    { label: 'Ba Đình', lat: 21.0338, lng: 105.8142 },
    { label: 'Đống Đa', lat: 21.0181, lng: 105.8292 },
    { label: 'Cầu Giấy', lat: 21.0362, lng: 105.7905 },
    { label: 'Hai Bà Trưng', lat: 21.0068, lng: 105.8540 },
    { label: 'Tây Hồ', lat: 21.0680, lng: 105.8225 },
    { label: 'Long Biên', lat: 21.0389, lng: 105.8935 },
    { label: 'Thanh Xuân', lat: 20.9938, lng: 105.8114 },
  ],
};

/** Computes great-circle distance in kilometers between two coordinates. */
export function haversineKm(from: GeoPoint, to: GeoPoint): number {
  const rad = Math.PI / 180;
  const dLat = (to.lat - from.lat) * rad;
  const dLng = (to.lng - from.lng) * rad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(from.lat * rad) * Math.cos(to.lat * rad) * Math.sin(dLng / 2) ** 2;
  return EARTH_RADIUS_KM * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, a))));
}

function orientation(p: GeoPoint, q: GeoPoint, r: GeoPoint): number {
  const val = (q.lat - p.lat) * (r.lng - q.lng) - (q.lng - p.lng) * (r.lat - q.lat);
  if (Math.abs(val) <= 1e-12) return 0;
  return val > 0 ? 1 : 2;
}

function onSegment(p: GeoPoint, q: GeoPoint, r: GeoPoint): boolean {
  return (
    q.lng <= Math.max(p.lng, r.lng) + 1e-12 &&
    q.lng >= Math.min(p.lng, r.lng) - 1e-12 &&
    q.lat <= Math.max(p.lat, r.lat) + 1e-12 &&
    q.lat >= Math.min(p.lat, r.lat) - 1e-12
  );
}

/** Returns true if closed segment a1-a2 intersects closed segment b1-b2. */
export function segmentsIntersect(a1: GeoPoint, a2: GeoPoint, b1: GeoPoint, b2: GeoPoint): boolean {
  const o1 = orientation(a1, a2, b1);
  const o2 = orientation(a1, a2, b2);
  const o3 = orientation(b1, b2, a1);
  const o4 = orientation(b1, b2, a2);

  if (o1 !== o2 && o3 !== o4) return true;
  if (o1 === 0 && onSegment(a1, b1, a2)) return true;
  if (o2 === 0 && onSegment(a1, b2, a2)) return true;
  if (o3 === 0 && onSegment(b1, a1, b2)) return true;
  if (o4 === 0 && onSegment(b1, a2, b2)) return true;
  return false;
}

/** Checks if the straight segment between two points crosses the city's major river centerline. */
export function crossesMajorRiver(from: GeoPoint, to: GeoPoint, city: CityId): boolean {
  const poly = RIVER_POLYLINES[city];
  for (let i = 0; i < poly.length - 1; i += 1) {
    if (segmentsIntersect(from, to, poly[i], poly[i + 1])) {
      return true;
    }
  }
  return false;
}

/** Checks if any origin crosses the city's major river to reach the target point. */
export function anyOriginCrossesRiver(origins: readonly GeoPoint[], target: GeoPoint, city: CityId): boolean {
  return origins.some((origin) => crossesMajorRiver(origin, target, city));
}

function closestRiverProjection(point: GeoPoint, city: CityId) {
  const poly = RIVER_POLYLINES[city];
  const kmPerDegLng = KM_PER_DEG_LAT * Math.cos((point.lat * Math.PI) / 180);
  const toKm = (p: GeoPoint) => ({
    x: (p.lng - point.lng) * kmPerDegLng,
    y: (p.lat - point.lat) * KM_PER_DEG_LAT,
  });

  let bestDistKm = Infinity;
  let bestClosestKm = { x: 0, y: 0 };
  let bestSegDx = 0;
  let bestSegDy = 1;

  for (let i = 0; i < poly.length - 1; i += 1) {
    const a = toKm(poly[i]);
    const b = toKm(poly[i + 1]);
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const abLenSq = abx * abx + aby * aby;
    const t = abLenSq > 0 ? Math.max(0, Math.min(1, (-a.x * abx - a.y * aby) / abLenSq)) : 0;
    const projX = a.x + t * abx;
    const projY = a.y + t * aby;
    const distKm = Math.hypot(projX, projY);

    if (distKm < bestDistKm) {
      bestDistKm = distKm;
      bestClosestKm = { x: projX, y: projY };
      bestSegDx = abx;
      bestSegDy = aby;
    }
  }

  return {
    distanceKm: bestDistKm,
    closestPoint: {
      lat: point.lat + bestClosestKm.y / KM_PER_DEG_LAT,
      lng: point.lng + bestClosestKm.x / kmPerDegLng,
    },
    segDxKm: bestSegDx,
    segDyKm: bestSegDy,
    kmPerDegLng,
  };
}

/** Minimum distance (km) from a coordinate to the city's major river centerline. */
export function distanceToRiverKm(point: GeoPoint, city: CityId): number {
  return closestRiverProjection(point, city).distanceKm;
}

/**
 * Computes the Geometric Median (Fermat-Weber point) minimizing total distance
 * via Vardi-Zhang modified Weiszfeld iteration with a coincidence guard.
 */
export function computeGeometricMedian(
  points: readonly GeoPoint[],
  maxIterations = 80,
  toleranceDeg = 1e-6,
): GeoPoint {
  if (points.length === 0) {
    throw new Error('computeGeometricMedian requires at least 1 point');
  }
  if (points.length === 1) {
    return { lat: points[0].lat, lng: points[0].lng };
  }
  if (points.length === 2) {
    return {
      lat: (points[0].lat + points[1].lat) / 2,
      lng: (points[0].lng + points[1].lng) / 2,
    };
  }

  let current: GeoPoint = points.reduce(
    (acc, p) => ({ lat: acc.lat + p.lat / points.length, lng: acc.lng + p.lng / points.length }),
    { lat: 0, lng: 0 },
  );

  for (let iter = 0; iter < maxIterations; iter += 1) {
    let coincidentCount = 0;
    let coincidentAnchor: GeoPoint | null = null;
    let sumWeightLat = 0;
    let sumWeightLng = 0;
    let sumWeight = 0;
    let residualLat = 0;
    let residualLng = 0;

    for (const p of points) {
      const dLat = p.lat - current.lat;
      const dLng = p.lng - current.lng;
      const dist = Math.hypot(dLat, dLng);
      if (dist < 1e-7) {
        coincidentCount += 1;
        coincidentAnchor = p;
        continue;
      }
      const w = 1 / dist;
      sumWeight += w;
      sumWeightLat += p.lat * w;
      sumWeightLng += p.lng * w;
      residualLat += dLat * w;
      residualLng += dLng * w;
    }

    if (sumWeight === 0 && coincidentAnchor) {
      return { lat: coincidentAnchor.lat, lng: coincidentAnchor.lng };
    }

    let next: GeoPoint;
    if (coincidentCount > 0 && coincidentAnchor) {
      const residualNorm = Math.hypot(residualLat, residualLng);
      if (residualNorm <= coincidentCount) {
        return { lat: coincidentAnchor.lat, lng: coincidentAnchor.lng };
      }
      const blendToOthers = 1 - coincidentCount / residualNorm;
      const tLat = sumWeightLat / sumWeight;
      const tLng = sumWeightLng / sumWeight;
      next = {
        lat: blendToOthers * tLat + (1 - blendToOthers) * current.lat,
        lng: blendToOthers * tLng + (1 - blendToOthers) * current.lng,
      };
    } else {
      next = {
        lat: sumWeightLat / sumWeight,
        lng: sumWeightLng / sumWeight,
      };
    }

    const step = Math.hypot(next.lat - current.lat, next.lng - current.lng);
    current = next;
    if (step <= toleranceDeg) break;
  }

  return current;
}

/** Nudges a river-channel midpoint perpendicularly onto the lower-penalty land bank. */
export function nudgeOutOfRiverChannel(
  point: GeoPoint,
  origins: readonly GeoPoint[],
  city: CityId,
): GeoPoint {
  const proj = closestRiverProjection(point, city);
  if (proj.distanceKm >= RIVER_SAFE_CLEARANCE_KM) {
    return point;
  }

  const segLen = Math.hypot(proj.segDxKm, proj.segDyKm);
  const nx = segLen > 1e-6 ? -proj.segDyKm / segLen : 1;
  const ny = segLen > 1e-6 ? proj.segDxKm / segLen : 0;

  const makeCandidate = (sign: 1 | -1, offsetKm: number): GeoPoint => ({
    lat: proj.closestPoint.lat + (sign * ny * offsetKm) / KM_PER_DEG_LAT,
    lng: proj.closestPoint.lng + (sign * nx * offsetKm) / proj.kmPerDegLng,
  });

  const offsets = [RIVER_NUDGE_OFFSET_KM, 0.85, 1.2];
  const candidates: GeoPoint[] = [];
  for (const sign of [1, -1] as const) {
    let picked = makeCandidate(sign, RIVER_NUDGE_OFFSET_KM);
    for (const offset of offsets) {
      const test = makeCandidate(sign, offset);
      picked = test;
      if (distanceToRiverKm(test, city) >= RIVER_SAFE_CLEARANCE_KM) break;
    }
    candidates.push(picked);
  }

  const scoreCandidate = (cand: GeoPoint) => {
    let penalizedKm = 0;
    let crossings = 0;
    let rawKm = 0;
    for (const origin of origins) {
      const km = haversineKm(origin, cand);
      const crosses = crossesMajorRiver(origin, cand, city);
      rawKm += km;
      crossings += crosses ? 1 : 0;
      penalizedKm += km * 1.28 + (crosses ? RIVER_CROSS_PENALTY_KM : 0);
    }
    return { cand, penalizedKm, crossings, rawKm };
  };

  const scored = candidates.map(scoreCandidate).sort(
    (a, b) => a.penalizedKm - b.penalizedKm || a.crossings - b.crossings || a.rawKm - b.rawKm,
  );
  return scored[0].cand;
}

/** Picks the nearest inner-city district anchor label for the midpoint. */
export function inferZoneLabel(point: GeoPoint, city: CityId): string {
  const anchors = ZONE_ANCHORS[city];
  let best = anchors[0];
  let bestKm = Infinity;
  for (const anchor of anchors) {
    const km = haversineKm(point, anchor);
    if (km < bestKm) {
      bestKm = km;
      best = anchor;
    }
  }
  const cityLabel = city === 'hcmc' ? 'TP.HCM' : 'Hà Nội';
  return `Gần ${best.label} · ${cityLabel}`;
}

/** Builds a quota-free Google Maps Embed URL centered strictly on the computed midpoint. */
export function buildEmbedSearchUrl(center: GeoPoint, searchTerm?: string): string {
  const coords = `${center.lat.toFixed(6)},${center.lng.toFixed(6)}`;
  const trimmed = searchTerm?.trim() ?? '';
  const query = new URLSearchParams({
    q: trimmed ? `${trimmed} near ${coords}` : coords,
    ll: coords,
    z: '15',
    output: 'embed',
  });
  return `https://www.google.com/maps?${query.toString()}`;
}

/** Builds an outbound Google Maps search URL centered strictly on the computed midpoint. */
export function buildMidpointMapsSearchUrl(center: GeoPoint, searchTerm?: string): string {
  const trimmed = searchTerm?.trim() || 'địa điểm';
  return `https://www.google.com/maps/search/${encodeURIComponent(trimmed)}/@${center.lat.toFixed(6)},${center.lng.toFixed(6)},15z`;
}

/** Computes a land-safe Geometric Median midpoint plus river-crossing status and zone label. */
export function computeFairMidpoint(
  origins: readonly OriginPoint[],
  city: CityId,
  searchTerm?: string,
): MidpointCenter {
  const median = computeGeometricMedian(origins);
  const safeCenter = nudgeOutOfRiverChannel(median, origins, city);
  const anyCrossesPair = origins.some((a, idx) =>
    origins.slice(idx + 1).some((b) => crossesMajorRiver(a, b, city)),
  );
  const crosses = anyOriginCrossesRiver(origins, safeCenter, city) || anyCrossesPair;
  return {
    lat: safeCenter.lat,
    lng: safeCenter.lng,
    zoneLabel: inferZoneLabel(safeCenter, city),
    crossesMajorRiver: crosses,
    embedSearchUrl: buildEmbedSearchUrl(safeCenter, searchTerm),
  };
}
