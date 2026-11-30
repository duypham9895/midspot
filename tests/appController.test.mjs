import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createLiveHandlers,
  detectViewportTier,
  isPreviewMockMode,
} from '../src/adapters/appController.ts';
import { createMockScenario, CURATED_PRESETS } from '../src/mocks/midspotFixtures.ts';

function flushAsync() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function makeHarness(overrides = {}) {
  let state = overrides.initialState ?? createMockScenario('idle');
  const tracked = [];

  const deps = {
    getState: () => state,
    setState: (updater) => {
      state = updater(state);
    },
    workerClient: overrides.workerClient ?? {
      searchVenues: async () => ({
        ok: true,
        data: { venues: [], fieldMask: '' },
      }),
      fetchExactEta: async () => ({
        ok: true,
        data: { entries: [], reducedFromCount: null, elementCount: 0, originIdsUsed: [] },
      }),
    },
    autocompleteController: overrides.autocompleteController ?? {
      search: () => {},
      selectRemoteSuggestion: async () => ({
        ok: true,
        data: {
          origin: {
            id: 'place-remote',
            label: 'Landmark 81',
            lat: 10.7950,
            lng: 106.7218,
            source: 'autocomplete',
            placeId: 'ChIJLandmark81',
          },
        },
      }),
    },
    turnstileClient: overrides.turnstileClient ?? {
      isEnabled: true,
      getToken: async () => 'turnstile-tok-1',
    },
    pulseTracker: {
      track: (name, props) => tracked.push({ name, props }),
    },
    clipboardWrite: overrides.clipboardWrite ?? (async () => {}),
  };

  const actions = createLiveHandlers(deps);
  return {
    actions,
    getState: () => state,
    tracked,
  };
}

test('isPreviewMockMode and detectViewportTier cover preview, live, and responsive buckets', () => {
  assert.equal(isPreviewMockMode('?mock=1', { apiMode: 'live', turnstileSiteKey: 'pk_live' }), true);
  assert.equal(isPreviewMockMode('?state=success', { apiMode: 'live', turnstileSiteKey: 'pk_live' }), true);
  assert.equal(isPreviewMockMode('', {}), true);
  assert.equal(isPreviewMockMode('', { apiMode: 'live' }), false);
  assert.equal(isPreviewMockMode('', { turnstileSiteKey: '0x4AAA' }), false);

  assert.equal(detectViewportTier(390), 'sm');
  assert.equal(detectViewportTier(768), 'md');
  assert.equal(detectViewportTier(1440), 'lg');
});

test('Live onSearchMidpoint succeeds, ranks venues, generates Zalo summary, and tracks midpoint_searched', async () => {
  const { actions, getState, tracked } = makeHarness({
    workerClient: {
      searchVenues: async () => ({
        ok: true,
        data: {
          fieldMask: 'places.id,places.displayName',
          venues: [
            {
              placeId: 'ChIJ_FAR',
              name: 'Xa Quán',
              shortAddress: 'Thủ Đức',
              lat: 10.8400,
              lng: 106.7600,
              primaryType: 'cafe',
              businessStatus: 'OPERATIONAL',
              googleMapsUri: 'https://maps.google.com/?cid=1020304050',
              directionsUrl: 'https://www.google.com/maps/dir/?api=1&destination=10.84,106.76',
              etas: [],
              maxMinutes: 0,
              spreadMinutes: 0,
              totalMinutes: 0,
            },
            {
              placeId: 'ChIJ_MID',
              name: 'Okkio Center',
              shortAddress: '41/1 Phạm Ngọc Thạch, Q.3',
              lat: 10.7520,
              lng: 106.7060,
              primaryType: 'cafe',
              businessStatus: 'OPERATIONAL',
              googleMapsUri: 'https://maps.google.com/?cid=2020304050',
              directionsUrl: 'https://www.google.com/maps/dir/?api=1&destination=10.752,106.706',
              etas: [],
              maxMinutes: 0,
              spreadMinutes: 0,
              totalMinutes: 0,
            },
          ],
        },
      }),
      fetchExactEta: async () => ({
        ok: true,
        data: { entries: [], reducedFromCount: null, elementCount: 0, originIdsUsed: [] },
      }),
    },
  });

  actions.onSearchMidpoint();
  assert.equal(getState().status, 'loading');
  assert.ok(getState().midpoint, 'Midpoint should be calculated immediately before network return');

  await flushAsync();
  const next = getState();
  assert.equal(next.status, 'success');
  assert.equal(next.venues.length, 2);
  assert.equal(next.venues[0].placeId, 'ChIJ_MID');
  assert.equal(next.selectedVenueId, 'ChIJ_MID');
  assert.ok(next.zaloSummaryText.includes('Okkio Center'));
  assert.equal(tracked.some((e) => e.name === 'midpoint_searched' && e.props.origin_count === 2), true);
});

