import { LIMITS, type CityId, type OriginPoint } from '../contracts/midspot.ts';
import type { RemoteAutocompleteSuggestion, WorkerCallResult } from './workerClient.ts';

function normalizeVi(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase('vi')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replaceAll('đ', 'd');
}

export interface AutocompleteCombinedResults {
  localSuggestions: OriginPoint[];
  remoteSuggestions: RemoteAutocompleteSuggestion[];
  sessionToken: string | null;
  errorMessageVi?: string;
}

/**
 * Manages $0 local preset filtering + 400ms debounced Google Places Autocomplete
 * using a single UUID sessionToken per lookup/selection cycle (AC-02).
 */
export function createAutocompleteController(options: {
  getCity: () => CityId;
  getPresets: (city: CityId) => readonly OriginPoint[];
  fetchRemote: (params: {
    input: string;
    city: CityId;
    sessionToken: string;
  }) => Promise<WorkerCallResult<{ suggestions: RemoteAutocompleteSuggestion[] }>>;
  resolveRemote: (params: {
    placeId: string;
    sessionToken: string;
  }) => Promise<WorkerCallResult<{ origin: OriginPoint }>>;
  debounceMs?: number;
  minChars?: number;
  uuidFactory?: () => string;
}) {
  const debounceMs = options.debounceMs ?? LIMITS.AUTOCOMPLETE_DEBOUNCE_MS;
  const minChars = options.minChars ?? LIMITS.AUTOCOMPLETE_MIN_CHARS;
  const uuidFactory = options.uuidFactory ?? (() => crypto.randomUUID());

  let sessionToken: string | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let requestSeq = 0;

  function clearPendingTimer() {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  }

  function ensureSessionToken(): string {
    if (!sessionToken) {
      sessionToken = uuidFactory();
    }
    return sessionToken;
  }

  function filterLocal(trimmedQuery: string, city: CityId): OriginPoint[] {
    if (!trimmedQuery) return [];
    const needle = normalizeVi(trimmedQuery);
    return options
      .getPresets(city)
      .filter((preset) => {
        const label = normalizeVi(preset.label);
        const area = preset.districtOrArea ? normalizeVi(preset.districtOrArea) : '';
        return label.includes(needle) || area.includes(needle);
      })
      .slice(0, 6);
  }

  function search(
    rawQuery: string,
    onUpdate: (results: AutocompleteCombinedResults) => void,
  ): void {
    clearPendingTimer();
    const seq = ++requestSeq;
    const trimmed = rawQuery.trim();
    const city = options.getCity();
    const localSuggestions = filterLocal(trimmed, city);

    onUpdate({
      localSuggestions,
      remoteSuggestions: [],
      sessionToken,
    });

    if (trimmed.length < minChars) {
      return;
    }

    timer = setTimeout(async () => {
      timer = null;
      const activeToken = ensureSessionToken();
      const result = await options.fetchRemote({
        input: trimmed,
        city,
        sessionToken: activeToken,
      });

      if (seq !== requestSeq) return;

      if (result.ok) {
        onUpdate({
          localSuggestions,
          remoteSuggestions: result.data.suggestions,
          sessionToken: activeToken,
        });
      } else {
        onUpdate({
          localSuggestions,
          remoteSuggestions: [],
          sessionToken: activeToken,
          errorMessageVi: result.error.messageVi,
        });
      }
    }, debounceMs);
  }

  async function selectRemoteSuggestion(
    placeId: string,
  ): Promise<WorkerCallResult<{ origin: OriginPoint }>> {
    clearPendingTimer();
    requestSeq += 1;
    const token = ensureSessionToken();
    try {
      return await options.resolveRemote({ placeId, sessionToken: token });
    } finally {
      sessionToken = null;
    }
  }

  return {
    search,
    selectRemoteSuggestion,
    getSessionToken: () => sessionToken,
    dispose: () => {
      clearPendingTimer();
      requestSeq += 1;
    },
  };
}
