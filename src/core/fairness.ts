import { LIMITS, type CityId, type EtaEntry, type OriginPoint, type VenueCandidate } from '../contracts/midspot.ts';
import { computeGeometricMedian, crossesMajorRiver, haversineKm, type GeoPoint } from './geometry.ts';

export const ROAD_FACTOR = 1.28;
export const URBAN_SPEED_KMH = 22;
export const RIVER_BRIDGE_PENALTY_MIN = 7;
export const MIN_DURATION_MIN = 3;

/** Estimates urban driving distance and time from an origin to a venue with a river-bridge penalty. */
export function estimateHeuristicEta(origin: OriginPoint, venue: GeoPoint, city: CityId): EtaEntry {
  const straightKm = haversineKm(origin, venue);
  const roadKm = straightKm * ROAD_FACTOR;
  const crosses = crossesMajorRiver(origin, venue, city);
  const baseMinutes = Math.round((roadKm / URBAN_SPEED_KMH) * 60);
  const durationMinutes = Math.max(MIN_DURATION_MIN, baseMinutes) + (crosses ? RIVER_BRIDGE_PENALTY_MIN : 0);

  return {
    originId: origin.id,
    originLabel: origin.label,
    distanceKm: Math.round(roadKm * 10) / 10,
    durationMinutes,
    source: 'heuristic',
  };
}

/** Attaches minimax, spread, and sum ETA fairness metrics to a venue candidate. */
export function attachVenueFairness(venue: VenueCandidate, etas: readonly EtaEntry[]): VenueCandidate {
  if (etas.length === 0) {
    return {
      ...venue,
      etas: [],
      maxMinutes: 0,
      spreadMinutes: 0,
      totalMinutes: 0,
    };
  }
  const times = etas.map((entry) => entry.durationMinutes);
  const maxMinutes = Math.max(...times);
  const minMinutes = Math.min(...times);
  const totalMinutes = times.reduce((sum, minutes) => sum + minutes, 0);

  return {
    ...venue,
    etas,
    maxMinutes,
    spreadMinutes: maxMinutes - minMinutes,
    totalMinutes,
  };
}

/** Ranks venues by minimax ETA, then ETA spread, then total ETA, capped to max search count. */
export function rankVenuesByFairness(
  venues: readonly VenueCandidate[],
  origins: readonly OriginPoint[],
  city: CityId,
  limit: number = LIMITS.MAX_VENUES_PER_SEARCH,
): VenueCandidate[] {
  return venues
    .map((venue) => {
      const etas = origins.map((origin) => estimateHeuristicEta(origin, venue, city));
      return attachVenueFairness(venue, etas);
    })
    .sort(
      (a, b) =>
        a.maxMinutes - b.maxMinutes ||
        a.spreadMinutes - b.spreadMinutes ||
        a.totalMinutes - b.totalMinutes ||
        a.placeId.localeCompare(b.placeId),
    )
    .slice(0, Math.max(0, limit));
}

/** Selects up to `maxCount` boundary origins covering farthest diameter and both river banks. */
export function selectBoundaryOrigins(
  origins: readonly OriginPoint[],
  city: CityId,
  maxCount: number = LIMITS.MAX_EXACT_ETA_ORIGINS,
): { selected: OriginPoint[]; reducedFromCount: number | null } {
  if (origins.length <= maxCount) {
    return { selected: [...origins], reducedFromCount: null };
  }
  if (maxCount <= 0) {
    return { selected: [], reducedFromCount: origins.length };
  }
  if (maxCount === 1) {
    return { selected: [origins[0]], reducedFromCount: origins.length };
  }

  let bestI = 0;
  let bestJ = 1;
  let bestPairKm = -1;
  for (let i = 0; i < origins.length; i += 1) {
    for (let j = i + 1; j < origins.length; j += 1) {
      const km = haversineKm(origins[i], origins[j]);
      if (km > bestPairKm) {
        bestPairKm = km;
        bestI = i;
        bestJ = j;
      }
    }
  }

  const selectedIndices = new Set<number>([bestI, bestJ]);
  const anchor = origins[bestI];
  const hasOppositeBankInSelected = [...selectedIndices].some((idx) =>
    crossesMajorRiver(anchor, origins[idx], city),
  );

  if (!hasOppositeBankInSelected && selectedIndices.size < maxCount) {
    let bestOppIdx = -1;
    let bestOppKm = -1;
    for (let i = 0; i < origins.length; i += 1) {
      if (selectedIndices.has(i)) continue;
      if (!crossesMajorRiver(anchor, origins[i], city)) continue;
      const km = haversineKm(anchor, origins[i]);
      if (km > bestOppKm) {
        bestOppKm = km;
        bestOppIdx = i;
      }
    }
    if (bestOppIdx !== -1) {
      selectedIndices.add(bestOppIdx);
    }
  }

  const center = computeGeometricMedian(origins);
  while (selectedIndices.size < maxCount) {
    let bestIdx = -1;
    let bestMinDist = -1;
    let bestCenterDist = -1;

    for (let i = 0; i < origins.length; i += 1) {
      if (selectedIndices.has(i)) continue;
      let minDist = Infinity;
      for (const sIdx of selectedIndices) {
        const d = haversineKm(origins[i], origins[sIdx]);
        if (d < minDist) minDist = d;
      }
      const centerDist = haversineKm(origins[i], center);
      if (
        minDist > bestMinDist + 1e-9 ||
        (Math.abs(minDist - bestMinDist) <= 1e-9 && centerDist > bestCenterDist)
      ) {
        bestMinDist = minDist;
        bestCenterDist = centerDist;
        bestIdx = i;
      }
    }

    if (bestIdx === -1) break;
    selectedIndices.add(bestIdx);
  }

  const sorted = [...selectedIndices].sort((a, b) => a - b).map((idx) => origins[idx]);
  return { selected: sorted, reducedFromCount: origins.length };
}
