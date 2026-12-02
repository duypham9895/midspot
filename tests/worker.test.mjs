import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { PRO_ALLOWED_PLACE_FIELDS } from '../src/contracts/midspot.ts';
import { handleWorkerRequest } from '../worker/index.ts';

const ROOT = path.resolve(import.meta.dirname, '..');

function makeEnv(overrides = {}) {
  return {
    GOOGLE_MAPS_SERVER_KEY: 'test-server-key-not-real',
    TURNSTILE_SECRET: 'test-turnstile-secret-not-real',
    TURNSTILE_HOSTNAMES: 'midspot.workers.dev',
    DAILY_IP_SEARCH_LIMIT: '10',
    ...overrides,
  };
}

function makeOrigin(id, label, lat, lng) {
  return { id, label, lat, lng, source: 'preset' };
}

function makeVenue(id, name, lat, lng) {
  return {
    placeId: id,
    name,
    shortAddress: `${name} Addr`,
    lat,
    lng,
    primaryType: 'cafe',
    googleMapsUri: `https://maps.google.com/?cid=1000000000${id.length}`,
    directionsUrl: '',
    etas: [],
    maxMinutes: 0,
    spreadMinutes: 0,
    totalMinutes: 0,
  };
}

test('AC-03 & AC-05 /api/search routes presets to searchNearby & custom to searchText with strict Pro FieldMask', async () => {
  const calls = [];
  const fetchFn = async (url, init) => {
    calls.push({ url: String(url), init });
    if (String(url).includes('turnstile/v0/siteverify')) {
      return new Response(
        JSON.stringify({
          success: true,
          action: 'midpoint_search',
          hostname: 'midspot.workers.dev',
        }),
        { status: 200 },
      );
    }
    return new Response(
      JSON.stringify({
        places: [
          {
            id: 'ChIJN1t_tDeuEmsRUsoyG83frY4',
            displayName: { text: 'Okkio' },
            formattedAddress: '41/1 Phạm Ngọc Thạch, Q.3',
            location: { latitude: 10.7845, longitude: 106.6932 },
            primaryType: 'cafe',
            businessStatus: 'OPERATIONAL',
            googleMapsUri: 'https://maps.google.com/?cid=102030405060708090',
          },
        ],
      }),
      { status: 200 },
    );
  };

  const presetRes = await handleWorkerRequest(
    new Request('https://midspot.workers.dev/api/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.10' },
      body: JSON.stringify({
        city: 'hcmc',
        midpoint: { lat: 10.78, lng: 106.70 },
        categoryId: 'cafe',
        includedTypes: ['cafe', 'coffee_shop'],
        customQuery: '',
        turnstileToken: 'valid-token',
      }),
    }),
    makeEnv(),
    undefined,
    { fetchFn, now: () => 1_700_000_000_000, dailyCounter: new Map() },
  );

  assert.equal(presetRes.status, 200);
  assert.equal(presetRes.headers.get('Cache-Control'), 'no-store');
  const presetData = await presetRes.json();
  assert.equal(presetData.venues.length, 1);
  assert.equal(presetData.venues[0].name, 'Okkio');
  assert.ok(presetData.venues[0].directionsUrl.includes('destination_place_id=ChIJN1t_tDeuEmsRUsoyG83frY4'));

  const nearbyCall = calls.find((c) => c.url.includes(':searchNearby'));
  assert.ok(nearbyCall, 'Preset category must call Places searchNearby');
  assert.equal(nearbyCall.init.headers['X-Goog-FieldMask'], PRO_ALLOWED_PLACE_FIELDS.join(','));
  const nearbyBody = JSON.parse(nearbyCall.init.body);
  assert.deepEqual(nearbyBody.includedTypes, ['cafe', 'coffee_shop']);

  calls.length = 0;
  const customRes = await handleWorkerRequest(
    new Request('https://midspot.workers.dev/api/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.10' },
      body: JSON.stringify({
        city: 'hcmc',
        midpoint: { lat: 10.78, lng: 106.70 },
        categoryId: 'custom',
        includedTypes: [],
        customQuery: 'bún đậu',
        turnstileToken: 'valid-token',
      }),
    }),
    makeEnv(),
    undefined,
    { fetchFn, now: () => 1_700_000_000_000, dailyCounter: new Map() },
  );

  assert.equal(customRes.status, 200);
  const textCall = calls.find((c) => c.url.includes(':searchText'));
  assert.ok(textCall, 'Custom category must call Places searchText');
  assert.equal(textCall.init.headers['X-Goog-FieldMask'], PRO_ALLOWED_PLACE_FIELDS.join(','));
  assert.equal(JSON.parse(textCall.init.body).textQuery, 'bún đậu');
});

