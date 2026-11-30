import { LIMITS, type MidspotViewState } from '../contracts/midspot.ts';
import { rankVenuesByFairness } from '../core/fairness.ts';
import { computeFairMidpoint, haversineKm } from '../core/geometry.ts';
import { formatZaloSummary } from '../core/zaloSummary.ts';
import { MOCK_VENUES_HCMC, PLACE_CATEGORIES } from './midspotFixtures.ts';

export const directDistanceKm = haversineKm;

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

  const category = PLACE_CATEGORIES.find(({ id }) => id === selectedCategory);
  const custom = normalize(customQuery);
  const searchTerm = selectedCategory === 'custom' ? customQuery.trim() : category?.defaultQuery;
  const midpoint = computeFairMidpoint(origins, city, searchTerm);

  const filtered = (city === 'hcmc' ? MOCK_VENUES_HCMC : []).filter((venue) =>
    selectedCategory === 'custom'
      ? Boolean(custom && normalize(venue.name).includes(custom))
      : category?.includedTypes.includes(venue.primaryType));
  const venues = rankVenuesByFairness(filtered, origins, city, LIMITS.MAX_VENUES_PER_SEARCH);

  return {
    ...cleared,
    status: venues.length ? 'success' : 'empty',
    midpoint,
    venues,
    selectedVenueId: venues[0]?.placeId ?? null,
    zaloSummaryText: formatZaloSummary(venues, midpoint.zoneLabel, city),
  };
}
