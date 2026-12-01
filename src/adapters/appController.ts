import {
  LIMITS,
  type CityId,
  type MidspotActions,
  type MidspotError,
  type MidspotViewState,
  type OriginPoint,
  type PlaceCategoryId,
  type PulseEventName,
  type VenueCandidate,
} from '../contracts/midspot.ts';
import { attachVenueFairness, rankVenuesByFairness } from '../core/fairness.ts';
import { computeFairMidpoint } from '../core/geometry.ts';
import { isShortGoogleMapsUrl, parseGoogleMapsOriginUrl } from '../core/urlParser.ts';
import { formatZaloSummary } from '../core/zaloSummary.ts';
import { CURATED_PRESETS, PLACE_CATEGORIES } from '../mocks/midspotFixtures.ts';
import type { AutocompleteCombinedResults } from './autocompleteAdapter.ts';
import type { TurnstileClient } from './turnstileClient.ts';
import type { ExactEtaMatrixEntry, WorkerCallResult } from './workerClient.ts';

/** Determines whether the app runs in local preview/mock mode vs live Worker proxy mode. */
export function isPreviewMockMode(
  search: string,
  env: { apiMode?: string; turnstileSiteKey?: string },
): boolean {
  const params = new URLSearchParams(search);
  if (params.get('mock') === '1' || params.has('state')) {
    return true;
  }
  return env.apiMode?.trim() !== 'live' && !env.turnstileSiteKey?.trim();
}

/** Maps viewport width into anonymous tracking size buckets. */
export function detectViewportTier(width: number): 'sm' | 'md' | 'lg' {
  if (width < 640) return 'sm';
  if (width < 1024) return 'md';
  return 'lg';
}

/** Merges Route Matrix DRIVE ETAs onto matched venues and ranks measured picks ahead of tail picks. */
export function mergeExactEtaIntoVenues(
  venues: readonly VenueCandidate[],
  entries: readonly ExactEtaMatrixEntry[],
  origins: readonly OriginPoint[],
): VenueCandidate[] {
  const originLabels = new Map(origins.map((origin) => [origin.id, origin.label]));
  const entriesByPlace = new Map<string, Map<string, ExactEtaMatrixEntry>>();
  for (const entry of entries) {
    let byOrigin = entriesByPlace.get(entry.placeId);
    if (!byOrigin) {
      byOrigin = new Map();
      entriesByPlace.set(entry.placeId, byOrigin);
    }
    byOrigin.set(entry.originId, entry);
  }

  const measuredPlaceIds = new Set<string>();
  const updated = venues.map((venue) => {
    const byOrigin = entriesByPlace.get(venue.placeId);
    if (!byOrigin || byOrigin.size === 0) return venue;

    measuredPlaceIds.add(venue.placeId);
    const seenOriginIds = new Set<string>();
    const mergedEtas = venue.etas.map((existing) => {
      seenOriginIds.add(existing.originId);
      const exact = byOrigin.get(existing.originId);
      if (!exact) return existing;
      return {
        originId: exact.originId,
        originLabel: existing.originLabel || originLabels.get(exact.originId) || exact.originId,
        distanceKm: exact.distanceKm,
        durationMinutes: exact.durationMinutes,
        source: exact.source,
      };
    });

    for (const [originId, exact] of byOrigin) {
      if (seenOriginIds.has(originId)) continue;
      mergedEtas.push({
        originId: exact.originId,
        originLabel: originLabels.get(exact.originId) ?? exact.originId,
        distanceKm: exact.distanceKm,
        durationMinutes: exact.durationMinutes,
        source: exact.source,
      });
    }

    return attachVenueFairness(venue, mergedEtas);
  });

  return updated.sort((a, b) => {
    const aMeasured = measuredPlaceIds.has(a.placeId) ? 0 : 1;
    const bMeasured = measuredPlaceIds.has(b.placeId) ? 0 : 1;
    return (
      aMeasured - bMeasured ||
      a.maxMinutes - b.maxMinutes ||
      a.spreadMinutes - b.spreadMinutes ||
      a.totalMinutes - b.totalMinutes ||
      a.placeId.localeCompare(b.placeId)
    );
  });
}

function getSearchTerm(categoryId: PlaceCategoryId, customQuery: string): string {
  if (categoryId === 'custom') return customQuery.trim();
  return PLACE_CATEGORIES.find((c) => c.id === categoryId)?.defaultQuery ?? 'cafe';
}

function getIncludedTypes(categoryId: PlaceCategoryId): readonly string[] {
  return PLACE_CATEGORIES.find((c) => c.id === categoryId)?.includedTypes ?? [];
}