test('AC-06 /api/exact-eta clamps 8 origins x 6 venues to 5 x 4 (20 elements) with DRIVE TRAFFIC_UNAWARE', async () => {
  let matrixBody = null;
  const fetchFn = async (url, init) => {
    if (String(url).includes('turnstile/v0/siteverify')) {
      return new Response(
        JSON.stringify({ success: true, action: 'exact_eta', hostname: 'midspot.workers.dev' }),
        { status: 200 },
      );
    }
    matrixBody = JSON.parse(init.body);
    return new Response(
      JSON.stringify([
        {
          originIndex: 0,
          destinationIndex: 0,
          duration: '720s',
          distanceMeters: 4200,
          condition: 'ROUTE_EXISTS',
        },
      ]),
      { status: 200 },
    );
  };

  const origins = [
    makeOrigin('o1', 'Q1', 10.7725, 106.6980),
    makeOrigin('o2', 'Q3', 10.7827, 106.6959),
    makeOrigin('o3', 'Thao Dien', 10.8037, 106.7335),
    makeOrigin('o4', 'Q7', 10.7294, 106.7176),
    makeOrigin('o5', 'Hang Xanh', 10.8015, 106.7115),
    makeOrigin('o6', 'Tan Son Nhat', 10.8185, 106.6588),
    makeOrigin('o7', 'Phu Nhuan', 10.7995, 106.6873),
    makeOrigin('o8', 'Thu Duc', 10.8498, 106.7740),
  ];
  const venues = Array.from({ length: 6 }, (_, i) => makeVenue(`v-${i}`, `Cafe ${i}`, 10.78, 106.70));

  const res = await handleWorkerRequest(
    new Request('https://midspot.workers.dev/api/exact-eta', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.11' },
      body: JSON.stringify({ city: 'hcmc', origins, venues, turnstileToken: 'ok-token' }),
    }),
    makeEnv(),
    undefined,
    { fetchFn, now: () => 1_700_000_000_000, dailyCounter: new Map() },
  );

  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.reducedFromCount, 8);
  assert.equal(data.elementCount, 20);
  assert.equal(data.originIdsUsed.length, 5);
  assert.equal(matrixBody.origins.length, 5);
  assert.equal(matrixBody.destinations.length, 4);
  assert.equal(matrixBody.travelMode, 'DRIVE');
  assert.equal(matrixBody.routingPreference, 'TRAFFIC_UNAWARE');
  assert.equal(data.entries[0].durationMinutes, 12);
  assert.equal(data.entries[0].distanceKm, 4.2);
  assert.equal(data.entries[0].source, 'drive_essentials');
});

