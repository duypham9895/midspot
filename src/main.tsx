import { StrictMode, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  createLiveHandlers,
  detectViewportTier,
  isPreviewMockMode,
} from './adapters/appController.ts';
import { createAutocompleteController } from './adapters/autocompleteAdapter.ts';
import { createPulseTracker } from './adapters/pulseTracker.ts';
import { createTurnstileClient } from './adapters/turnstileClient.ts';
import { createWorkerClient } from './adapters/workerClient.ts';
import {
  LIMITS,
  type MidspotActions,
  type MidspotViewState,
  type OriginPoint,
} from './contracts/midspot';
import { clampRouteMatrixBudget } from './core/fieldMaskGuard.ts';
import { isShortGoogleMapsUrl, parseGoogleMapsOriginUrl } from './core/urlParser.ts';
import { calculatePreview } from './mocks/calculatePreview';
import {
  createMockScenario,
  CURATED_PRESETS,
  type MockScenarioName,
} from './mocks/midspotFixtures';
import { MidspotShell } from './ui/MidspotShell';
import './styles/tokens.css';
import './styles/app.css';

const env = (
  import.meta as ImportMeta & {
    env: { VITE_API_MODE?: string; VITE_TURNSTILE_SITE_KEY?: string };
  }
).env;

function readInitialScenario(): MockScenarioName {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('state') as MockScenarioName | null;
  const valid: readonly MockScenarioName[] = [
    'idle',
    'typing',
    'loading',
    'empty',
    'success',
    'error',
    'quota_fallback',
  ];
  return raw && valid.includes(raw) ? raw : 'idle';
}

function updatePreviewOrigins(state: MidspotViewState, origins: readonly OriginPoint[]) {
  return state.midpoint ? calculatePreview({ ...state, origins }) : { ...state, origins };
}

const resolveShortClient = createWorkerClient();
let mockPasteSeq = 0;

