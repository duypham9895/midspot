import { LIMITS, type MidspotViewState } from '../contracts/midspot.ts';
import { rankVenuesByFairness } from '../core/fairness.ts';
import { computeFairMidpoint, haversineKm } from '../core/geometry.ts';
import { formatZaloSummary } from '../core/zaloSummary.ts';
import { PLACE_CATEGORIES } from './midspotFixtures.ts';
import { PREVIEW_VENUES_BY_CITY, PREVIEW_VENUE_KEYWORDS } from './previewVenues.ts';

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
  if (selectedCategory === 'custom' && !customQuery.trim()) {
    return {
      ...cleared,
      status: 'error',
      error: {
        code: 'NETWORK_ERROR',
        messageVi: 'Vui lòng nhập từ khoá loại quán trước khi tìm điểm hẹn.',
        recoverableToEmbed: false,
      },
    };
  }

  const customTokens = normalize(customQuery).split(/\s+/).filter(Boolean);
  const searchTerm = selectedCategory === 'custom' ? customQuery.trim() : category?.defaultQuery;
  const midpoint = computeFairMidpoint(origins, city, searchTerm);

  const cityVenues = PREVIEW_VENUES_BY_CITY[city] ?? [];
  const filtered = cityVenues.filter((venue) => {
    if (selectedCategory !== 'custom') {
      return Boolean(category?.includedTypes.includes(venue.primaryType));
    }
    const searchable = normalize(
      `${venue.name} ${venue.shortAddress} ${venue.primaryType.replaceAll('_', ' ')} ${PREVIEW_VENUE_KEYWORDS[venue.placeId] ?? ''}`,
    );
    return customTokens.every((token) => searchable.includes(token));
  });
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