test('AC-07 Turnstile rejection and daily IP rate limit block Google API calls', async () => {
  let googleCalls = 0;
  const fetchFn = async (url) => {
    if (String(url).includes('places.googleapis.com')) googleCalls += 1;
    if (String(url).includes('siteverify')) {
      return new Response(
        JSON.stringify({ success: false, 'error-codes': ['invalid-input-response'] }),
        { status: 200 },
      );
    }
    return new Response('{}', { status: 200 });
  };

  // Missing token -> 403, 0 Google calls
  const missingTokenRes = await handleWorkerRequest(
    new Request('https://midspot.workers.dev/api/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        city: 'hcmc',
        midpoint: { lat: 10.78, lng: 106.70 },
        categoryId: 'cafe',
        includedTypes: ['cafe'],
      }),
    }),
    makeEnv(),
    undefined,
    { fetchFn, dailyCounter: new Map() },
  );
  assert.equal(missingTokenRes.status, 403);
  const missingData = await missingTokenRes.json();
  assert.equal(missingData.error.code, 'TURNSTILE_REQUIRED');
  assert.equal(googleCalls, 0);

  // Wrong hostname -> 403, 0 Google calls
  const wrongHostRes = await handleWorkerRequest(
    new Request('https://midspot.workers.dev/api/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        city: 'hcmc',
        midpoint: { lat: 10.78, lng: 106.70 },
        categoryId: 'cafe',
        includedTypes: ['cafe'],
        turnstileToken: 'some-token',
      }),
    }),
    makeEnv(),
    undefined,
    {
      fetchFn: async (url) => {
        if (String(url).includes('places.googleapis.com')) googleCalls += 1;
        return new Response(
          JSON.stringify({ success: true, action: 'midpoint_search', hostname: 'evil.example' }),
          { status: 200 },
        );
      },
      dailyCounter: new Map(),
    },
  );
  assert.equal(wrongHostRes.status, 403);
  assert.equal(googleCalls, 0);

  // Rate limiter failure -> 429 RATE_LIMITED, fallbackToEmbed: true, 0 Google calls
  const rateLimitedRes = await handleWorkerRequest(
    new Request('https://midspot.workers.dev/api/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '198.51.100.7' },
      body: JSON.stringify({
        city: 'hcmc',
        midpoint: { lat: 10.78, lng: 106.70 },
        categoryId: 'cafe',
        includedTypes: ['cafe'],
        turnstileToken: 'valid-token',
      }),
    }),
    makeEnv({
      MY_RATE_LIMITER: { limit: async () => ({ success: false }) },
    }),
    undefined,
    {
      fetchFn: async (url) => {
        if (String(url).includes('places.googleapis.com')) googleCalls += 1;
        return new Response(
          JSON.stringify({ success: true, action: 'midpoint_search', hostname: 'midspot.workers.dev' }),
          { status: 200 },
        );
      },
      dailyCounter: new Map(),
    },
  );
  assert.equal(rateLimitedRes.status, 429);
  const limitedData = await rateLimitedRes.json();
  assert.equal(limitedData.error.code, 'RATE_LIMITED');
  assert.equal(limitedData.fallbackToEmbed, true);
  assert.equal(googleCalls, 0);
});

test('AC-08 Google 429 / RESOURCE_EXHAUSTED degrades cleanly to QUOTA_EXCEEDED + Embed fallback', async () => {
  const fetchFn = async (url) => {
    if (String(url).includes('siteverify')) {
      return new Response(
        JSON.stringify({ success: true, action: 'midpoint_search', hostname: 'midspot.workers.dev' }),
        { status: 200 },
      );
    }
    return new Response(JSON.stringify({ error: { status: 'RESOURCE_EXHAUSTED' } }), { status: 429 });
  };

  const res = await handleWorkerRequest(
    new Request('https://midspot.workers.dev/api/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.50' },
      body: JSON.stringify({
        city: 'hcmc',
        midpoint: { lat: 10.78, lng: 106.70 },
        categoryId: 'cafe',
        includedTypes: ['cafe'],
        turnstileToken: 'ok',
      }),
    }),
    makeEnv(),
    undefined,
    { fetchFn, dailyCounter: new Map() },
  );

  assert.equal(res.status, 429);
  const data = await res.json();
  assert.equal(data.error.code, 'QUOTA_EXCEEDED');
  assert.equal(data.error.recoverableToEmbed, true);
  assert.equal(data.fallbackToEmbed, true);
});

