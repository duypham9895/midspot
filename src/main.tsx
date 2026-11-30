import { StrictMode, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  LIMITS,
  type MidspotActions,
  type MidspotViewState,
  type OriginPoint,
} from './contracts/midspot';
import {
  createMockScenario,
  CURATED_PRESETS,
  type MockScenarioName,
} from './mocks/midspotFixtures';
import { clampRouteMatrixBudget } from './core/fieldMaskGuard.ts';
import { parseGoogleMapsOriginUrl } from './core/urlParser.ts';
import { calculatePreview } from './mocks/calculatePreview';
import { MidspotShell } from './ui/MidspotShell';
import './styles/tokens.css';
import './styles/app.css';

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

function updateOrigins(state: MidspotViewState, origins: readonly OriginPoint[]) {
  return state.midpoint ? calculatePreview({ ...state, origins }) : { ...state, origins };
}

function App() {
  const [state, setState] = useState<MidspotViewState>(() =>
    createMockScenario(readInitialScenario()),
  );

  // GEMINI-INTEGRATION-POINT: In S3 Build, swap these mock handlers with src/core/* + src/adapters/*.
  const actions: MidspotActions = useMemo(
    () => ({
      onSelectCity: (city) =>
        setState((s) => calculatePreview({
          ...s,
          city,
          origins: CURATED_PRESETS[city].slice(0, 2),
          venues: [],
          midpoint: null,
          status: 'idle',
        })),
      onAddOriginPreset: (presetId) =>
        setState((s) => {
          if (s.origins.length >= LIMITS.MAX_ORIGINS) return s;
          const found = CURATED_PRESETS[s.city].find((p) => p.id === presetId);
          if (!found || s.origins.some((o) => o.id === found.id)) return s;
          return updateOrigins(s, [...s.origins, found]);
        }),
      onPasteMapsUrl: (rawUrl) => {
        const parsed = parseGoogleMapsOriginUrl(rawUrl);
        if (!parsed.ok) {
          setState((s) => ({
            ...s,
            status: 'error',
            error: parsed.error,
          }));
          return;
        }
        setState((s) => (s.origins.length < LIMITS.MAX_ORIGINS
          ? updateOrigins({ ...s, error: null }, [...s.origins, parsed.origin])
          : s));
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
            ? updateOrigins(cleared, [...s.origins, origin])
            : cleared;
        }),
      onRemoveOrigin: (originId) =>
        setState((s) => updateOrigins(s, s.origins.filter((o) => o.id !== originId))),
      onSelectCategory: (selectedCategory) =>
        setState((s) => calculatePreview({ ...s, selectedCategory })),
      onChangeCustomQuery: (customQuery) =>
        setState((s) => s.selectedCategory === 'custom' && s.midpoint
          ? calculatePreview({ ...s, customQuery })
          : { ...s, customQuery }),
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
        try {
          if (navigator.clipboard && state.zaloSummaryText) {
            await navigator.clipboard.writeText(state.zaloSummaryText);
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
    }),
    [state.zaloSummaryText],
  );

  return <MidspotShell state={state} actions={actions} previewEstimate />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
