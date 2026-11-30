import {
  LIMITS,
  PRO_ALLOWED_PLACE_FIELDS,
  type CityId,
  type MidspotError,
  type OriginPoint,
  type PlaceCategoryId,
  type VenueCandidate,
} from '../src/contracts/midspot.ts';
import { assertProFieldMask, clampRouteMatrixBudget } from '../src/core/fieldMaskGuard.ts';
import { buildDirectionsMapsUrl, buildPlaceMapsUrl } from '../src/core/googleMapsLinks.ts';
import type { WorkerEnv } from './types.ts';

const CITY_CENTERS: Record<CityId, { latitude: number; longitude: number }> = {
  hcmc: { latitude: 10.7756, longitude: 106.7019 },
  hanoi: { latitude: 21.0285, longitude: 105.8542 },
};

const VALID_PLACE_ID_RE = /^[A-Za-z0-9_-]{8,128}$/;
const PLACE_POINT_FIELD_MASK = 'id,displayName,location';

interface GooglePlaceRaw {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  primaryType?: string;
  businessStatus?: 'OPERATIONAL' | 'CLOSED_TEMPORARILY' | 'CLOSED_PERMANENTLY';
  googleMapsUri?: string;
}

interface AutocompleteSuggestionRaw {
  placePrediction?: {
    placeId?: string;
    text?: { text?: string };
    structuredFormat?: {
      mainText?: { text?: string };
      secondaryText?: { text?: string };
    };
  };
}

interface RouteMatrixElementRaw {
  originIndex?: number;
  destinationIndex?: number;
  duration?: string;
  distanceMeters?: number;
  condition?: string;
  status?: { code?: number };
}

export function jsonNoStore(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export function isGoogleQuotaError(status: number, bodyText: string): boolean {
  return (
    status === 429 ||
    /RESOURCE_EXHAUSTED|OVER_QUERY_LIMIT|RATE_LIMIT_EXCEEDED/i.test(bodyText)
  );
}

export function quotaFallbackResponse(reason: 'google_qpd' | 'worker_ip_cap'): Response {
  const error: MidspotError =
    reason === 'worker_ip_cap'
      ? {
          code: 'RATE_LIMITED',
          messageVi: 'Bạn đã dùng hết 10 lượt tìm trong ngày. Hãy dùng Google Maps Embed miễn phí.',
          recoverableToEmbed: true,
        }
      : {
          code: 'QUOTA_EXCEEDED',
          messageVi: 'Hạn mức miễn phí hôm nay đã hết — đã chuyển sang Google Maps Embed ($0 không giới hạn).',
          recoverableToEmbed: true,
        };
  return jsonNoStore({ error, fallbackToEmbed: true, reason }, 429);
}

function isCityId(value: unknown): value is CityId {
  return value === 'hcmc' || value === 'hanoi';
}

function isFiniteCoord(lat: unknown, lng: unknown): lat is number {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180
  );
}

