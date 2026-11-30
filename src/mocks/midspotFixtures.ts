import type {
  CityId,
  MidpointCenter,
  MidspotViewState,
  OriginPoint,
  PlaceCategory,
  VenueCandidate,
} from '../contracts/midspot';
import { buildDirectionsMapsUrl, buildPlaceMapsUrl } from '../ui/googleMapsLinks';

export const PLACE_CATEGORIES: readonly PlaceCategory[] = [
  { id: 'cafe', labelVi: 'Cà phê', includedTypes: ['cafe', 'coffee_shop'], defaultQuery: 'cafe' },
  { id: 'restaurant', labelVi: 'Ăn uống', includedTypes: ['restaurant'], defaultQuery: 'nhà hàng' },
  { id: 'tea_dessert', labelVi: 'Trà sữa · Ngọt', includedTypes: ['tea_house', 'dessert_shop'], defaultQuery: 'trà sữa' },
  { id: 'bar', labelVi: 'Bar · Pub', includedTypes: ['bar'], defaultQuery: 'bar pub' },
  { id: 'coworking', labelVi: 'Làm việc · Học', includedTypes: ['coworking_space', 'library'], defaultQuery: 'coworking cafe' },
  { id: 'park', labelVi: 'Công viên', includedTypes: ['park'], defaultQuery: 'công viên' },
  { id: 'entertainment', labelVi: 'Phim · Hát', includedTypes: ['movie_theater', 'karaoke'], defaultQuery: 'rạp phim' },
  { id: 'custom', labelVi: 'Tuỳ chọn', includedTypes: [], defaultQuery: '' },
];

export const CURATED_PRESETS: Record<CityId, readonly OriginPoint[]> = {
  hcmc: [
    { id: 'hcmc-q1', label: 'Chợ Bến Thành (Q1)', districtOrArea: 'Quận 1', lat: 10.7725, lng: 106.6980, source: 'preset' },
    { id: 'hcmc-q3', label: 'Hồ Con Rùa (Q3)', districtOrArea: 'Quận 3', lat: 10.7827, lng: 106.6959, source: 'preset' },
    { id: 'hcmc-thaodien', label: 'Thảo Điền (Thủ Đức)', districtOrArea: 'Thủ Đức', lat: 10.8037, lng: 106.7335, source: 'preset' },
    { id: 'hcmc-q7', label: 'Phú Mỹ Hưng (Q7)', districtOrArea: 'Quận 7', lat: 10.7294, lng: 106.7176, source: 'preset' },
    { id: 'hcmc-hangxanh', label: 'Hàng Xanh (Bình Thạnh)', districtOrArea: 'Bình Thạnh', lat: 10.8015, lng: 106.7115, source: 'preset' },
    { id: 'hcmc-tanbinh', label: 'Sân bay Tân Sơn Nhất', districtOrArea: 'Tân Bình', lat: 10.8185, lng: 106.6588, source: 'preset' },
    { id: 'hcmc-phunhuan', label: 'Phan Xích Long (Phú Nhuận)', districtOrArea: 'Phú Nhuận', lat: 10.7995, lng: 106.6873, source: 'preset' },
    { id: 'hcmc-linhtrung', label: 'Ngã tư Thủ Đức', districtOrArea: 'Thủ Đức', lat: 10.8498, lng: 106.7740, source: 'preset' },
  ],
  hanoi: [
    { id: 'hn-hoankiem', label: 'Hồ Hoàn Kiếm', districtOrArea: 'Hoàn Kiếm', lat: 21.0285, lng: 105.8520, source: 'preset' },
    { id: 'hn-caugiay', label: 'Công viên Cầu Giấy', districtOrArea: 'Cầu Giấy', lat: 21.0294, lng: 105.7905, source: 'preset' },
    { id: 'hn-badinh', label: 'Lăng Bác (Ba Đình)', districtOrArea: 'Ba Đình', lat: 21.0368, lng: 105.8347, source: 'preset' },
    { id: 'hn-tayho', label: 'Phủ Tây Hồ', districtOrArea: 'Tây Hồ', lat: 21.0581, lng: 105.8184, source: 'preset' },
    { id: 'hn-dongda', label: 'Ngã Tư Sở (Đống Đa)', districtOrArea: 'Đống Đa', lat: 21.0033, lng: 105.8202, source: 'preset' },
    { id: 'hn-longbien', label: 'Aeon Mall Long Biên', districtOrArea: 'Long Biên', lat: 21.0268, lng: 105.8988, source: 'preset' },
  ],
};

export const MOCK_ORIGINS_HCMC: readonly OriginPoint[] = [
  CURATED_PRESETS.hcmc[3],
  CURATED_PRESETS.hcmc[2],
  CURATED_PRESETS.hcmc[5],
  CURATED_PRESETS.hcmc[4],
];