test('Live onSearchMidpoint falls back cleanly to quota_fallback + Maps Embed on 429 QUOTA_EXCEEDED', async () => {
  const { actions, getState, tracked } = makeHarness({
    workerClient: {
      searchVenues: async () => ({
        ok: false,
        fallbackToEmbed: true,
        error: {
          code: 'QUOTA_EXCEEDED',
          messageVi: 'Hết QPD ngày',
          recoverableToEmbed: true,
        },
      }),
      fetchExactEta: async () => ({
        ok: true,
        data: { entries: [], reducedFromCount: null, elementCount: 0, originIdsUsed: [] },
      }),
    },
  });

  actions.onSearchMidpoint();
  await flushAsync();

  const next = getState();
  assert.equal(next.status, 'quota_fallback');
  assert.equal(next.mapMode, 'embed');
  assert.ok(next.midpoint?.embedSearchUrl.includes('output=embed'));
  assert.equal(
    tracked.some((e) => e.name === 'quota_fallback_triggered' && e.props.reason === 'google_qpd'),
    true,
  );
});

test('Live onCheckExactEta merges drive_essentials ETAs, re-ranks venues, and records 5/N reduction', async () => {
  const initialState = createMockScenario('success');
  const eightOrigins = CURATED_PRESETS.hcmc; // 8 presets
  const stateWithEight = { ...initialState, origins: eightOrigins };

  const { actions, getState, tracked } = makeHarness({
    initialState: stateWithEight,
    workerClient: {
      searchVenues: async () => ({ ok: true, data: { venues: [], fieldMask: '' } }),
      fetchExactEta: async () => ({
        ok: true,
        data: {
          reducedFromCount: 8,
          elementCount: 15,
          originIdsUsed: eightOrigins.slice(0, 5).map((o) => o.id),
          entries: [
            // Venue 2 (index 1) gets faster exact minimax (12m) than Venue 1 (24m)
            { originId: eightOrigins[0].id, placeId: initialState.venues[0].placeId, distanceKm: 5.5, durationMinutes: 24, source: 'drive_essentials' },
            { originId: eightOrigins[1].id, placeId: initialState.venues[0].placeId, distanceKm: 3.1, durationMinutes: 14, source: 'drive_essentials' },
            { originId: eightOrigins[0].id, placeId: initialState.venues[1].placeId, distanceKm: 3.2, durationMinutes: 12, source: 'drive_essentials' },
            { originId: eightOrigins[1].id, placeId: initialState.venues[1].placeId, distanceKm: 2.9, durationMinutes: 11, source: 'drive_essentials' },
          ],
        },
      }),
    },
  });

  actions.onCheckExactEta();
  assert.equal(getState().isExactEtaLoading, true);

  await flushAsync();
  const next = getState();
  assert.equal(next.isExactEtaLoading, false);
  assert.equal(next.exactEtaUsed, true);
  assert.equal(next.exactEtaReducedFromCount, 8);
  assert.equal(next.venues[0].placeId, initialState.venues[1].placeId);
  assert.equal(next.venues[0].etas[0].source, 'drive_essentials');
  assert.equal(
    tracked.some((e) => e.name === 'exact_eta_checked' && e.props.matrix_elements === 15 && e.props.reduced_from_n === true),
    true,
  );
});

test('Live remote autocomplete selection resolves coordinates and appends real OriginPoint', async () => {
  const { actions, getState, tracked } = makeHarness();
  actions.onSelectSuggestion({
    id: 'remote-ChIJLandmark81',
    label: 'Landmark 81 · Bình Thạnh',
    lat: Number.NaN,
    lng: Number.NaN,
    source: 'autocomplete',
    placeId: 'ChIJLandmark81',
  });

  await flushAsync();
  const next = getState();
  assert.equal(next.origins.length, 3);
  assert.equal(next.origins[2].placeId, 'ChIJLandmark81');
  assert.ok(Number.isFinite(next.origins[2].lat));
  assert.equal(tracked.some((e) => e.name === 'origins_ready' && e.props.origin_count === 3), true);
});
