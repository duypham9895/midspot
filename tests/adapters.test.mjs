import assert from 'node:assert/strict';
import test from 'node:test';
import { createAutocompleteController } from '../src/adapters/autocompleteAdapter.ts';
import { createPulseTracker } from '../src/adapters/pulseTracker.ts';
import { createWorkerClient } from '../src/adapters/workerClient.ts';
import { CURATED_PRESETS } from '../src/mocks/midspotFixtures.ts';

test('AC-02 Autocomplete skips remote on < 3 chars, enforces 400ms debounce, reuses & rotates UUID sessionToken', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });

  const remoteCalls = [];
  const resolveCalls = [];
  let tokenIndex = 0;
  const controller = createAutocompleteController({
    getCity: () => 'hcmc',
    getPresets: (city) => CURATED_PRESETS[city],
    uuidFactory: () => `uuid-token-${++tokenIndex}`,
    fetchRemote: async (params) => {
      remoteCalls.push(params);
      return {
        ok: true,
        data: {
          suggestions: [{ placeId: 'ChIJplace123456', label: 'Bitexco', secondaryText: 'Q.1' }],
        },
      };
    },
    resolveRemote: async (params) => {
      resolveCalls.push(params);
      return {
        ok: true,
        data: {
          origin: {
            id: 'place-1',
            label: 'Bitexco',
            lat: 10.7717,
            lng: 106.7044,
            source: 'autocomplete',
            placeId: params.placeId,
          },
        },
      };
    },
  });

  let latest = null;
  // < 3 chars -> filters local presets only, 0 remote calls even after debounce
  controller.search('Q1', (res) => {
    latest = res;
  });
  assert.ok(latest.localSuggestions.length >= 1);
  t.mock.timers.tick(500);
  await Promise.resolve();
  assert.equal(remoteCalls.length, 0);

  // >= 3 chars -> 0 calls before 400ms, 1 call after 400ms
  controller.search('Bitex', (res) => {
    latest = res;
  });
  t.mock.timers.tick(350);
  assert.equal(remoteCalls.length, 0);
  t.mock.timers.tick(60);
  await Promise.resolve();
  assert.equal(remoteCalls.length, 1);
  assert.equal(remoteCalls[0].sessionToken, 'uuid-token-1');

  // Subsequent typing reuses same sessionToken
  controller.search('Bitexco', (res) => {
    latest = res;
  });
  t.mock.timers.tick(450);
  await Promise.resolve();
  assert.equal(remoteCalls.length, 2);
  assert.equal(remoteCalls[1].sessionToken, 'uuid-token-1');
  assert.equal(latest.remoteSuggestions[0].placeId, 'ChIJplace123456');

  // Selecting suggestion uses same sessionToken then resets it to null for next session
  const resolved = await controller.selectRemoteSuggestion('ChIJplace123456');
  assert.equal(resolved.ok, true);
  assert.equal(resolveCalls[0].sessionToken, 'uuid-token-1');
  assert.equal(controller.getSessionToken(), null);

  // Next search generates a brand new sessionToken
  controller.search('Landmark', () => {});
  t.mock.timers.tick(450);
  await Promise.resolve();
  assert.equal(remoteCalls[2].sessionToken, 'uuid-token-2');
  controller.dispose();
});

test('AC-06 & AC-08 workerClient clamps Route Matrix origins client-side and maps errors to Embed fallback', async () => {
  let capturedBody = null;
  const client = createWorkerClient({
    fetchFn: async (_url, init) => {
      capturedBody = JSON.parse(init.body);
      return new Response(
        JSON.stringify({ error: { code: 'QUOTA_EXCEEDED', recoverableToEmbed: true }, fallbackToEmbed: true }),
        { status: 429 },
      );
    },
  });

  const origins = CURATED_PRESETS.hcmc; // 8 origins
  const venues = Array.from({ length: 6 }, (_, i) => ({
    placeId: `v-${i}`,
    name: `Venue ${i}`,
    shortAddress: 'Addr',
    lat: 10.78,
    lng: 106.7,
    primaryType: 'cafe',
    googleMapsUri: 'https://maps.google.com/?cid=1000000001',
    directionsUrl: 'https://www.google.com/maps/dir/?api=1&destination=10.78,106.7',
    etas: [],
    maxMinutes: 0,
    spreadMinutes: 0,
    totalMinutes: 0,
  }));

  const quotaRes = await client.fetchExactEta({
    city: 'hcmc',
    origins,
    venues,
    turnstileToken: 'tok',
  });
  assert.equal(capturedBody.origins.length, 5);
  assert.equal(capturedBody.venues.length, 4);
  assert.equal(quotaRes.ok, false);
  assert.equal(quotaRes.error.code, 'QUOTA_EXCEEDED');
  assert.equal(quotaRes.error.recoverableToEmbed, true);
  assert.equal(quotaRes.fallbackToEmbed, true);

  const networkClient = createWorkerClient({
    fetchFn: async () => {
      throw new Error('offline');
    },
  });
  const netRes = await networkClient.searchVenues({
    city: 'hcmc',
    midpoint: { lat: 10.78, lng: 106.7 },
    categoryId: 'cafe',
    includedTypes: ['cafe'],
    customQuery: '',
    turnstileToken: 'tok',
  });
  assert.equal(netRes.ok, false);
  assert.equal(netRes.error.code, 'NETWORK_ERROR');
  assert.equal(netRes.fallbackToEmbed, true);
});

test('AC-16 pulseTracker strips PII, stays silent while visible, and flushes keepalive batch on hidden', async () => {
  const sent = [];
  const listeners = new Map();
  const fakeDoc = {
    visibilityState: 'visible',
    addEventListener: (type, cb) => listeners.set(type, cb),
    removeEventListener: (type) => listeners.delete(type),
  };

  const tracker = createPulseTracker({
    doc: fakeDoc,
    fetchFn: async (url, init) => {
      sent.push({ url: String(url), init });
      return new Response(null, { status: 204 });
    },
  });

  const detach = tracker.attach();
  tracker.track('midpoint_searched', {
    origin_count: 3,
    category_id: 'cafe',
    map_mode: 'dynamic',
    lat: 10.77,
    lng: 106.69,
    address: 'Home',
    customQuery: 'bí mật',
  });

  // Still visible -> 0 network requests
  assert.equal(sent.length, 0);
  const buffered = tracker.getBufferedEvents();
  assert.equal(buffered.length, 1);
  assert.deepEqual(buffered[0].props, {
    origin_count: 3,
    category_id: 'cafe',
    map_mode: 'dynamic',
  });

  // visibilitychange while still 'visible' -> 0 requests
  listeners.get('visibilitychange')();
  assert.equal(sent.length, 0);

  // visibilitychange -> 'hidden' -> 1 keepalive POST /v1/pulse
  fakeDoc.visibilityState = 'hidden';
  listeners.get('visibilitychange')();
  await Promise.resolve();
  assert.equal(sent.length, 1);
  assert.equal(sent[0].url, '/v1/pulse');
  assert.equal(sent[0].init.keepalive, true);
  assert.equal(tracker.getBufferedEvents().length, 0);

  detach();
  assert.equal(listeners.size, 0);
});