export const MOCK_MIDPOINT_HCMC: MidpointCenter = {
  lat: 10.7852,
  lng: 106.6975,
  zoneLabel: 'Giáp ranh Quận 1 · Quận 3 · Bình Thạnh',
  crossesMajorRiver: true,
  embedSearchUrl: 'https://www.google.com/maps?q=cafe+near+10.7852,106.6975&output=embed',
};

export const MOCK_VENUES_HCMC: readonly VenueCandidate[] = [
  {
    placeId: 'mock-place-01',
    name: 'Okia Coffee Roasters — Phạm Ngọc Thạch',
    shortAddress: '42 Phạm Ngọc Thạch, P. Võ Thị Sáu, Q.3',
    lat: 10.7844,
    lng: 106.6952,
    primaryType: 'coffee_shop',
    businessStatus: 'OPERATIONAL',
    googleMapsUri: buildPlaceMapsUrl({
      placeId: 'mock-place-01',
      name: 'Okia Coffee Roasters — Phạm Ngọc Thạch',
      shortAddress: '42 Phạm Ngọc Thạch, P. Võ Thị Sáu, Q.3',
      lat: 10.7844,
      lng: 106.6952,
      googleMapsUri: '',
    }, 'hcmc'),
    directionsUrl: buildDirectionsMapsUrl({
      placeId: 'mock-place-01',
      shortAddress: '42 Phạm Ngọc Thạch, P. Võ Thị Sáu, Q.3',
      lat: 10.7844,
      lng: 106.6952,
    }, 'hcmc'),
    etas: [
      { originId: 'hcmc-q7', originLabel: 'Phú Mỹ Hưng (Q7)', distanceKm: 6.4, durationMinutes: 19, source: 'heuristic' },
      { originId: 'hcmc-thaodien', originLabel: 'Thảo Điền (Thủ Đức)', distanceKm: 5.8, durationMinutes: 17, source: 'heuristic' },
      { originId: 'hcmc-tanbinh', originLabel: 'Sân bay Tân Sơn Nhất', distanceKm: 5.5, durationMinutes: 16, source: 'heuristic' },
      { originId: 'hcmc-hangxanh', originLabel: 'Hàng Xanh (Bình Thạnh)', distanceKm: 3.1, durationMinutes: 10, source: 'heuristic' },
    ],
    maxMinutes: 19,
    spreadMinutes: 9,
    totalMinutes: 62,
  },
  {
    placeId: 'mock-place-02',
    name: 'Mơ Đi Hội — Điện Biên Phủ',
    shortAddress: '145 Điện Biên Phủ, Đa Kao, Q.1',
    lat: 10.7905,
    lng: 106.6992,
    primaryType: 'cafe',
    businessStatus: 'OPERATIONAL',
    googleMapsUri: buildPlaceMapsUrl({
      placeId: 'mock-place-02',
      name: 'Mơ Đi Hội — Điện Biên Phủ',
      shortAddress: '145 Điện Biên Phủ, Đa Kao, Q.1',
      lat: 10.7905,
      lng: 106.6992,
      googleMapsUri: '',
    }, 'hcmc'),
    directionsUrl: buildDirectionsMapsUrl({
      placeId: 'mock-place-02',
      shortAddress: '145 Điện Biên Phủ, Đa Kao, Q.1',
      lat: 10.7905,
      lng: 106.6992,
    }, 'hcmc'),
    etas: [
      { originId: 'hcmc-q7', originLabel: 'Phú Mỹ Hưng (Q7)', distanceKm: 7.1, durationMinutes: 21, source: 'heuristic' },
      { originId: 'hcmc-thaodien', originLabel: 'Thảo Điền (Thủ Đức)', distanceKm: 5.0, durationMinutes: 15, source: 'heuristic' },
      { originId: 'hcmc-tanbinh', originLabel: 'Sân bay Tân Sơn Nhất', distanceKm: 5.7, durationMinutes: 17, source: 'heuristic' },
      { originId: 'hcmc-hangxanh', originLabel: 'Hàng Xanh (Bình Thạnh)', distanceKm: 2.3, durationMinutes: 8, source: 'heuristic' },
    ],
    maxMinutes: 21,
    spreadMinutes: 13,
    totalMinutes: 61,
  },
  {
    placeId: 'mock-place-03',
    name: 'Tiệm Trà & Cà Phê Sân Vườn Tú Xương',
    shortAddress: '28 Tú Xương, Võ Thị Sáu, Q.3',
    lat: 10.7798,
    lng: 106.6889,
    primaryType: 'cafe',
    businessStatus: 'CLOSED_TEMPORARILY',
    googleMapsUri: buildPlaceMapsUrl({
      placeId: 'mock-place-03',
      name: 'Tiệm Trà & Cà Phê Sân Vườn Tú Xương',
      shortAddress: '28 Tú Xương, Võ Thị Sáu, Q.3',
      lat: 10.7798,
      lng: 106.6889,
      googleMapsUri: '',
    }, 'hcmc'),
    directionsUrl: buildDirectionsMapsUrl({
      placeId: 'mock-place-03',
      shortAddress: '28 Tú Xương, Võ Thị Sáu, Q.3',
      lat: 10.7798,
      lng: 106.6889,
    }, 'hcmc'),
    etas: [
      { originId: 'hcmc-q7', originLabel: 'Phú Mỹ Hưng (Q7)', distanceKm: 6.3, durationMinutes: 19, source: 'heuristic' },
      { originId: 'hcmc-thaodien', originLabel: 'Thảo Điền (Thủ Đức)', distanceKm: 6.7, durationMinutes: 22, source: 'heuristic' },
      { originId: 'hcmc-tanbinh', originLabel: 'Sân bay Tân Sơn Nhất', distanceKm: 4.9, durationMinutes: 15, source: 'heuristic' },
      { originId: 'hcmc-hangxanh', originLabel: 'Hàng Xanh (Bình Thạnh)', distanceKm: 3.9, durationMinutes: 12, source: 'heuristic' },
    ],
    maxMinutes: 22,
    spreadMinutes: 10,
    totalMinutes: 68,
  },
];