function toQuotaOrErrorState(
  prev: MidspotViewState,
  error: MidspotError,
  fallbackToEmbed: boolean,
): MidspotViewState {
  const isQuotaOrCap =
    error.code === 'QUOTA_EXCEEDED' || error.code === 'RATE_LIMITED';
  if (isQuotaOrCap && fallbackToEmbed) {
    return {
      ...prev,
      status: 'quota_fallback',
      mapMode: 'embed',
      isExactEtaLoading: false,
      error,
    };
  }
  return {
    ...prev,
    status: 'error',
    isExactEtaLoading: false,
    error,
  };
}

export interface LiveControllerDeps {
  getState: () => MidspotViewState;
  setState: (updater: (prev: MidspotViewState) => MidspotViewState) => void;
  workerClient: {
    searchVenues(params: {
      city: CityId;
      midpoint: { lat: number; lng: number };
      categoryId: PlaceCategoryId;
      includedTypes: readonly string[];
      customQuery: string;
      turnstileToken: string;
    }): Promise<WorkerCallResult<{ venues: VenueCandidate[]; fieldMask: string }>>;
    fetchExactEta(params: {
      city: CityId;
      origins: readonly OriginPoint[];
      venues: readonly VenueCandidate[];
      turnstileToken: string;
    }): Promise<
      WorkerCallResult<{
        entries: ExactEtaMatrixEntry[];
        reducedFromCount: number | null;
        elementCount: number;
        originIdsUsed: string[];
      }>
    >;
    resolveShortMapsUrl?(
      url: string,
    ): Promise<WorkerCallResult<{ origin: OriginPoint; resolvedUrl: string }>>;
  };
  autocompleteController: {
    search(
      rawQuery: string,
      onUpdate: (results: AutocompleteCombinedResults) => void,
    ): void;
    selectRemoteSuggestion(
      placeId: string,
    ): Promise<WorkerCallResult<{ origin: OriginPoint }>>;
  };
  turnstileClient: TurnstileClient;
  pulseTracker: {
    track(name: PulseEventName, props?: Record<string, unknown>): void;
  };
  clipboardWrite?: (text: string) => Promise<void>;
}

