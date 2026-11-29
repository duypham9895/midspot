import { LIMITS, type MidspotViewState, type VenueCandidate } from '../contracts/midspot';
import { buildMockZaloSummary, MOCK_VENUES_HCMC, PLACE_CATEGORIES } from './midspotFixtures';

type Point = { lat: number; lng: number };

export function directDistanceKm(from: Point, to: Point) {
  const radians = Math.PI / 180;
  const dLat = (to.lat - from.lat) * radians;
  const dLng = (to.lng - from.lng) * radians;
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(from.lat * radians) * Math.cos(to.lat * radians) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, a))));
}

function normalize(value: string) {
  return value.trim().toLocaleLowerCase('vi').normalize('NFD').replace(/\p{Diacritic}/gu, '').replaceAll('đ', 'd');
}

export function calculatePreview(state: MidspotViewState): MidspotViewState {
  const cleared = {
    ...state,
    exactEtaUsed: false,
    exactEtaReducedFromCount: null,
    isExactEtaLoading: false,
    selectedVenueId: null,
    zaloSummaryText: '',
    error: null,
  };
  const { origins, city, selectedCategory, customQuery } = state;
  if (origins.length < LIMITS.MIN_ORIGINS) {
    return { ...cleared, status: 'idle', midpoint: null, venues: [] };
  }

  const point = origins.reduce((sum, origin) => ({
    lat: sum.lat + origin.lat / origins.length,
    lng: sum.lng + origin.lng / origins.length,
  }), { lat: 0, lng: 0 });
  const category = PLACE_CATEGORIES.find(({ id }) => id === selectedCategory);
  const custom = normalize(customQuery);
  const searchTerm = selectedCategory === 'custom' ? customQuery.trim() : category?.defaultQuery;
  const coords = `${point.lat.toFixed(6)},${point.lng.toFixed(6)}`;
  const query = new URLSearchParams({
    q: searchTerm ? `${searchTerm} gần ${coords}` : coords,
    output: 'embed',
  });
  const midpoint = {
    ...point,
    zoneLabel: `Tâm ước tính · ${city === 'hcmc' ? 'TP.HCM' : 'Hà Nội'}`,
    crossesMajorRiver: false,
    embedSearchUrl: `https://www.google.com/maps?${query}`,
  };

  const venues = (city === 'hcmc' ? MOCK_VENUES_HCMC : []).filter((venue) =>
    selectedCategory === 'custom'
      ? Boolean(custom && normalize(venue.name).includes(custom))
      : category?.includedTypes.includes(venue.primaryType))
    .map((venue): VenueCandidate => {
      const etas = origins.map((origin) => {
        const km = directDistanceKm(origin, venue);
        return {
          originId: origin.id,
          originLabel: origin.label,
          distanceKm: Math.round(km * 10) / 10,
          // Sample comparison only: convert straight-line distance at a fixed 20 km/h.
          durationMinutes: Math.round(km * 3),
          source: 'heuristic',
        } as const;
      });
      const times = etas.map(({ durationMinutes }) => durationMinutes);
      const maxMinutes = Math.max(...times);
      return { ...venue, etas, maxMinutes, spreadMinutes: maxMinutes - Math.min(...times),
        totalMinutes: times.reduce((sum, duration) => sum + duration, 0) };
    })
    .sort((a, b) => a.maxMinutes - b.maxMinutes || a.spreadMinutes - b.spreadMinutes || a.totalMinutes - b.totalMinutes);

  return {
    ...cleared,
    status: venues.length ? 'success' : 'empty',
    midpoint,
    venues,
    selectedVenueId: venues[0]?.placeId ?? null,
    zaloSummaryText: buildMockZaloSummary(venues, midpoint.zoneLabel),
  };
}