export type MockScenarioName =
  | 'idle'
  | 'typing'
  | 'loading'
  | 'empty'
  | 'success'
  | 'error'
  | 'quota_fallback';

export function buildMockZaloSummary(venues: readonly VenueCandidate[], zoneLabel: string): string {
  const top = venues.slice(0, 3);
  if (top.length === 0) return '';
  const lines = [`[Midspot] Gợi ý điểm hẹn công bằng (${zoneLabel}):`];
  top.forEach((v, i) => {
    lines.push(`${i + 1}. ${v.name} — xa nhất ${v.maxMinutes} phút (lệch ${v.spreadMinutes}p) | ${v.googleMapsUri}`);
  });
  return lines.join('\n');
}

export function createMockScenario(scenario: MockScenarioName = 'idle'): MidspotViewState {
  const base: MidspotViewState = {
    city: 'hcmc',
    status: 'idle',
    mapMode: 'dynamic',
    origins: [CURATED_PRESETS.hcmc[0], CURATED_PRESETS.hcmc[3]],
    autocompleteQuery: '',
    autocompleteSuggestions: [],
    selectedCategory: 'cafe',
    customQuery: '',
    midpoint: null,
    venues: [],
    selectedVenueId: null,
    exactEtaUsed: false,
    exactEtaReducedFromCount: null,
    isExactEtaLoading: false,
    zaloSummaryText: '',
    mobileSheetExpanded: false,
    error: null,
  };

  switch (scenario) {
    case 'typing':
      return {
        ...base,
        status: 'typing',
        autocompleteQuery: 'Thảo',
        autocompleteSuggestions: [CURATED_PRESETS.hcmc[2], CURATED_PRESETS.hcmc[7]],
      };
    case 'loading':
      return { ...base, status: 'loading', origins: MOCK_ORIGINS_HCMC };
    case 'empty':
      return {
        ...base,
        status: 'empty',
        origins: MOCK_ORIGINS_HCMC,
        midpoint: MOCK_MIDPOINT_HCMC,
        venues: [],
      };
    case 'success':
      return {
        ...base,
        status: 'success',
        origins: MOCK_ORIGINS_HCMC,
        midpoint: MOCK_MIDPOINT_HCMC,
        venues: MOCK_VENUES_HCMC,
        selectedVenueId: MOCK_VENUES_HCMC[0].placeId,
        zaloSummaryText: buildMockZaloSummary(MOCK_VENUES_HCMC, MOCK_MIDPOINT_HCMC.zoneLabel),
      };
    case 'error':
      return {
        ...base,
        status: 'error',
        origins: MOCK_ORIGINS_HCMC,
        error: {
          code: 'RATE_LIMITED',
          messageVi: 'Bạn đã tìm quá 10 lượt trong ngày. Vui lòng thử lại sau hoặc dùng bản đồ Embed.',
          recoverableToEmbed: true,
        },
      };
    case 'quota_fallback':
      return {
        ...base,
        status: 'quota_fallback',
        mapMode: 'embed',
        origins: MOCK_ORIGINS_HCMC,
        midpoint: MOCK_MIDPOINT_HCMC,
        error: {
          code: 'QUOTA_EXCEEDED',
          messageVi: 'Hạn mức miễn phí hôm nay đã hết — đã chuyển sang Google Maps Embed ($0 không giới hạn).',
          recoverableToEmbed: true,
        },
      };
    case 'idle':
    default:
      return base;
  }
}