async function safeReadJson<T>(res: Response): Promise<T | null> {
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

function normalizeBusinessStatus(
  status: unknown,
): VenueCandidate['businessStatus'] {
  if (
    status === 'OPERATIONAL' ||
    status === 'CLOSED_TEMPORARILY' ||
    status === 'CLOSED_PERMANENTLY'
  ) {
    return status;
  }
  return undefined;
}

function requireServerApiKey(env: WorkerEnv): string | Response {
  const key = env.GOOGLE_MAPS_SERVER_KEY?.trim();
  if (!key) {
    const error: MidspotError = {
      code: 'QUOTA_EXCEEDED',
      messageVi: 'Máy chủ chưa kích hoạt key Google Maps — đang dùng Google Maps Embed miễn phí.',
      recoverableToEmbed: true,
    };
    return jsonNoStore({ error, fallbackToEmbed: true, reason: 'missing_server_key' }, 503);
  }
  return key;
}

/** Proxies Google Places Autocomplete (New) preserving sessionToken billing bundle. */
export async function handleAutocomplete(
  body: Record<string, unknown>,
  env: WorkerEnv,
  fetchFn: typeof fetch = fetch,
): Promise<Response> {
  const input = typeof body.input === 'string' ? body.input.trim() : '';
  const sessionToken = typeof body.sessionToken === 'string' ? body.sessionToken.trim() : '';
  const city = body.city;

  if (input.length < LIMITS.AUTOCOMPLETE_MIN_CHARS || !sessionToken || !isCityId(city)) {
    return jsonNoStore(
      {
        error: {
          code: 'NETWORK_ERROR',
          messageVi: 'Từ khoá autocomplete cần tối thiểu 3 ký tự và sessionToken hợp lệ.',
          recoverableToEmbed: false,
        } satisfies MidspotError,
      },
      400,
    );
  }

  const keyOrRes = requireServerApiKey(env);
  if (keyOrRes instanceof Response) return keyOrRes;

  let upstream: Response;
  try {
    upstream = await fetchFn('https://places.googleapis.com/v1/places:autocomplete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': keyOrRes,
      },
      signal: AbortSignal.timeout(8_000),
      body: JSON.stringify({
        input,
        sessionToken,
        languageCode: 'vi',
        regionCode: 'VN',
        includedRegionCodes: ['VN'],
        locationBias: {
          circle: {
            center: CITY_CENTERS[city],
            radius: 25_000,
          },
        },
      }),
    });
  } catch {
    return jsonNoStore(
      {
        error: {
          code: 'NETWORK_ERROR',
          messageVi: 'Không kết nối được gợi ý địa điểm Google.',
          recoverableToEmbed: false,
        } satisfies MidspotError,
      },
      502,
    );
  }

  if (!upstream.ok) {
    const errText = await upstream.text();
    if (isGoogleQuotaError(upstream.status, errText)) {
      return quotaFallbackResponse('google_qpd');
    }
    return jsonNoStore(
      {
        error: {
          code: 'NETWORK_ERROR',
          messageVi: 'Không tải được gợi ý địa điểm lúc này.',
          recoverableToEmbed: false,
        } satisfies MidspotError,
      },
      502,
    );
  }

  const data = await safeReadJson<{ suggestions?: AutocompleteSuggestionRaw[] }>(upstream);
  if (!data) {
    return jsonNoStore(
      {
        error: {
          code: 'NETWORK_ERROR',
          messageVi: 'Phản hồi gợi ý địa điểm không hợp lệ.',
          recoverableToEmbed: false,
        } satisfies MidspotError,
      },
      502,
    );
  }
  const suggestions = (data.suggestions ?? [])
    .map((item) => {
      const pred = item.placePrediction;
      const placeId = pred?.placeId?.trim() ?? '';
      const label =
        pred?.structuredFormat?.mainText?.text?.trim() ||
        pred?.text?.text?.trim() ||
        '';
      const secondaryText = pred?.structuredFormat?.secondaryText?.text?.trim() ?? '';
      if (!placeId || !label) return null;
      return { placeId, label, secondaryText };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .slice(0, 6);

  return jsonNoStore({ suggestions });
}

/** Resolves coordinates of a chosen autocomplete placeId using Essentials-only fields. */
export async function handlePlacePoint(
  body: Record<string, unknown>,
  env: WorkerEnv,
  fetchFn: typeof fetch = fetch,
): Promise<Response> {
  const placeId = typeof body.placeId === 'string' ? body.placeId.trim() : '';
  const sessionToken = typeof body.sessionToken === 'string' ? body.sessionToken.trim() : '';

  if (!VALID_PLACE_ID_RE.test(placeId) || !sessionToken) {
    return jsonNoStore(
      {
        error: {
          code: 'NETWORK_ERROR',
          messageVi: 'Mã địa điểm hoặc sessionToken không hợp lệ.',
          recoverableToEmbed: false,
        } satisfies MidspotError,
      },
      400,
    );
  }

  const keyOrRes = requireServerApiKey(env);
  if (keyOrRes instanceof Response) return keyOrRes;

  const url = new URL(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`);
  url.searchParams.set('sessionToken', sessionToken);
  url.searchParams.set('languageCode', 'vi');

  let upstream: Response;
  try {
    upstream = await fetchFn(url.toString(), {
      method: 'GET',
      headers: {
        'X-Goog-Api-Key': keyOrRes,
        'X-Goog-FieldMask': PLACE_POINT_FIELD_MASK,
      },
      signal: AbortSignal.timeout(8_000),
    });
  } catch {
    return jsonNoStore(
      {
        error: {
          code: 'NETWORK_ERROR',
          messageVi: 'Không lấy được toạ độ địa điểm đã chọn.',
          recoverableToEmbed: false,
        } satisfies MidspotError,
      },
      502,
    );
  }

  if (!upstream.ok) {
    const errText = await upstream.text();
    if (isGoogleQuotaError(upstream.status, errText)) {
      return quotaFallbackResponse('google_qpd');
    }
    return jsonNoStore(
      {
        error: {
          code: 'NETWORK_ERROR',
          messageVi: 'Không lấy được toạ độ địa điểm đã chọn.',
          recoverableToEmbed: false,
        } satisfies MidspotError,
      },
      502,
    );
  }

  const raw = await safeReadJson<GooglePlaceRaw>(upstream);
  if (!raw) {
    return jsonNoStore(
      {
        error: {
          code: 'NETWORK_ERROR',
          messageVi: 'Phản hồi toạ độ địa điểm không hợp lệ.',
          recoverableToEmbed: false,
        } satisfies MidspotError,
      },
      502,
    );
  }
  const lat = raw.location?.latitude;
  const lng = raw.location?.longitude;
  if (!isFiniteCoord(lat, lng) || typeof lng !== 'number') {
    return jsonNoStore(
      {
        error: {
          code: 'NETWORK_ERROR',
          messageVi: 'Địa điểm chưa có toạ độ hợp lệ.',
          recoverableToEmbed: false,
        } satisfies MidspotError,
      },
      502,
    );
  }

  const origin: OriginPoint = {
    id: `place-${raw.id ?? placeId}`,
    label: raw.displayName?.text?.trim() || 'Mốc đã chọn',
    lat,
    lng,
    source: 'autocomplete',
    placeId: raw.id ?? placeId,
  };

  return jsonNoStore({ origin });
}

/** Searches venues around midpoint via Places API (New) locked strictly to $0 Pro-tier FieldMask. */
export async function handlePlacesSearch(
  body: Record<string, unknown>,
  env: WorkerEnv,
  fetchFn: typeof fetch = fetch,
): Promise<Response> {
  const city = body.city;
  const midpoint = body.midpoint as { lat?: unknown; lng?: unknown } | undefined;
  const categoryId = typeof body.categoryId === 'string' ? (body.categoryId as PlaceCategoryId) : null;
  const includedTypes = Array.isArray(body.includedTypes)
    ? body.includedTypes.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
    : [];
  const customQuery = typeof body.customQuery === 'string' ? body.customQuery.trim() : '';

  if (
    !isCityId(city) ||
    !midpoint ||
    !isFiniteCoord(midpoint.lat, midpoint.lng) ||
    typeof midpoint.lng !== 'number' ||
    !categoryId ||
    (categoryId === 'custom' ? !customQuery : includedTypes.length === 0)
  ) {
    return jsonNoStore(
      {
        error: {
          code: 'NETWORK_ERROR',
          messageVi: 'Thiếu vùng trung tâm hoặc loại quán hợp lệ để tìm kiếm.',
          recoverableToEmbed: true,
        } satisfies MidspotError,
        fallbackToEmbed: true,
      },
      400,
    );
  }

  const keyOrRes = requireServerApiKey(env);
  if (keyOrRes instanceof Response) return keyOrRes;

  const fieldMask = assertProFieldMask(PRO_ALLOWED_PLACE_FIELDS);
  const circle = {
    center: { latitude: midpoint.lat, longitude: midpoint.lng },
    radius: 2500,
  };

  const isCustom = categoryId === 'custom';
  const endpoint = isCustom
    ? 'https://places.googleapis.com/v1/places:searchText'
    : 'https://places.googleapis.com/v1/places:searchNearby';
  const requestBody = isCustom
    ? {
        textQuery: customQuery,
        languageCode: 'vi',
        regionCode: 'VN',
        maxResultCount: LIMITS.MAX_VENUES_PER_SEARCH,
        locationBias: { circle },
      }
    : {
        includedTypes,
        languageCode: 'vi',
        regionCode: 'VN',
        maxResultCount: LIMITS.MAX_VENUES_PER_SEARCH,
        locationRestriction: { circle },
      };

  let upstream: Response;
  try {
    upstream = await fetchFn(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': keyOrRes,
        'X-Goog-FieldMask': fieldMask,
      },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify(requestBody),
    });
  } catch {
    return jsonNoStore(
      {
        error: {
          code: 'NETWORK_ERROR',
          messageVi: 'Không kết nối được máy chủ Google Places. Bạn có thể chuyển sang Google Maps Embed.',
          recoverableToEmbed: true,
        } satisfies MidspotError,
        fallbackToEmbed: true,
      },
      502,
    );
  }

  if (!upstream.ok) {
    const errText = await upstream.text();
    if (isGoogleQuotaError(upstream.status, errText)) {
      return quotaFallbackResponse('google_qpd');
    }
    return jsonNoStore(
      {
        error: {
          code: 'NETWORK_ERROR',
          messageVi: 'Tìm quán gặp sự cố tạm thời. Có thể mở Google Maps Embed miễn phí.',
          recoverableToEmbed: true,
        } satisfies MidspotError,
        fallbackToEmbed: true,
      },
      502,
    );
  }

  const data = await safeReadJson<{ places?: GooglePlaceRaw[] }>(upstream);
  if (!data) {
    return jsonNoStore(
      {
        error: {
          code: 'NETWORK_ERROR',
          messageVi: 'Phản hồi danh sách quán không hợp lệ. Có thể mở Google Maps Embed miễn phí.',
          recoverableToEmbed: true,
        } satisfies MidspotError,
        fallbackToEmbed: true,
      },
      502,
    );
  }
  const venues: VenueCandidate[] = (data.places ?? [])
    .filter((p) => p.businessStatus !== 'CLOSED_PERMANENTLY')
    .map((p): VenueCandidate | null => {
      const placeId = p.id?.trim() ?? '';
      const name = p.displayName?.text?.trim() ?? '';
      const shortAddress = p.formattedAddress?.trim() ?? '';
      const lat = p.location?.latitude;
      const lng = p.location?.longitude;
      if (!placeId || !name || !isFiniteCoord(lat, lng) || typeof lng !== 'number') {
        return null;
      }

      const candidateBase = {
        placeId,
        name,
        shortAddress,
        lat,
        lng,
        googleMapsUri: p.googleMapsUri ?? '',
      };

      return {
        placeId,
        name,
        shortAddress,
        lat,
        lng,
        primaryType: p.primaryType?.trim() || includedTypes[0] || 'point_of_interest',
        businessStatus: normalizeBusinessStatus(p.businessStatus),
        googleMapsUri: buildPlaceMapsUrl(candidateBase, city),
        directionsUrl: buildDirectionsMapsUrl(candidateBase, city),
        etas: [],
        maxMinutes: 0,
        spreadMinutes: 0,
        totalMinutes: 0,
      };
    })
    .filter((v): v is VenueCandidate => v !== null)
    .slice(0, LIMITS.MAX_VENUES_PER_SEARCH);

  return jsonNoStore({ venues, fieldMask });
}

function parseDurationMinutes(rawDuration: string | undefined): number | null {
  if (!rawDuration) return null;
  const match = rawDuration.trim().match(/^(\d+(?:\.\d+)?)s$/);
  if (!match) return null;
  return Math.max(1, Math.round(Number(match[1]) / 60));
}

/** Computes clamped DRIVE TRAFFIC_UNAWARE Route Matrix ETAs (<= 5 boundary origins x <= 4 venues). */
export async function handleExactEta(
  body: Record<string, unknown>,
  env: WorkerEnv,
  fetchFn: typeof fetch = fetch,
): Promise<Response> {
  const city = body.city;
  const rawOrigins = Array.isArray(body.origins) ? body.origins : [];
  const rawVenues = Array.isArray(body.venues) ? body.venues : [];
  const isValidOrigin = (o: unknown): o is OriginPoint =>
    Boolean(o && typeof o === 'object') &&
    typeof (o as OriginPoint).id === 'string' &&
    (o as OriginPoint).id.trim().length > 0 &&
    isFiniteCoord((o as OriginPoint).lat, (o as OriginPoint).lng);
  const isValidVenue = (v: unknown): v is VenueCandidate =>
    Boolean(v && typeof v === 'object') &&
    typeof (v as VenueCandidate).placeId === 'string' &&
    (v as VenueCandidate).placeId.trim().length > 0 &&
    isFiniteCoord((v as VenueCandidate).lat, (v as VenueCandidate).lng);

  if (
    !isCityId(city) ||
    rawOrigins.length < LIMITS.MIN_ORIGINS ||
    rawVenues.length === 0 ||
    !rawOrigins.every(isValidOrigin) ||
    !rawVenues.every(isValidVenue)
  ) {
    return jsonNoStore(
      {
        error: {
          code: 'TOO_FEW_ORIGINS',
          messageVi: 'Cần tối thiểu 2 mốc xuất phát và 1 địa điểm hợp lệ để đo ETA chính xác.',
          recoverableToEmbed: false,
        } satisfies MidspotError,
      },
      400,
    );
  }

  const origins = rawOrigins;
  const venues = rawVenues;

  const keyOrRes = requireServerApiKey(env);
  if (keyOrRes instanceof Response) return keyOrRes;

  const budget = clampRouteMatrixBudget(origins, venues, city);
  const toWaypoint = (pt: { lat: number; lng: number }) => ({
    waypoint: {
      location: {
        latLng: { latitude: pt.lat, longitude: pt.lng },
      },
    },
  });

  let upstream: Response;
  try {
    upstream = await fetchFn('https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': keyOrRes,
        'X-Goog-FieldMask': 'originIndex,destinationIndex,duration,distanceMeters,status,condition',
      },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        origins: budget.origins.map(toWaypoint),
        destinations: budget.venues.map(toWaypoint),
        travelMode: budget.travelMode,
        routingPreference: budget.routingPreference,
      }),
    });
  } catch {
    return jsonNoStore(
      {
        error: {
          code: 'NETWORK_ERROR',
          messageVi: 'Không thể đo ETA đường bộ lúc này; tạm giữ khoảng cách ước lượng.',
          recoverableToEmbed: true,
        } satisfies MidspotError,
        fallbackToEmbed: true,
      },
      502,
    );
  }

  if (!upstream.ok) {
    const errText = await upstream.text();
    if (isGoogleQuotaError(upstream.status, errText)) {
      return quotaFallbackResponse('google_qpd');
    }
    return jsonNoStore(
      {
        error: {
          code: 'NETWORK_ERROR',
          messageVi: 'Đo ETA đường bộ gặp lỗi tạm thời.',
          recoverableToEmbed: true,
        } satisfies MidspotError,
        fallbackToEmbed: true,
      },
      502,
    );
  }

  const rawElements = await safeReadJson<RouteMatrixElementRaw[]>(upstream);
  if (!rawElements) {
    return jsonNoStore(
      {
        error: {
          code: 'NETWORK_ERROR',
          messageVi: 'Phản hồi Route Matrix không hợp lệ.',
          recoverableToEmbed: true,
        } satisfies MidspotError,
        fallbackToEmbed: true,
      },
      502,
    );
  }
  const entries = (Array.isArray(rawElements) ? rawElements : [])
    .map((el) => {
      const origin = typeof el.originIndex === 'number' ? budget.origins[el.originIndex] : undefined;
      const venue = typeof el.destinationIndex === 'number' ? budget.venues[el.destinationIndex] : undefined;
      if (!origin || !venue) return null;
      if (el.condition && el.condition !== 'ROUTE_EXISTS') return null;

      const durationMinutes = parseDurationMinutes(el.duration);
      if (durationMinutes === null) return null;

      const distanceKm =
        typeof el.distanceMeters === 'number' && Number.isFinite(el.distanceMeters)
          ? Math.round((el.distanceMeters / 1000) * 10) / 10
          : 0;

      return {
        originId: origin.id,
        placeId: venue.placeId,
        distanceKm,
        durationMinutes,
        source: 'drive_essentials' as const,
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  return jsonNoStore({
    entries,
    reducedFromCount: budget.reducedFromCount,
    elementCount: budget.elementCount,
    originIdsUsed: budget.origins.map((o) => o.id),
  });
}
