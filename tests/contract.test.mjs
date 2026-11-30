import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { buildDirectionsMapsUrl, buildPlaceMapsUrl } from '../src/ui/googleMapsLinks.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const contractSrc = fs.readFileSync(path.join(ROOT, 'src/contracts/midspot.ts'), 'utf8');

test('PRO_ALLOWED_PLACE_FIELDS excludes all Enterprise and wildcard fields', () => {
  const allowedMatch = contractSrc.match(/PRO_ALLOWED_PLACE_FIELDS\s*=\s*\[([\s\S]*?)\]\s*as const/);
  assert.ok(allowedMatch, 'PRO_ALLOWED_PLACE_FIELDS array must exist');
  const allowed = Array.from(allowedMatch[1].matchAll(/'([^']+)'/g), (m) => m[1]);

  const forbidden = [
    '*',
    'places.rating',
    'places.userRatingCount',
    'places.currentOpeningHours',
    'places.regularOpeningHours',
    'places.priceLevel',
    'places.parkingOptions',
    'places.photos',
    'places.internationalPhoneNumber',
  ];

  assert.ok(allowed.length >= 6, 'PRO_ALLOWED_PLACE_FIELDS must contain core Pro/Essentials fields');
  for (const field of forbidden) {
    assert.ok(!allowed.includes(field), `Forbidden Enterprise/wildcard field leaked into Pro mask: ${field}`);
  }
});

test('Route Matrix limits clamp elements to <= 20', () => {
  const maxOrigins = Number(contractSrc.match(/MAX_EXACT_ETA_ORIGINS:\s*(\d+)/)?.[1]);
  const maxVenues = Number(contractSrc.match(/MAX_EXACT_ETA_VENUES:\s*(\d+)/)?.[1]);
  const maxElements = Number(contractSrc.match(/MAX_ROUTE_MATRIX_ELEMENTS:\s*(\d+)/)?.[1]);

  assert.ok(maxOrigins <= 5, 'MAX_EXACT_ETA_ORIGINS must be <= 5');
  assert.ok(maxVenues <= 4, 'MAX_EXACT_ETA_VENUES must be <= 4');
  assert.equal(maxOrigins * maxVenues, maxElements);
  assert.ok(maxElements <= 20, 'MAX_ROUTE_MATRIX_ELEMENTS must be <= 20');
});

test('All 13 MIDSPOT_TEST_IDS keys are locked and BYOK fields are removed from contract', () => {
  const expectedKeys = [
    'originInput',
    'originChip',
    'categoryPillPrefix',
    'findMidpointBtn',
    'exactEtaBtn',
    'mapCanvas',
    'venueCard',
    'etaBreakdown',
    'copyZaloBtn',
    'openGmapsBtn',
    'emptyState',
    'errorState',
    'quotaFallbackBanner',
  ];
  for (const k of expectedKeys) {
    assert.ok(contractSrc.includes(`${k}:`), `Missing MIDSPOT_TEST_IDS key: ${k}`);
  }
  for (const removed of ['byokToggleBtn', 'onSetByokKey', 'hasByokKey', 'byokExtras']) {
    assert.ok(!contractSrc.includes(removed), `Removed BYOK symbol still present in contract: ${removed}`);
  }
});

test('Zero navigator.geolocation or non-Google map libraries in src/', () => {
  const srcFiles = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) srcFiles.push(full);
    }
  }
  walk(path.join(ROOT, 'src'));

  for (const file of srcFiles) {
    const content = fs.readFileSync(file, 'utf8');
    assert.ok(!content.includes('navigator.geolocation'), `Forbidden navigator.geolocation in ${file}`);
    assert.ok(!/maplibre|leaflet/i.test(content), `Forbidden non-Google map library in ${file}`);
    assert.ok(!/[?&]cid=\d{1,8}(?:&|$)/.test(content), `Synthetic ?cid= placeholder in ${file}`);
    assert.ok(!content.includes('destination_place_id=mock-'), `Synthetic destination_place_id=mock- in ${file}`);
  }
});

test('Outbound Google Maps links resolve real addresses for mocks and preserve real Place IDs', () => {
  const fixturesSrc = fs.readFileSync(path.join(ROOT, 'src/mocks/midspotFixtures.ts'), 'utf8');
  assert.equal((fixturesSrc.match(/buildPlaceMapsUrl\(/g) ?? []).length, 3, 'All 3 mock venues must use buildPlaceMapsUrl');
  assert.equal((fixturesSrc.match(/buildDirectionsMapsUrl\(/g) ?? []).length, 3, 'All 3 mock venues must use buildDirectionsMapsUrl');

  for (const [idx, venue] of [
    { name: 'Okkio', shortAddress: '41/1 Phạm Ngọc Thạch, Q.3' },
    { name: 'The Workshop Coffee', shortAddress: '27 Ngô Đức Kế, Bến Nghé, Q.1' },
    { name: 'Sori Cafe & More', shortAddress: '20 Tú Xương, Võ Thị Sáu, Q.3' },
  ].entries()) {
    const mockVenue = {
      placeId: `mock-place-0${idx + 1}`,
      name: venue.name,
      shortAddress: venue.shortAddress,
      lat: 10.78,
      lng: 106.69,
      googleMapsUri: '',
    };
    const placeUrl = buildPlaceMapsUrl(mockVenue, 'hcmc');
    const dirUrl = buildDirectionsMapsUrl(mockVenue, 'hcmc');
    assert.ok(placeUrl.startsWith('https://www.google.com/maps/search/?api=1&'), placeUrl);
    assert.ok(placeUrl.includes(encodeURIComponent(venue.name).replace(/%20/g, '+')), placeUrl);
    assert.ok(placeUrl.includes(encodeURIComponent(venue.shortAddress).replace(/%20/g, '+')), placeUrl);
    assert.ok(!dirUrl.includes('destination_place_id='), dirUrl);
    assert.ok(dirUrl.startsWith('https://www.google.com/maps/dir/?api=1&'), dirUrl);
    assert.ok(dirUrl.includes(encodeURIComponent(venue.name).replace(/%20/g, '+')), dirUrl);
  }

  const realVenue = {
    placeId: 'ChIJN1t_tDeuEmsRUsoyG83frY4',
    name: 'Real Cafe',
    shortAddress: '42 Phạm Ngọc Thạch, Q.3',
    lat: 10.7844,
    lng: 106.6952,
    googleMapsUri: 'https://maps.google.com/?cid=102030405060708090',
  };
  assert.equal(buildPlaceMapsUrl(realVenue, 'hcmc'), realVenue.googleMapsUri);
  const realDir = buildDirectionsMapsUrl(realVenue, 'hcmc');
  assert.ok(realDir.includes('destination=10.7844%2C106.6952'));
  assert.ok(realDir.includes('destination_place_id=ChIJN1t_tDeuEmsRUsoyG83frY4'));
});

test('AC-13 VIETMAP integration is strictly gated to previewEstimate mode only', () => {
  const shellSrc = fs.readFileSync(path.join(ROOT, 'src/ui/MidspotShell.tsx'), 'utf8');
  assert.ok(
    shellSrc.includes('const useVietmap = Boolean(previewEstimate) && hasVietmapTilemapKey'),
    'useVietmap must require previewEstimate',
  );
  assert.ok(
    shellSrc.includes('Boolean(previewEstimate) && useVietmap'),
    'VietmapMeetingRoutes must require previewEstimate && useVietmap',
  );
});
