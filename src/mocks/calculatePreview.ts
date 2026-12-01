import { LIMITS, type MidspotViewState } from '../contracts/midspot.ts';
import { estimateHeuristicEta } from '../core/fairness.ts';
import { buildMidpointMapsSearchUrl, computeFairMidpoint, haversineKm } from '../core/geometry.ts';
import { formatMidpointZaloSummary } from '../core/zaloSummary.ts';
import { PLACE_CATEGORIES } from './midspotFixtures.ts';

export const directDistanceKm = haversineKm;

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

  const searchTerm = selectedCategory === 'custom'
    ? customQuery.trim()
    : (category?.defaultQuery || 'địa điểm');
  const searchLabel = selectedCategory === 'custom'
    ? customQuery.trim()
    : (category?.labelVi || 'Địa điểm');

  const midpoint = computeFairMidpoint(origins, city, searchTerm);
  const etas = origins.map((origin) => estimateHeuristicEta(origin, midpoint, city));
  const mapsSearchUrl = buildMidpointMapsSearchUrl(midpoint, searchTerm);
  const zaloSummaryText = formatMidpointZaloSummary(midpoint, etas, searchLabel, mapsSearchUrl);

  return {
    ...cleared,
    status: 'success',
    midpoint,
    venues: [],
    selectedVenueId: null,
    zaloSummaryText,
  };
}
