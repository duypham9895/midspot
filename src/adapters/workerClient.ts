import type {
  CityId,
  MidspotError,
  OriginPoint,
  PlaceCategoryId,
  TravelModeUsed,
  VenueCandidate,
} from '../contracts/midspot.ts';
import { clampRouteMatrixBudget } from '../core/fieldMaskGuard.ts';
import type { GeoPoint } from '../core/geometry.ts';

export interface RemoteAutocompleteSuggestion {
  placeId: string;
  label: string;
  secondaryText: string;
}

export type RoadRouteVehicle = 'motorcycle' | 'car';

export interface RoadRouteItem {
  id: string;
  metrics: {
    distanceMeters: number;
    durationMillis: number;
    coordinates: [number, number][];
  } | null;
}

export interface ExactEtaMatrixEntry {
  originId: string;
  placeId: string;
  distanceKm: number;
  durationMinutes: number;
  source: TravelModeUsed;
}

export type WorkerCallResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: MidspotError; fallbackToEmbed: boolean };

interface WorkerErrorPayload {
  error?: Partial<MidspotError>;
  fallbackToEmbed?: boolean;
  reason?: string;
}

function mapFailureResponse(status: number, body: WorkerErrorPayload | null): WorkerCallResult<never> {
  if (status === 403) {
    return {
      ok: false,
      fallbackToEmbed: Boolean(body?.fallbackToEmbed ?? true),
      error: {
        code: 'TURNSTILE_REQUIRED',
        messageVi:
          body?.error?.messageVi ?? 'Cần xác thực Turnstile trước khi tìm kiếm.',
        recoverableToEmbed: true,
      },
    };
  }

  if (status === 429) {
    const isRateLimited = body?.error?.code === 'RATE_LIMITED' || body?.reason === 'worker_ip_cap';
    return {
      ok: false,
      fallbackToEmbed: Boolean(body?.fallbackToEmbed ?? true),
      error: {
        code: isRateLimited ? 'RATE_LIMITED' : 'QUOTA_EXCEEDED',
        messageVi:
          body?.error?.messageVi ??
          (isRateLimited
            ? 'Bạn đã tìm quá 10 lượt trong ngày. Hãy chuyển sang Google Maps Embed miễn phí.'
            : 'Hạn mức miễn phí hôm nay đã hết — đã chuyển sang Google Maps Embed ($0 không giới hạn).'),
        recoverableToEmbed: true,
      },
    };
  }

  return {
    ok: false,
    fallbackToEmbed: Boolean(body?.fallbackToEmbed ?? status >= 500),
    error: {
      code: body?.error?.code ?? 'NETWORK_ERROR',
      messageVi:
        body?.error?.messageVi ??
        'Không kết nối được dịch vụ lúc này. Bạn có thể chuyển sang Google Maps Embed miễn phí.',
      recoverableToEmbed: body?.error?.recoverableToEmbed ?? status >= 500,
    },
  };
}

/** Creates a typed HTTP adapter for the Midspot Cloudflare Worker proxy. */
export function createWorkerClient(options?: {
  baseUrl?: string;
  fetchFn?: typeof fetch;
}) {
  const baseUrl = (options?.baseUrl ?? '').replace(/\/$/, '');
  const fetchFn = options?.fetchFn ?? fetch;

  async function postJson<T>(path: string, payload: unknown): Promise<WorkerCallResult<T>> {
    let response: Response;
    try {
      response = await fetchFn(`${baseUrl}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch {
      return {
        ok: false,
        fallbackToEmbed: true,
        error: {
          code: 'NETWORK_ERROR',
          messageVi: 'Mất kết nối mạng. Có thể dùng Google Maps Embed ($0) quanh điểm giữa.',
          recoverableToEmbed: true,
        },
      };
    }

    let parsed: unknown = null;
    try {
      parsed = await response.json();
    } catch {
      parsed = null;
    }

    if (!response.ok) {
      return mapFailureResponse(response.status, parsed as WorkerErrorPayload | null);
    }

    return { ok: true, data: parsed as T };
  }

  return {
    autocomplete(params: { input: string; city: CityId; sessionToken: string }) {
      return postJson<{ suggestions: RemoteAutocompleteSuggestion[] }>('/api/autocomplete', params);
    },

    resolvePlacePoint(params: { placeId: string; sessionToken: string }) {
      return postJson<{ origin: OriginPoint }>('/api/place-point', params);
    },

    resolveShortMapsUrl(url: string) {
      return postJson<{ origin: OriginPoint; resolvedUrl: string }>('/api/resolve-short-url', { url });
    },

    fetchRoadRoutes(params: {
      origins: readonly { id: string; lat: number; lng: number }[];
      destination: { lat: number; lng: number };
      vehicle: RoadRouteVehicle;
    }) {
      return postJson<{ vehicle: RoadRouteVehicle; results: RoadRouteItem[] }>('/api/road-routes', params);
    },

    searchVenues(params: {
      city: CityId;
      midpoint: GeoPoint;
      categoryId: PlaceCategoryId;
      includedTypes: readonly string[];
      customQuery: string;
      turnstileToken: string;
    }) {
      return postJson<{ venues: VenueCandidate[]; fieldMask: string }>('/api/search', params);
    },

    fetchExactEta(params: {
      city: CityId;
      origins: readonly OriginPoint[];
      venues: readonly VenueCandidate[];
      turnstileToken: string;
    }) {
      const budget = clampRouteMatrixBudget(params.origins, params.venues, params.city);
      return postJson<{
        entries: ExactEtaMatrixEntry[];
        reducedFromCount: number | null;
        elementCount: number;
        originIdsUsed: string[];
      }>('/api/exact-eta', {
        city: params.city,
        origins: budget.origins,
        venues: budget.venues,
        turnstileToken: params.turnstileToken,
      });
    },
  };
}