test('AC-16 /v1/pulse strips PII and writes anonymous Analytics Engine points; banned tracker paths return 404', async () => {
  const written = [];
  const env = makeEnv({
    PULSE_AE: {
      writeDataPoint: (dp) => written.push(dp),
    },
  });

  const pulseRes = await handleWorkerRequest(
    new Request('https://midspot.workers.dev/v1/pulse', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        events: [
          {
            name: 'midpoint_searched',
            props: {
              origin_count: 4,
              category_id: 'cafe',
              map_mode: 'dynamic',
              lat: 10.77,
              lng: 106.7,
              address: '123 Secret St',
              customQuery: 'nha rieng',
              key_mode: 'byok',
            },
          },
        ],
      }),
    }),
    env,
  );
  assert.equal(pulseRes.status, 204);
  assert.equal(pulseRes.headers.get('Cache-Control'), 'no-store');
  assert.equal(written.length, 1);
  assert.deepEqual(written[0].blobs, ['midpoint_searched', 'cafe']);
  assert.deepEqual(written[0].doubles, [4]);
  const serialized = JSON.stringify(written);
  assert.ok(!serialized.includes('10.77'));
  assert.ok(!serialized.includes('Secret St'));
  assert.ok(!serialized.includes('nha rieng'));
  assert.ok(!serialized.includes('byok'));

  for (const banned of ['/collect', '/event', '/track', '/beacon', '/metrics', '/api/event']) {
    const res = await handleWorkerRequest(
      new Request(`https://midspot.workers.dev${banned}`, { method: 'POST' }),
      env,
    );
    assert.equal(res.status, 404, `${banned} must return 404`);
  }
});

