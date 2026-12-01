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
  assert.equal(
    next.venues[0].etas.some((e) => e.originId === eightOrigins[0].id && e.source === 'drive_essentials'),
    true,
  );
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

test('S4 regressions: mergeExactEta preserves all N origins & ranks measured picks ahead of tail; stale exact-eta & repeat errors handled safely', async () => {
  const { mergeExactEtaIntoVenues } = await import('../src/adapters/appController.ts');
  const sixOrigins = CURATED_PRESETS.hcmc.slice(0, 6);
  const venues = [
    {
      ...createMockScenario('success').venues[0],
      etas: sixOrigins.map((o) => ({ originId: o.id, originLabel: o.label, distanceKm: 5, durationMinutes: 20, source: 'heuristic' })),
      maxMinutes: 20,
      spreadMinutes: 0,
      totalMinutes: 120,
    },
    {
      ...createMockScenario('success').venues[1],
      // Unmeasured tail venue with optimistic 10m heuristic must stay BELOW measured venue!
      etas: sixOrigins.map((o) => ({ originId: o.id, originLabel: o.label, distanceKm: 2, durationMinutes: 10, source: 'heuristic' })),
      maxMinutes: 10,
      spreadMinutes: 0,
      totalMinutes: 60,
    },
  ];
  const exactEntries = sixOrigins.slice(0, 5).map((o) => ({
    originId: o.id,
    placeId: venues[0].placeId,
    distanceKm: 6,
    durationMinutes: 25,
    source: 'drive_essentials',
  }));
  const merged = mergeExactEtaIntoVenues(venues, exactEntries, sixOrigins);
  assert.equal(merged[0].placeId, venues[0].placeId, 'Measured venue must outrank unmeasured tail venue');
  assert.equal(merged[0].etas.length, 6, 'All 6 origins must remain in eta-breakdown without dropping the 6th');
  assert.equal(merged[0].etas[5].source, 'heuristic');

  // Repeat search quota_fallback must NOT keep stale venues from previous search
  let callNum = 0;
  const { actions, getState } = makeHarness({
    workerClient: {
      searchVenues: async () => {
        callNum += 1;
        if (callNum === 1) {
          return { ok: true, data: { fieldMask: 'places.id', venues: [createMockScenario('success').venues[0]] } };
        }
        return {
          ok: false,
          fallbackToEmbed: true,
          error: { code: 'QUOTA_EXCEEDED', messageVi: 'Hết lượt', recoverableToEmbed: true },
        };
      },
      fetchExactEta: async () => {
        await new Promise((r) => setTimeout(r, 20));
        return { ok: false, fallbackToEmbed: false, error: { code: 'NETWORK_ERROR', messageVi: 'Lỗi mạng', recoverableToEmbed: false } };
      },
    },
  });

  actions.onSearchMidpoint();
  await flushAsync();
  assert.equal(getState().venues.length, 1);

  actions.onSearchMidpoint();
  assert.equal(getState().venues.length, 0, 'New search loading must clear stale venues');
  await flushAsync();
  assert.equal(getState().status, 'quota_fallback');
  assert.equal(getState().venues.length, 0, 'Failed repeat search must leave 0 stale venues');

  // Visible error on onCheckExactEta failure + stale-response drop when city switches mid-flight
  const successHarness = makeHarness({
    initialState: createMockScenario('success'),
    workerClient: {
      searchVenues: async () => ({ ok: true, data: { venues: [], fieldMask: '' } }),
      fetchExactEta: async () => {
        await new Promise((r) => setTimeout(r, 15));
        return {
          ok: false,
          fallbackToEmbed: false,
          error: { code: 'NETWORK_ERROR', messageVi: 'Mất kết nối', recoverableToEmbed: false },
        };
      },
    },
  });
  successHarness.actions.onCheckExactEta();
  await new Promise((r) => setTimeout(r, 25));
  assert.equal(successHarness.getState().status, 'error');
  assert.equal(successHarness.getState().error?.code, 'NETWORK_ERROR');

  // Switch city while fetchExactEta is in-flight -> stale response ignored cleanly
  const raceHarness = makeHarness({
    initialState: createMockScenario('success'),
    workerClient: {
      searchVenues: async () => ({ ok: true, data: { venues: [], fieldMask: '' } }),
      fetchExactEta: async () => {
        await new Promise((r) => setTimeout(r, 20));
        return {
          ok: true,
          data: {
            reducedFromCount: null,
            elementCount: 2,
            originIdsUsed: ['o1'],
            entries: [{ originId: 'o1', placeId: createMockScenario('success').venues[0].placeId, distanceKm: 3, durationMinutes: 9, source: 'drive_essentials' }],
          },
        };
      },
    },
  });
  raceHarness.actions.onCheckExactEta();
  raceHarness.actions.onSelectCity('hanoi');
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(raceHarness.getState().city, 'hanoi');
  assert.equal(raceHarness.getState().exactEtaUsed, false);

  // Shortened maps.app.goo.gl link resolves asynchronously via workerClient.resolveShortMapsUrl
  const shortHarness = makeHarness({
    workerClient: {
      searchVenues: async () => ({ ok: true, data: { venues: [], fieldMask: '' } }),
      fetchExactEta: async () => ({
        ok: true,
        data: { entries: [], reducedFromCount: null, elementCount: 0, originIdsUsed: [] },
      }),
      resolveShortMapsUrl: async () => ({
        ok: true,
        data: {
          resolvedUrl: 'https://www.google.com/maps/place/Th%E1%BB%A7+Thi%C3%AAm+Lakeview+1/',
          origin: {
            id: 'short-1',
            label: 'Thủ Thiêm Lakeview 1',
            lat: 10.7791592,
            lng: 106.723533,
            source: 'maps_url',
          },
        },
      }),
    },
  });
  shortHarness.actions.onPasteMapsUrl('https://maps.app.goo.gl/6j6YFx3KWeLVGr9f8');
  await flushAsync();
  assert.equal(
    shortHarness.getState().origins.some((o) => o.label === 'Thủ Thiêm Lakeview 1'),
    true,
  );
  assert.equal(shortHarness.getState().error, null);
});
