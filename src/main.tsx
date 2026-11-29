import { StrictMode, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  LIMITS,
  type MidspotActions,
  type MidspotViewState,
  type OriginPoint,
} from './contracts/midspot';
import {
  buildMockZaloSummary,
  createMockScenario,
  CURATED_PRESETS,
  MOCK_MIDPOINT_HCMC,
  MOCK_VENUES_HCMC,
  type MockScenarioName,
} from './mocks/midspotFixtures';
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
    'byok',
  ];
  return raw && valid.includes(raw) ? raw : 'idle';
}

function App() {
  const [state, setState] = useState<MidspotViewState>(() =>
    createMockScenario(readInitialScenario()),
  );

  // GEMINI-INTEGRATION-POINT: In S3 Build, swap these mock handlers with src/core/* + src/adapters/*.
  const actions: MidspotActions = useMemo(
    () => ({
      onSelectCity: (city) =>
        setState((s) => ({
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
          return { ...s, origins: [...s.origins, found] };
        }),
      onPasteMapsUrl: (rawUrl) => {
        const match = rawUrl.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
        if (!match) {
          setState((s) => ({
            ...s,
            status: 'error',
            error: {
              code: 'INVALID_URL',
              messageVi: 'Link Google Maps chưa chứa toạ độ @lat,lng hợp lệ.',
              recoverableToEmbed: false,
            },
          }));
          return;
        }
        const point: OriginPoint = {
          id: `url-${Date.now()}`,
          label: `Ghim bản đồ (${Number(match[1]).toFixed(3)}, ${Number(match[2]).toFixed(3)})`,
          lat: Number(match[1]),
          lng: Number(match[2]),
          source: 'maps_url',
        };
        setState((s) => ({
          ...s,
          origins: s.origins.length < LIMITS.MAX_ORIGINS ? [...s.origins, point] : s.origins,
          error: null,
        }));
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
        setState((s) => ({
          ...s,
          autocompleteQuery: '',
          autocompleteSuggestions: [],
          origins:
            s.origins.length < LIMITS.MAX_ORIGINS && !s.origins.some((o) => o.id === origin.id)
              ? [...s.origins, origin]
              : s.origins,
        })),
      onRemoveOrigin: (originId) =>
        setState((s) => ({
          ...s,
          origins: s.origins.filter((o) => o.id !== originId),
        })),
      onSelectCategory: (selectedCategory) => setState((s) => ({ ...s, selectedCategory })),
      onChangeCustomQuery: (customQuery) => setState((s) => ({ ...s, customQuery })),
      onSearchMidpoint: () =>
        setState((s) => ({
          ...s,
          status: 'success',
          midpoint: MOCK_MIDPOINT_HCMC,
          venues: MOCK_VENUES_HCMC,
          selectedVenueId: MOCK_VENUES_HCMC[0].placeId,
          zaloSummaryText: buildMockZaloSummary(MOCK_VENUES_HCMC, MOCK_MIDPOINT_HCMC.zoneLabel),
          error: null,
        })),
      onCheckExactEta: () =>
        setState((s) => ({
          ...s,
          exactEtaUsed: true,
          exactEtaReducedFromCount:
            s.origins.length > LIMITS.MAX_EXACT_ETA_ORIGINS ? s.origins.length : null,
        })),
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
      onSetByokKey: (apiKey) =>
        setState((s) => ({
          ...s,
          hasByokKey: Boolean(apiKey),
          keyMode: apiKey ? 'byok' : 'shared',
        })),
      onToggleMobileSheet: (mobileSheetExpanded) =>
        setState((s) => ({ ...s, mobileSheetExpanded })),
    }),
    [state.zaloSummaryText],
  );

  return <MidspotShell state={state} actions={actions} />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