test('AC-13 Worker code never caches Places/Routes in KV/Cache or imports forbidden libraries', () => {
  const workerDir = path.join(ROOT, 'worker');
  for (const entry of fs.readdirSync(workerDir)) {
    const content = fs.readFileSync(path.join(workerDir, entry), 'utf8');
    assert.ok(!/KVNamespace|caches\.default|put\(/.test(content), `Forbidden KV/cache usage in worker/${entry}`);
    assert.ok(!/navigator\.geolocation|maplibre|leaflet/i.test(content), `Forbidden lib in worker/${entry}`);
  }
});

test('S4 regressions: null pulse -> 400, enum filter, malformed exact-eta -> 400, bad upstream JSON -> 502, shared paid key & 404 API fallback', async () => {
  const written = [];
  const rateKeys = [];
  const env = makeEnv({
    PULSE_AE: { writeDataPoint: (dp) => written.push(dp) },
    ASSETS: { fetch: async () => new Response('SPA', { status: 200 }) },
    MY_RATE_LIMITER: {
      limit: async ({ key }) => {
        rateKeys.push(key);
        return { success: true };
      },
    },
  });

  // null JSON to /v1/pulse -> 400
  const nullPulse = await handleWorkerRequest(
    new Request('https://midspot.workers.dev/v1/pulse', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: 'null',
    }),
    env,
  );
  assert.equal(nullPulse.status, 400);

  // Invalid category_id enum stripped cleanly
  await handleWorkerRequest(
    new Request('https://midspot.workers.dev/v1/pulse', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        events: [{ name: 'midpoint_searched', props: { origin_count: 2, category_id: 'secret_query' } }],
      }),
    }),
    env,
  );
  assert.equal(written.length, 1);
  assert.equal(written[0].blobs[1], '');

  // Unknown /api/* path returns JSON 404 instead of SPA ASSETS HTML
  const unknownApi = await handleWorkerRequest(
    new Request('https://midspot.workers.dev/api/unknown', { method: 'GET' }),
    env,
  );
  assert.equal(unknownApi.status, 404);

  // Non-JSON upstream 200 -> 502 JSON error cleanly
  const badUpstream = await handleWorkerRequest(
    new Request('https://midspot.workers.dev/api/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.88' },
      body: JSON.stringify({
        city: 'hcmc',
        midpoint: { lat: 10.78, lng: 106.7 },
        categoryId: 'cafe',
        includedTypes: ['cafe'],
        turnstileToken: 'tok',
      }),
    }),
    env,
    undefined,
    {
      fetchFn: async (url) => {
        if (String(url).includes('siteverify')) {
          return new Response(JSON.stringify({ success: true, action: 'midpoint_search', hostname: 'midspot.workers.dev' }), { status: 200 });
        }
        return new Response('<html>oops</html>', { status: 200 });
      },
      dailyCounter: new Map(),
    },
  );
  assert.equal(badUpstream.status, 502);

  // Malformed exact-eta origins -> 400
  const malformedEta = await handleWorkerRequest(
    new Request('https://midspot.workers.dev/api/exact-eta', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.88' },
      body: JSON.stringify({
        city: 'hcmc',
        origins: [null, { id: 'o2', lat: 'bad', lng: 106.7 }],
        venues: [makeVenue('v1', 'Okkio', 10.78, 106.7)],
        turnstileToken: 'tok',
      }),
    }),
    env,
    undefined,
    {
      fetchFn: async () => new Response(JSON.stringify({ success: true, action: 'exact_eta', hostname: 'midspot.workers.dev' }), { status: 200 }),
      dailyCounter: new Map(),
    },
  );
  assert.equal(malformedEta.status, 400);

  // Shared paid: rate-limit key used across both /api/search and /api/exact-eta
  assert.equal(rateKeys.length, 2);
  assert.ok(rateKeys[0].startsWith('paid:'));
  assert.equal(rateKeys[0], rateKeys[1]);

  // /api/autocomplete + /api/place-point happy paths with sessionToken
  const acCalls = [];
  const acFetch = async (url, init) => {
    acCalls.push({ url: String(url), init });
    if (String(url).includes(':autocomplete')) {
      return new Response(
        JSON.stringify({
          suggestions: [
            { placePrediction: { placeId: 'ChIJ_AC_1234', structuredFormat: { mainText: { text: 'Bitexco' }, secondaryText: { text: 'Q.1' } } } },
          ],
        }),
        { status: 200 },
      );
    }
    return new Response(
      JSON.stringify({ id: 'ChIJ_AC_1234', displayName: { text: 'Bitexco' }, location: { latitude: 10.7717, longitude: 106.7044 } }),
      { status: 200 },
    );
  };

  const acRes = await handleWorkerRequest(
    new Request('https://midspot.workers.dev/api/autocomplete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.88' },
      body: JSON.stringify({ input: 'Bitex', city: 'hcmc', sessionToken: 'uuid-s1' }),
    }),
    env,
    undefined,
    { fetchFn: acFetch, dailyCounter: new Map() },
  );
  assert.equal(acRes.status, 200);
  const acData = await acRes.json();
  assert.equal(acData.suggestions[0].placeId, 'ChIJ_AC_1234');

  const ptRes = await handleWorkerRequest(
    new Request('https://midspot.workers.dev/api/place-point', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.88' },
      body: JSON.stringify({ placeId: 'ChIJ_AC_1234', sessionToken: 'uuid-s1' }),
    }),
    env,
    undefined,
    { fetchFn: acFetch, dailyCounter: new Map() },
  );
  assert.equal(ptRes.status, 200);
  const ptData = await ptRes.json();
  assert.equal(ptData.origin.source, 'autocomplete');
  assert.equal(ptData.origin.lat, 10.7717);
  assert.ok(acCalls[1].url.includes('sessionToken=uuid-s1'));
});