function createMockActions(
  getState: () => MidspotViewState,
  setState: (updater: (prev: MidspotViewState) => MidspotViewState) => void,
): MidspotActions {
  return {
    onSelectCity: (city) => {
      mockPasteSeq += 1;
      setState((s) => ({
        ...s,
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
    onAddOriginPreset: (presetId) =>
      setState((s) => {
        if (s.origins.length >= LIMITS.MAX_ORIGINS) return s;
        const found = CURATED_PRESETS[s.city].find((p) => p.id === presetId);
        if (!found || s.origins.some((o) => o.id === found.id)) return s;
        return updatePreviewOrigins(s, [...s.origins, found]);
      }),
    onPasteMapsUrl: (rawUrl) => {
      if (isShortGoogleMapsUrl(rawUrl)) {
        const seq = mockPasteSeq;
        const startCity = getState().city;
        setState((s) => ({ ...s, error: null }));

        void (async () => {
          const resolved = await resolveShortClient.resolveShortMapsUrl(rawUrl.trim());
          if (seq !== mockPasteSeq || getState().city !== startCity) return;
          if (!resolved.ok) {
            setState((s) => ({
              ...s,
              status: 'error',
              error: resolved.error,
            }));
            return;
          }
          setState((s) => {
            if (s.origins.length >= LIMITS.MAX_ORIGINS) return s;
            const dup = s.origins.some(
              (o) =>
                Math.abs(o.lat - resolved.data.origin.lat) < 1e-5 &&
                Math.abs(o.lng - resolved.data.origin.lng) < 1e-5 &&
                o.label === resolved.data.origin.label,
            );
            if (dup) return s;
            return updatePreviewOrigins({ ...s, error: null }, [...s.origins, resolved.data.origin]);
          });
        })();
        return;
      }

      const parsed = parseGoogleMapsOriginUrl(rawUrl);
      if (!parsed.ok) {
        setState((s) => ({
          ...s,
          status: 'error',
          error: parsed.error,
        }));
        return;
      }
      setState((s) =>
        s.origins.length < LIMITS.MAX_ORIGINS
          ? updatePreviewOrigins({ ...s, error: null }, [...s.origins, parsed.origin])
          : s,
      );
    },
    onTypeAutocomplete: (query) =>
      setState((s) => {
        const trimmed = query.trim().toLowerCase();
        const suggestions =
          trimmed.length === 0
            ? []
            : CURATED_PRESETS[s.city].filter((p) => p.label.toLowerCase().includes(trimmed));
        return {
          ...s,
          status: trimmed.length > 0 ? 'typing' : s.venues.length > 0 ? 'success' : 'idle',
          autocompleteQuery: query,
          autocompleteSuggestions: suggestions,
        };
      }),
    onSelectSuggestion: (origin) =>
      setState((s) => {
        const cleared = { ...s, autocompleteQuery: '', autocompleteSuggestions: [] };
        return s.origins.length < LIMITS.MAX_ORIGINS && !s.origins.some((o) => o.id === origin.id)
          ? updatePreviewOrigins(cleared, [...s.origins, origin])
          : cleared;
      }),
    onRemoveOrigin: (originId) =>
      setState((s) => updatePreviewOrigins(s, s.origins.filter((o) => o.id !== originId))),
    onSelectCategory: (selectedCategory) =>
      setState((s) => {
        if (s.midpoint && (selectedCategory !== 'custom' || s.customQuery.trim().length > 0)) {
          return calculatePreview({ ...s, selectedCategory });
        }
        return { ...s, selectedCategory, error: null };
      }),
    onChangeCustomQuery: (customQuery) =>
      setState((s) =>
        s.selectedCategory === 'custom' && s.midpoint && customQuery.trim().length > 0
          ? calculatePreview({ ...s, customQuery })
          : { ...s, customQuery, error: null },
      ),
    onSearchMidpoint: () => setState(calculatePreview),
    onCheckExactEta: () =>
      setState((s) => {
        const clamped = clampRouteMatrixBudget(s.origins, s.venues, s.city);
        return {
          ...s,
          exactEtaUsed: true,
          exactEtaReducedFromCount: clamped.reducedFromCount,
        };
      }),
    onSelectVenue: (selectedVenueId) => setState((s) => ({ ...s, selectedVenueId })),
    onCopyZaloSummary: async () => {
      const text = getState().zaloSummaryText;
      try {
        if (navigator.clipboard && text) {
          await navigator.clipboard.writeText(text);
          return 'clipboard';
        }
      } catch {
        return 'manual_fallback';
      }
      return 'manual_fallback';
    },
    onOpenGoogleMaps: () => {},
    onToggleMobileSheet: (mobileSheetExpanded) =>
      setState((s) => ({ ...s, mobileSheetExpanded })),
  };
}

function App() {
  const [state, setState] = useState<MidspotViewState>(() =>
    createMockScenario(readInitialScenario()),
  );
  const stateRef = useRef(state);
  stateRef.current = state;
  const sessionStartedRef = useRef(false);

  const mockMode = useMemo(
    () =>
      isPreviewMockMode(window.location.search, {
        apiMode: env.VITE_API_MODE,
        turnstileSiteKey: env.VITE_TURNSTILE_SITE_KEY,
      }),
    [],
  );

  const liveBundle = useMemo(() => {
    if (mockMode) return null;
    const workerClient = createWorkerClient();
    const pulseTracker = createPulseTracker();
    const turnstileClient = createTurnstileClient(env.VITE_TURNSTILE_SITE_KEY);
    const autocompleteController = createAutocompleteController({
      getCity: () => stateRef.current.city,
      getPresets: (city) => CURATED_PRESETS[city],
      fetchRemote: (params) => workerClient.autocomplete(params),
      resolveRemote: (params) => workerClient.resolvePlacePoint(params),
    });
    const actions = createLiveHandlers({
      getState: () => stateRef.current,
      setState,
      workerClient,
      autocompleteController,
      turnstileClient,
      pulseTracker,
    });
    return { actions, pulseTracker, autocompleteController };
  }, [mockMode]);

  useEffect(() => {
    if (!liveBundle) return;
    const detachPulse = liveBundle.pulseTracker.attach();
    if (!sessionStartedRef.current) {
      sessionStartedRef.current = true;
      liveBundle.pulseTracker.track('session_started', {
        viewport_tier: detectViewportTier(window.innerWidth),
      });
    }
    return () => {
      detachPulse();
      liveBundle.autocompleteController.dispose();
    };
  }, [liveBundle]);

  const actions = useMemo(
    () =>
      liveBundle?.actions ?? createMockActions(() => stateRef.current, setState),
    [liveBundle],
  );

  return <MidspotShell state={state} actions={actions} previewEstimate={mockMode} />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