/** Builds live MidspotActions backed by src/core/*, Cloudflare Worker proxy, Turnstile, and Pulse. */
export function createLiveHandlers(deps: LiveControllerDeps): MidspotActions {
  let originsReadyTracked = false;
  let searchSeq = 0;

  function trackOriginsReadyIfNeeded(origins: readonly OriginPoint[]) {
    if (originsReadyTracked || origins.length < LIMITS.MIN_ORIGINS) return;
    originsReadyTracked = true;
    const zeroApiCount = origins.filter((o) => o.source !== 'autocomplete').length;
    deps.pulseTracker.track('origins_ready', {
      origin_count: origins.length,
      zero_api_count: zeroApiCount,
    });
  }

  function applyOriginList(
    prev: MidspotViewState,
    nextOrigins: readonly OriginPoint[],
  ): MidspotViewState {
    if (nextOrigins.length < LIMITS.MIN_ORIGINS) {
      return {
        ...prev,
        origins: nextOrigins,
        midpoint: null,
        venues: [],
        selectedVenueId: null,
        exactEtaUsed: false,
        exactEtaReducedFromCount: null,
        zaloSummaryText: '',
        status: 'idle',
        error: null,
      };
    }

    if (!prev.midpoint) {
      return {
        ...prev,
        origins: nextOrigins,
        error: null,
      };
    }

    const searchTerm = getSearchTerm(prev.selectedCategory, prev.customQuery);
    const nextMidpoint = computeFairMidpoint(nextOrigins, prev.city, searchTerm);
    const reranked =
      prev.venues.length > 0
        ? rankVenuesByFairness(prev.venues, nextOrigins, prev.city)
        : [];
    return {
      ...prev,
      origins: nextOrigins,
      midpoint: nextMidpoint,
      venues: reranked,
      selectedVenueId: reranked[0]?.placeId ?? prev.selectedVenueId,
      exactEtaUsed: false,
      exactEtaReducedFromCount: null,
      zaloSummaryText: formatZaloSummary(reranked, nextMidpoint.zoneLabel, prev.city),
      error: null,
    };
  }

  return {
    onSelectCity: (city) => {
      searchSeq += 1;
      deps.setState((prev) => ({
        ...prev,
        city,
        status: 'idle',
        mapMode: 'dynamic',
        origins: CURATED_PRESETS[city].slice(0, 2),
        autocompleteQuery: '',
        autocompleteSuggestions: [],
        midpoint: null,
        venues: [],
        selectedVenueId: null,
        exactEtaUsed: false,
        exactEtaReducedFromCount: null,
        isExactEtaLoading: false,
        zaloSummaryText: '',
        error: null,
      }));
    },

    onAddOriginPreset: (presetId) => {
      searchSeq += 1;
      deps.setState((prev) => {
        if (prev.origins.length >= LIMITS.MAX_ORIGINS) return prev;
        const found = CURATED_PRESETS[prev.city].find((p) => p.id === presetId);
        if (!found || prev.origins.some((o) => o.id === found.id)) return prev;
        const nextOrigins = [...prev.origins, found];
        trackOriginsReadyIfNeeded(nextOrigins);
        return applyOriginList(prev, nextOrigins);
      });
    },

    onPasteMapsUrl: (rawUrl) => {
      if (isShortGoogleMapsUrl(rawUrl) && deps.workerClient.resolveShortMapsUrl) {
        const pasteSeq = searchSeq;
        const startCity = deps.getState().city;
        deps.setState((prev) => ({ ...prev, error: null }));

        void (async () => {
          const resolved = await deps.workerClient.resolveShortMapsUrl!(rawUrl.trim());
          if (pasteSeq !== searchSeq || deps.getState().city !== startCity) return;
          if (!resolved.ok) {
            deps.setState((prev) => ({
              ...prev,
              status: 'error',
              error: resolved.error,
            }));
            return;
          }
          searchSeq += 1;
          deps.setState((prev) => {
            if (prev.origins.length >= LIMITS.MAX_ORIGINS) return prev;
            const dup = prev.origins.some(
              (o) =>
                Math.abs(o.lat - resolved.data.origin.lat) < 1e-5 &&
                Math.abs(o.lng - resolved.data.origin.lng) < 1e-5 &&
                o.label === resolved.data.origin.label,
            );
            if (dup) return prev;
            const nextOrigins = [...prev.origins, resolved.data.origin];
            trackOriginsReadyIfNeeded(nextOrigins);
            return applyOriginList(prev, nextOrigins);
          });
        })();
        return;
      }

      const parsed = parseGoogleMapsOriginUrl(rawUrl);
      if (!parsed.ok) {
        deps.setState((prev) => ({
          ...prev,
          status: 'error',
          error: parsed.error,
        }));
        return;
      }
      searchSeq += 1;
      deps.setState((prev) => {
        if (prev.origins.length >= LIMITS.MAX_ORIGINS) return prev;
        const nextOrigins = [...prev.origins, parsed.origin];
        trackOriginsReadyIfNeeded(nextOrigins);
        return applyOriginList(prev, nextOrigins);
      });
    },

    onTypeAutocomplete: (query) => {
      deps.setState((prev) => ({
        ...prev,
        autocompleteQuery: query,
        status: query.trim().length > 0
          ? 'typing'
          : prev.venues.length > 0
            ? 'success'
            : 'idle',
        autocompleteSuggestions: query.trim().length === 0 ? [] : prev.autocompleteSuggestions,
      }));

      deps.autocompleteController.search(query, (results) => {
        deps.setState((prev) => {
          if (prev.autocompleteQuery.trim() === '') return prev;
          const remoteOrigins: OriginPoint[] = results.remoteSuggestions.map((s) => ({
            id: `remote-${s.placeId}`,
            label: s.secondaryText ? `${s.label} · ${s.secondaryText}` : s.label,
            lat: Number.NaN,
            lng: Number.NaN,
            source: 'autocomplete',
            placeId: s.placeId,
          }));
          return {
            ...prev,
            autocompleteSuggestions: [...results.localSuggestions, ...remoteOrigins],
          };
        });
      });
    },

    onSelectSuggestion: (origin) => {
      if (origin.source === 'autocomplete' && origin.placeId && !Number.isFinite(origin.lat)) {
        const placeId = origin.placeId;
        const selectSeq = searchSeq;
        const startCity = deps.getState().city;
        deps.setState((prev) => ({
          ...prev,
          autocompleteQuery: '',
          autocompleteSuggestions: [],
          status: prev.venues.length > 0 ? 'success' : 'idle',
        }));

        void (async () => {
          const resolved = await deps.autocompleteController.selectRemoteSuggestion(placeId);
          if (selectSeq !== searchSeq || deps.getState().city !== startCity) return;
          if (!resolved.ok) {
            deps.setState((prev) => ({
              ...prev,
              status: 'error',
              error: resolved.error,
            }));
            return;
          }
          searchSeq += 1;
          deps.setState((prev) => {
            if (
              prev.origins.length >= LIMITS.MAX_ORIGINS ||
              prev.origins.some((o) => o.placeId === resolved.data.origin.placeId)
            ) {
              return prev;
            }
            const nextOrigins = [...prev.origins, resolved.data.origin];
            trackOriginsReadyIfNeeded(nextOrigins);
            return applyOriginList(prev, nextOrigins);
          });
        })();
        return;
      }

      searchSeq += 1;
      deps.setState((prev) => {
        const cleared: MidspotViewState = {
          ...prev,
          autocompleteQuery: '',
          autocompleteSuggestions: [],
          status: prev.venues.length > 0 ? 'success' : 'idle',
        };
        if (
          prev.origins.length >= LIMITS.MAX_ORIGINS ||
          prev.origins.some((o) => o.id === origin.id)
        ) {
          return cleared;
        }
        const nextOrigins = [...prev.origins, origin];
        trackOriginsReadyIfNeeded(nextOrigins);
        return applyOriginList(cleared, nextOrigins);
      });
    },

    onRemoveOrigin: (originId) => {
      searchSeq += 1;
      deps.setState((prev) =>
        applyOriginList(
          prev,
          prev.origins.filter((o) => o.id !== originId),
        ),
      );
    },

    onSelectCategory: (selectedCategory) => {
      deps.setState((prev) => ({
        ...prev,
        selectedCategory,
      }));
    },

    onChangeCustomQuery: (customQuery) => {
      deps.setState((prev) => ({
        ...prev,
        customQuery,
      }));
    },

    onSearchMidpoint: () => {
      const current = deps.getState();
      if (current.origins.length < LIMITS.MIN_ORIGINS) return;
      if (current.selectedCategory === 'custom' && !current.customQuery.trim()) {
        deps.setState((prev) => ({
          ...prev,
          status: 'error',
          error: {
            code: 'NETWORK_ERROR',
            messageVi: 'Vui lòng nhập từ khoá loại quán trước khi tìm điểm hẹn.',
            recoverableToEmbed: false,
          },
        }));
        return;
      }

      trackOriginsReadyIfNeeded(current.origins);
      const seq = ++searchSeq;
      const searchTerm = getSearchTerm(current.selectedCategory, current.customQuery);
      const midpoint = computeFairMidpoint(current.origins, current.city, searchTerm);
      const includedTypes = getIncludedTypes(current.selectedCategory);

      deps.setState((prev) => ({
        ...prev,
        status: 'loading',
        error: null,
        midpoint,
        venues: [],
        selectedVenueId: null,
        zaloSummaryText: '',
        exactEtaUsed: false,
        exactEtaReducedFromCount: null,
        isExactEtaLoading: false,
      }));

      void (async () => {
        const token = await deps.turnstileClient.getToken('midpoint_search');
        if (seq !== searchSeq) return;

        if (deps.turnstileClient.isEnabled && !token) {
          deps.pulseTracker.track('quota_fallback_triggered', { reason: 'turnstile' });
          deps.setState((prev) => ({
            ...prev,
            status: 'error',
            error: {
              code: 'TURNSTILE_REQUIRED',
              messageVi: 'Xác thực Turnstile chưa hoàn tất. Thử lại hoặc mở Google Maps Embed.',
              recoverableToEmbed: true,
            },
          }));
          return;
        }

        const result = await deps.workerClient.searchVenues({
          city: current.city,
          midpoint: { lat: midpoint.lat, lng: midpoint.lng },
          categoryId: current.selectedCategory,
          includedTypes,
          customQuery: current.customQuery,
          turnstileToken: token ?? '',
        });

        if (seq !== searchSeq) return;

        if (!result.ok) {
          if (result.error.code === 'QUOTA_EXCEEDED' || result.error.code === 'RATE_LIMITED') {
            deps.pulseTracker.track('quota_fallback_triggered', {
              reason: result.error.code === 'RATE_LIMITED' ? 'worker_ip_cap' : 'google_qpd',
            });
          } else if (result.error.code === 'TURNSTILE_REQUIRED') {
            deps.pulseTracker.track('quota_fallback_triggered', { reason: 'turnstile' });
          }
          deps.setState((prev) => toQuotaOrErrorState(prev, result.error, result.fallbackToEmbed));
          return;
        }

        const ranked = rankVenuesByFairness(
          result.data.venues,
          current.origins,
          current.city,
          LIMITS.MAX_VENUES_PER_SEARCH,
        );
        const zaloSummaryText = formatZaloSummary(ranked, midpoint.zoneLabel, current.city);

        deps.pulseTracker.track('midpoint_searched', {
          origin_count: current.origins.length,
          category_id: current.selectedCategory,
          map_mode: 'dynamic',
        });

        deps.setState((prev) => ({
          ...prev,
          status: ranked.length > 0 ? 'success' : 'empty',
          mapMode: 'dynamic',
          midpoint,
          venues: ranked,
          selectedVenueId: ranked[0]?.placeId ?? null,
          zaloSummaryText,
          error: null,
        }));
      })();
    },

    onCheckExactEta: () => {
      const current = deps.getState();
      if (
        current.origins.length < LIMITS.MIN_ORIGINS ||
        current.venues.length === 0 ||
        current.isExactEtaLoading
      ) {
        return;
      }

      const etaSeq = searchSeq;
      const startCity = current.city;
      const originSig = current.origins.map((o) => o.id).join(',');

      deps.setState((prev) => ({
        ...prev,
        isExactEtaLoading: true,
        error: null,
      }));

      void (async () => {
        const isStale = () => {
          const latest = deps.getState();
          return (
            etaSeq !== searchSeq ||
            latest.city !== startCity ||
            latest.origins.map((o) => o.id).join(',') !== originSig
          );
        };

        const token = await deps.turnstileClient.getToken('exact_eta');
        if (isStale()) return;

        if (deps.turnstileClient.isEnabled && !token) {
          deps.pulseTracker.track('quota_fallback_triggered', { reason: 'turnstile' });
          deps.setState((prev) => ({
            ...prev,
            status: 'error',
            isExactEtaLoading: false,
            error: {
              code: 'TURNSTILE_REQUIRED',
              messageVi: 'Xác thực Turnstile chưa hoàn tất để đo ETA chính xác.',
              recoverableToEmbed: true,
            },
          }));
          return;
        }

        const result = await deps.workerClient.fetchExactEta({
          city: current.city,
          origins: current.origins,
          venues: current.venues,
          turnstileToken: token ?? '',
        });

        if (isStale()) return;

        if (!result.ok) {
          if (result.error.code === 'QUOTA_EXCEEDED' || result.error.code === 'RATE_LIMITED') {
            deps.pulseTracker.track('quota_fallback_triggered', {
              reason: result.error.code === 'RATE_LIMITED' ? 'worker_ip_cap' : 'google_qpd',
            });
            deps.setState((prev) => toQuotaOrErrorState(prev, result.error, result.fallbackToEmbed));
            return;
          }
          deps.setState((prev) => ({
            ...prev,
            status: 'error',
            isExactEtaLoading: false,
            error: result.error,
          }));
          return;
        }

        deps.pulseTracker.track('exact_eta_checked', {
          matrix_elements: result.data.elementCount,
          reduced_from_n: result.data.reducedFromCount !== null,
        });

        deps.setState((prev) => {
          const updatedVenues = mergeExactEtaIntoVenues(
            prev.venues,
            result.data.entries,
            prev.origins,
          );
          const zoneLabel = prev.midpoint?.zoneLabel ?? 'vùng hẹn';
          return {
            ...prev,
            venues: updatedVenues,
            selectedVenueId: updatedVenues[0]?.placeId ?? prev.selectedVenueId,
            exactEtaUsed: true,
            exactEtaReducedFromCount: result.data.reducedFromCount,
            isExactEtaLoading: false,
            zaloSummaryText: formatZaloSummary(updatedVenues, zoneLabel, prev.city),
          };
        });
      })();
    },

    onSelectVenue: (selectedVenueId) => {
      deps.setState((prev) => ({ ...prev, selectedVenueId }));
    },

    onCopyZaloSummary: async () => {
      const current = deps.getState();
      if (!current.zaloSummaryText) return 'manual_fallback';
      const writeFn =
        deps.clipboardWrite ??
        (typeof navigator !== 'undefined' && navigator.clipboard
          ? (text: string) => navigator.clipboard.writeText(text)
          : undefined);

      if (writeFn) {
        try {
          await writeFn(current.zaloSummaryText);
          deps.pulseTracker.track('zalo_card_copied', {
            method: 'clipboard',
            venue_count: current.venues.length,
          });
          return 'clipboard';
        } catch {
          // Fall through to manual copy box.
        }
      }

      deps.pulseTracker.track('zalo_card_copied', {
        method: 'manual',
        venue_count: current.venues.length,
      });
      return 'manual_fallback';
    },

    onOpenGoogleMaps: (_venue, action, rankIndex) => {
      deps.pulseTracker.track('gmaps_dir_opened', {
        action,
        rank_index: rankIndex,
      });
    },

    onToggleMobileSheet: (mobileSheetExpanded) => {
      deps.setState((prev) => ({ ...prev, mobileSheetExpanded }));
    },
  };
}
