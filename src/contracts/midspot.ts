/**
 * Midspot UI <-> Core Integration Contract (S1 -> S2/S3 Codex Handoff).
 * Codex builds src/ui/* strictly against these types, MIDSPOT_TEST_IDS, and ?mock=1 fixtures.
 * Gemini wires src/core/* and src/adapters/* without modifying presentation aesthetics.
 */

export type CityId = 'hcmc' | 'hanoi';

export type OriginSource = 'preset' | 'maps_url' | 'autocomplete';

export interface OriginPoint {
  id: string;
  label: string;
  districtOrArea?: string;
  lat: number;
  lng: number;
  source: OriginSource;
  placeId?: string;
}

export type PlaceCategoryId =
  | 'cafe'
  | 'restaurant'
  | 'tea_dessert'
  | 'bar'
  | 'coworking'
  | 'park'
  | 'entertainment'
  | 'custom';

export interface PlaceCategory {
  id: PlaceCategoryId;
  labelVi: string;
  includedTypes: readonly string[];
  defaultQuery: string;
}

export type MapMode = 'dynamic' | 'embed';
export type KeyMode = 'shared' | 'byok';
export type TravelModeUsed = 'heuristic' | 'drive_essentials';

export type UiStatus =
  | 'idle'
  | 'typing'
  | 'loading'
  | 'empty'
  | 'success'
  | 'error'
  | 'quota_fallback';

export interface EtaEntry {
  originId: string;
  originLabel: string;
  /** Straight-line or bridge-penalized distance (km) in heuristic mode */
  distanceKm: number;
  /** Estimated minutes (heuristic before explicit click, or Route Matrix DRIVE Essentials after) */
  durationMinutes: number;
  source: TravelModeUsed;
}

export interface VenueCandidate {
  placeId: string;
  name: string;
  shortAddress: string;
  lat: number;
  lng: number;
  primaryType: string;
  businessStatus?: 'OPERATIONAL' | 'CLOSED_TEMPORARILY' | 'CLOSED_PERMANENTLY';
  /** Official Google Maps link from Places Pro (places.googleMapsUri) */
  googleMapsUri: string;
  /** Outbound 1-tap directions URL with destination + destination_place_id */
  directionsUrl: string;
  etas: readonly EtaEntry[];
  maxMinutes: number;
  spreadMinutes: number;
  totalMinutes: number;
  /** Only populated when user explicitly runs BYOK mode with Enterprise fields enabled */
  byokExtras?: {
    rating?: number;
    userRatingCount?: number;
    isOpenNow?: boolean;
  };
}

export interface MidpointCenter {
  lat: number;
  lng: number;
  zoneLabel: string;
  crossesMajorRiver: boolean;
  embedSearchUrl: string;
}

export interface MidspotError {
  code: 'TOO_FEW_ORIGINS' | 'INVALID_URL' | 'TURNSTILE_REQUIRED' | 'RATE_LIMITED' | 'QUOTA_EXCEEDED' | 'NETWORK_ERROR';
  messageVi: string;
  recoverableToEmbed: boolean;
}

export interface MidspotViewState {
  city: CityId;
  status: UiStatus;
  mapMode: MapMode;
  keyMode: KeyMode;
  hasByokKey: boolean;
  origins: readonly OriginPoint[];
  autocompleteQuery: string;
  autocompleteSuggestions: readonly OriginPoint[];
  selectedCategory: PlaceCategoryId;
  customQuery: string;
  midpoint: MidpointCenter | null;
  venues: readonly VenueCandidate[];
  selectedVenueId: string | null;
  exactEtaUsed: boolean;
  exactEtaReducedFromCount: number | null;
  isExactEtaLoading: boolean;
  zaloSummaryText: string;
  mobileSheetExpanded: boolean;
  error: MidspotError | null;
}

export interface MidspotActions {
  onSelectCity: (city: CityId) => void;
  onAddOriginPreset: (presetId: string) => void;
  onPasteMapsUrl: (rawUrl: string) => void;
  onTypeAutocomplete: (query: string) => void;
  onSelectSuggestion: (origin: OriginPoint) => void;
  onRemoveOrigin: (originId: string) => void;
  onSelectCategory: (categoryId: PlaceCategoryId) => void;
  onChangeCustomQuery: (query: string) => void;
  onSearchMidpoint: () => void;
  onCheckExactEta: () => void;
  onSelectVenue: (placeId: string | null) => void;
  onCopyZaloSummary: () => Promise<'clipboard' | 'manual_fallback'>;
  onOpenGoogleMaps: (venue: VenueCandidate, action: 'place' | 'directions', rankIndex: number) => void;
  onSetByokKey: (apiKey: string | null) => void;
  onToggleMobileSheet: (expanded: boolean) => void;
}

export type PulseEventName =
  | 'session_started'
  | 'origins_ready'
  | 'midpoint_searched'
  | 'exact_eta_checked'
  | 'zalo_card_copied'
  | 'gmaps_dir_opened'
  | 'quota_fallback_triggered';

export const MIDSPOT_TEST_IDS = {
  originInput: 'origin-input',
  originChip: 'origin-chip',
  categoryPillPrefix: 'category-pill-',
  findMidpointBtn: 'find-midpoint-btn',
  exactEtaBtn: 'exact-eta-btn',
  mapCanvas: 'map-canvas',
  venueCard: 'venue-card',
  etaBreakdown: 'eta-breakdown',
  copyZaloBtn: 'copy-zalo-btn',
  openGmapsBtn: 'open-gmaps-btn',
  emptyState: 'empty-state',
  errorState: 'error-state',
  quotaFallbackBanner: 'quota-fallback-banner',
  byokToggleBtn: 'byok-toggle-btn',
} as const;

/** Strict $0 Pro-tier FieldMask allowlist on shared key (no Enterprise SKU escalation) */
export const PRO_ALLOWED_PLACE_FIELDS = [
  'places.id',
  'places.displayName',
  'places.formattedAddress',
  'places.location',
  'places.primaryType',
  'places.businessStatus',
  'places.googleMapsUri',
] as const;

export const FORBIDDEN_ENTERPRISE_PLACE_FIELDS = [
  '*',
  'places.rating',
  'places.userRatingCount',
  'places.currentOpeningHours',
  'places.regularOpeningHours',
  'places.priceLevel',
  'places.parkingOptions',
  'places.photos',
  'places.internationalPhoneNumber',
] as const;

export const LIMITS = {
  MIN_ORIGINS: 2,
  MAX_ORIGINS: 10,
  MAX_VENUES_PER_SEARCH: 6,
  MAX_EXACT_ETA_ORIGINS: 5,
  MAX_EXACT_ETA_VENUES: 4,
  MAX_ROUTE_MATRIX_ELEMENTS: 20,
  AUTOCOMPLETE_DEBOUNCE_MS: 400,
  AUTOCOMPLETE_MIN_CHARS: 3,
} as const;