test('/api/resolve-short-url expands maps.app.goo.gl links, handles consent redirect, enforces SSRF allowlist & rate limit', async () => {
  const env = makeEnv();
  const expandedUrl =
    'https://www.google.com/maps/place/Th%E1%BB%A7+Thi%C3%AAm+Lakeview+1/@10.7789188,106.7237575,20.25z/data=!4m6!3m5!1s0xa9144d50c34f2f0d:0x3ab2ab61075ef557!8m2!3d10.7791592!4d106.723533!16s%2Fg%2F11w8gpd271';

  const fetchedUrls = [];
  const shortRes = await handleWorkerRequest(
    new Request('https://midspot.workers.dev/api/resolve-short-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.70' },
      body: JSON.stringify({ url: 'https://maps.app.goo.gl/6j6YFx3KWeLVGr9f8' }),
    }),
    env,
    undefined,
    {
      dailyCounter: new Map(),
      fetchFn: async (url, init) => {
        fetchedUrls.push({ url: String(url), redirect: init?.redirect });
        return new Response(null, { status: 302, headers: { Location: expandedUrl } });
      },
    },
  );
  assert.equal(shortRes.status, 200);
  const shortData = await shortRes.json();
  assert.equal(shortData.origin.label, 'Thủ Thiêm Lakeview 1');
  assert.ok(Math.abs(shortData.origin.lat - 10.7791592) < 1e-6);
  assert.ok(Math.abs(shortData.origin.lng - 106.723533) < 1e-6);
  assert.equal(shortData.origin.source, 'maps_url');
  assert.equal(fetchedUrls[0].redirect, 'manual');

  // Consent intermediate redirect
  const consentRes = await handleWorkerRequest(
    new Request('https://midspot.workers.dev/api/resolve-short-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.71' },
      body: JSON.stringify({ url: 'https://goo.gl/maps/abc123' }),
    }),
    env,
    undefined,
    {
      dailyCounter: new Map(),
      fetchFn: async () =>
        new Response(null, {
          status: 302,
          headers: {
            Location: `https://consent.google.com/m?continue=${encodeURIComponent(expandedUrl)}`,
          },
        }),
    },
  );
  assert.equal(consentRes.status, 200);
  const consentData = await consentRes.json();
  assert.equal(consentData.origin.label, 'Thủ Thiêm Lakeview 1');

  // SSRF initial URL & redirect blocking (must never fetch disallowed hosts)
  const blockedFetches = [];
  for (const badUrl of [
    'https://evil.com/maps',
    'http://169.254.169.254/latest/meta-data/',
    'https://maps.app.goo.gl@evil.com/abc',
  ]) {
    const blocked = await handleWorkerRequest(
      new Request('https://midspot.workers.dev/api/resolve-short-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.72' },
        body: JSON.stringify({ url: badUrl }),
      }),
      env,
      undefined,
      {
        dailyCounter: new Map(),
        fetchFn: async (u) => {
          blockedFetches.push(String(u));
          return new Response(null, { status: 200 });
        },
      },
    );
    assert.equal(blocked.status, 400);
  }
  assert.equal(blockedFetches.length, 0);

  // SSRF redirect to disallowed host rejected at 422
  const evilRedirect = await handleWorkerRequest(
    new Request('https://midspot.workers.dev/api/resolve-short-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.73' },
      body: JSON.stringify({ url: 'https://maps.app.goo.gl/6j6YFx3KWeLVGr9f8' }),
    }),
    env,
    undefined,
    {
      dailyCounter: new Map(),
      fetchFn: async () => new Response(null, { status: 302, headers: { Location: 'https://evil.com/steal' } }),
    },
  );
  assert.equal(evilRedirect.status, 422);

  // Rate limit enforced on /api/resolve-short-url
  const limitedEnv = {
    ...env,
    MY_RATE_LIMITER: { limit: async () => ({ success: false }) },
  };
  const rateBlocked = await handleWorkerRequest(
    new Request('https://midspot.workers.dev/api/resolve-short-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.74' },
      body: JSON.stringify({ url: 'https://maps.app.goo.gl/6j6YFx3KWeLVGr9f8' }),
    }),
    limitedEnv,
  );
  assert.equal(rateBlocked.status, 429);
});

test('/api/road-routes returns curved street geometry, calibrates car vs motorcycle, falls back to backup mirror, and rejects invalid/limited requests', async () => {
  const env = makeEnv();
  const streetGeometry = [
    [106.7176, 10.7294],
    [106.7155, 10.7412],
    [106.7118, 10.7534],
    [106.7060, 10.7680],
  ];

  // Motorcycle request succeeds on primary OSRM
  const motoRes = await handleWorkerRequest(
    new Request('https://midspot.workers.dev/api/road-routes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.80' },
      body: JSON.stringify({
        vehicle: 'motorcycle',
        destination: { lat: 10.768, lng: 106.706 },
        origins: [{ id: 'q7', lat: 10.7294, lng: 106.7176 }],
      }),
    }),
    env,
    undefined,
    {
      dailyCounter: new Map(),
      fetchFn: async () =>
        new Response(
          JSON.stringify({
            code: 'Ok',
            routes: [{ distance: 5643.5, duration: 407.1, geometry: { coordinates: streetGeometry } }],
          }),
          { status: 200 },
        ),
    },
  );
  assert.equal(motoRes.status, 200);
  const motoData = await motoRes.json();
  assert.equal(motoData.vehicle, 'motorcycle');
  assert.equal(motoData.results.length, 1);
  assert.equal(motoData.results[0].metrics.coordinates.length, 4);
  assert.equal(motoData.results[0].metrics.distanceMeters, 5644);

  // Car calibration is slower than motorcycle on same route, and falls back when primary 503
  const calledHosts = [];
  const carRes = await handleWorkerRequest(
    new Request('https://midspot.workers.dev/api/road-routes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.81' },
      body: JSON.stringify({
        vehicle: 'car',
        destination: { lat: 10.768, lng: 106.706 },
        origins: [{ id: 'q7', lat: 10.7294, lng: 106.7176 }],
      }),
    }),
    env,
    undefined,
    {
      dailyCounter: new Map(),
      fetchFn: async (url) => {
        const u = String(url);
        calledHosts.push(new URL(u).hostname);
        if (u.includes('router.project-osrm.org')) {
          return new Response('unavailable', { status: 503 });
        }
        return new Response(
          JSON.stringify({
            code: 'Ok',
            routes: [{ distance: 5643.5, duration: 407.1, geometry: { coordinates: streetGeometry } }],
          }),
          { status: 200 },
        );
      },
    },
  );
  assert.equal(carRes.status, 200);
  assert.deepEqual(calledHosts, ['router.project-osrm.org', 'routing.openstreetmap.de']);
  const carData = await carRes.json();
  assert.ok(carData.results[0].metrics.durationMillis > motoData.results[0].metrics.durationMillis);

  // If both providers fail, return metrics: null (never a synthetic 2-point straight line)
  const failedUpstreamRes = await handleWorkerRequest(
    new Request('https://midspot.workers.dev/api/road-routes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.82' },
      body: JSON.stringify({
        vehicle: 'car',
        destination: { lat: 10.768, lng: 106.706 },
        origins: [{ id: 'q7', lat: 10.7294, lng: 106.7176 }],
      }),
    }),
    env,
    undefined,
    {
      dailyCounter: new Map(),
      fetchFn: async () => new Response('down', { status: 503 }),
    },
  );
  assert.equal(failedUpstreamRes.status, 200);
  const failedData = await failedUpstreamRes.json();
  assert.equal(failedData.results[0].metrics, null);

  // Invalid payload -> 400; rate limit -> 429
  const badPayload = await handleWorkerRequest(
    new Request('https://midspot.workers.dev/api/road-routes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.83' },
      body: JSON.stringify({ vehicle: 'plane', destination: { lat: 10.7, lng: 106.7 }, origins: [] }),
    }),
    env,
  );
  assert.equal(badPayload.status, 400);

  const limitedEnv = {
    ...env,
    MY_RATE_LIMITER: { limit: async () => ({ success: false }) },
  };
  const rateBlocked = await handleWorkerRequest(
    new Request('https://midspot.workers.dev/api/road-routes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.84' },
      body: JSON.stringify({
        vehicle: 'motorcycle',
        destination: { lat: 10.768, lng: 106.706 },
        origins: [{ id: 'q7', lat: 10.7294, lng: 106.7176 }],
      }),
    }),
    limitedEnv,
  );
  assert.equal(rateBlocked.status, 429);
});
