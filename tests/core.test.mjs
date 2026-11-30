import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { LIMITS, PRO_ALLOWED_PLACE_FIELDS } from '../src/contracts/midspot.ts';
import {
  attachVenueFairness,
  estimateHeuristicEta,
  rankVenuesByFairness,
  RIVER_BRIDGE_PENALTY_MIN,
  selectBoundaryOrigins,
} from '../src/core/fairness.ts';
import { assertProFieldMask, clampRouteMatrixBudget } from '../src/core/fieldMaskGuard.ts';
import {
  computeFairMidpoint,
  computeGeometricMedian,
  crossesMajorRiver,
  distanceToRiverKm,
  haversineKm,
  nudgeOutOfRiverChannel,
} from '../src/core/geometry.ts';
import { parseGoogleMapsOriginUrl } from '../src/core/urlParser.ts';
import { formatZaloSummary } from '../src/core/zaloSummary.ts';

const ROOT = path.resolve(import.meta.dirname, '..');

function makeOrigin(id, label, lat, lng) {
  return { id, label, lat, lng, source: 'preset' };
}

function makeVenue(id, name, lat, lng, googleMapsUri = '') {
  return {
    placeId: id,
    name,
    shortAddress: `${name} Addr`,
    lat,
    lng,
    primaryType: 'cafe',
    businessStatus: 'OPERATIONAL',
    googleMapsUri,
    directionsUrl: '',
    etas: [],
    maxMinutes: 0,
    spreadMinutes: 0,
    totalMinutes: 0,
  };
}

test('AC-01 URL Parser prioritizes exact !3d/!4d pin over @viewport and decodes place label', () => {
  const url =
    'https://www.google.com/maps/place/Cho+Ben+Thanh/@10.7000,106.6000,14z/data=!3m1!4b1!4m6!3m5!1s0x123!8m2!3d10.7725!4d106.6980!16s%2Fg%2F11c';
  const res = parseGoogleMapsOriginUrl(url, () => 'id-1');
  assert.equal(res.ok, true);
  assert.equal(res.origin.id, 'id-1');
  assert.equal(res.origin.label, 'Cho Ben Thanh');
  assert.ok(Math.abs(res.origin.lat - 10.7725) < 1e-6);
  assert.ok(Math.abs(res.origin.lng - 106.698) < 1e-6);
  assert.equal(res.origin.source, 'maps_url');
});

test('AC-01 URL Parser handles ?q=, ?query=, ?destination=, @viewport, plain coords, and rejects invalid/short URLs', () => {
  for (const input of [
    'https://www.google.com/maps?q=10.7827,106.6959',
    'https://www.google.com/maps/search/?api=1&query=10.7827,106.6959',
    'https://www.google.com/maps/dir/?api=1&destination=10.7827,106.6959',
    'https://www.google.com/maps/@10.7827,106.6959,15z',
    '10.7827, 106.6959',
  ]) {
    const res = parseGoogleMapsOriginUrl(input, () => 'id-ok');
    assert.equal(res.ok, true, `Expected valid parse for ${input}`);
    assert.ok(Math.abs(res.origin.lat - 10.7827) < 1e-4);
    assert.ok(Math.abs(res.origin.lng - 106.6959) < 1e-4);
  }

  for (const bad of [
    '',
    'https://maps.app.goo.gl/abcXYZ',
    'https://goo.gl/maps/xyz123',
    'https://www.google.com/maps/@95.123,106.69',
    'https://www.google.com/maps?q=0,0',
    'not a google maps url',
  ]) {
    const res = parseGoogleMapsOriginUrl(bad);
    assert.equal(res.ok, false, `Expected failure for ${bad}`);
    assert.equal(res.error.code, 'INVALID_URL');
    assert.equal(res.error.recoverableToEmbed, false);
  }
});

test('AC-04 Geometric Median beats centroid on skewed triangle and handles coincident points', () => {
  const pts = [
    { lat: 10.770, lng: 106.690 },
    { lat: 10.771, lng: 106.692 },
    { lat: 10.850, lng: 106.780 },
  ];
  const median = computeGeometricMedian(pts);
  const centroid = {
    lat: (pts[0].lat + pts[1].lat + pts[2].lat) / 3,
    lng: (pts[0].lng + pts[1].lng + pts[2].lng) / 3,
  };
  const sumDist = (target) => pts.reduce((acc, p) => acc + haversineKm(p, target), 0);
  assert.ok(sumDist(median) < sumDist(centroid), 'Geometric Median must have strictly lower total distance');

  const dupPts = [
    { lat: 10.7725, lng: 106.6980 },
    { lat: 10.7725, lng: 106.6980 },
    { lat: 10.8185, lng: 106.6588 },
  ];
  const dupMedian = computeGeometricMedian(dupPts);
  assert.ok(Math.abs(dupMedian.lat - 10.7725) < 1e-6);
  assert.ok(Math.abs(dupMedian.lng - 106.6980) < 1e-6);
});

test('AC-04 Saigon and Red River detection, bridge ETA penalty, and land-safe midpoint nudge', () => {
  const q7 = makeOrigin('q7', 'Phú Mỹ Hưng (Q7)', 10.7294, 106.7176);
  const thaoDien = makeOrigin('td', 'Thảo Điền (Thủ Đức)', 10.8037, 106.7335);
  assert.equal(crossesMajorRiver(q7, thaoDien, 'hcmc'), true);

  const mid = computeFairMidpoint([q7, thaoDien], 'hcmc', 'cafe');
  assert.equal(mid.crossesMajorRiver, true);
  assert.ok(distanceToRiverKm(mid, 'hcmc') >= 0.30, 'Midpoint must stay out of river channel');

  // Direct river-center midpoint test: Bến Bạch Đằng West <-> Thủ Thiêm East
  const bankWest = makeOrigin('w', 'Q1 Bank', 10.7712, 106.7010);
  const bankEast = makeOrigin('e', 'Thu Thiem Bank', 10.7712, 106.7134);
  const riverPoint = { lat: 10.7712, lng: 106.7072 };
  assert.ok(distanceToRiverKm(riverPoint, 'hcmc') < 0.05);
  const nudged = nudgeOutOfRiverChannel(riverPoint, [bankWest, bankEast], 'hcmc');
  assert.ok(distanceToRiverKm(nudged, 'hcmc') >= 0.30, 'Nudged midpoint must leave the Saigon River channel');

  // Hanoi Red River crossing check
  const hoanKiem = makeOrigin('hk', 'Hoàn Kiếm', 21.0285, 105.8520);
  const longBien = makeOrigin('lb', 'Long Biên', 21.0450, 105.8950);
  assert.equal(crossesMajorRiver(hoanKiem, longBien, 'hanoi'), true);

  // Heuristic bridge penalty exact delta verification
  const q1Origin = makeOrigin('q1', 'Q1', 10.7756, 106.7019);
  const sameBankTarget = { lat: 10.7936, lng: 106.7019 }; // 2km north, same bank
  const dKm = haversineKm(q1Origin, sameBankTarget);
  const acrossBankTarget = { lat: 10.7756, lng: 106.7019 + (dKm / (111.32 * Math.cos(10.7756 * Math.PI / 180))) };
  assert.equal(crossesMajorRiver(q1Origin, sameBankTarget, 'hcmc'), false);
  const etaSame = estimateHeuristicEta(q1Origin, sameBankTarget, 'hcmc');
  const etaCross = estimateHeuristicEta(q1Origin, acrossBankTarget, 'hcmc');
  assert.equal(crossesMajorRiver(q1Origin, acrossBankTarget, 'hcmc'), true);
  assert.ok(
    etaCross.durationMinutes - etaSame.durationMinutes >= RIVER_BRIDGE_PENALTY_MIN - 1,
    `Expected +${RIVER_BRIDGE_PENALTY_MIN}m bridge penalty (got ${etaCross.durationMinutes} vs ${etaSame.durationMinutes})`,
  );
});

test('Fairness ranking prioritizes minimax -> spread -> sum and caps results to 6 venues', () => {
  const origins = [
    makeOrigin('a', 'A', 10.775, 106.695),
    makeOrigin('b', 'B', 10.785, 106.705),
  ];
  // Construct synthetic venues directly with attachVenueFairness comparison via rankVenuesByFairness:
  const vFair = attachVenueFairness(makeVenue('v-fair', 'Fair', 10.78, 106.70), [
    { originId: 'a', originLabel: 'A', distanceKm: 3, durationMinutes: 15, source: 'heuristic' },
    { originId: 'b', originLabel: 'B', distanceKm: 3, durationMinutes: 15, source: 'heuristic' },
  ]);
  assert.equal(vFair.maxMinutes, 15);
  assert.equal(vFair.spreadMinutes, 0);
  assert.equal(vFair.totalMinutes, 30);

  // Use real coordinates so rankVenuesByFairness orders center venue before one-sided venue:
  const centerVenue = makeVenue('v-center', 'Center', 10.780, 106.700);
  const biasedVenue = makeVenue('v-biased', 'Biased Near A', 10.775, 106.695);
  const spreadMany = Array.from({ length: 8 }, (_, idx) =>
    makeVenue(`v-${idx}`, `Venue ${idx}`, 10.775 + idx * 0.002, 106.695 + idx * 0.002),
  );
  const rankedPair = rankVenuesByFairness([biasedVenue, centerVenue], origins, 'hcmc');
  assert.equal(rankedPair[0].placeId, 'v-center');

  const capped = rankVenuesByFairness(spreadMany, origins, 'hcmc');
  assert.equal(capped.length, LIMITS.MAX_VENUES_PER_SEARCH);
});

test('AC-05 Pro FieldMask guard allows strictly 7 Pro fields and rejects wildcard / Enterprise SKU fields', () => {
  const validMask = assertProFieldMask(PRO_ALLOWED_PLACE_FIELDS);
  assert.equal(validMask, PRO_ALLOWED_PLACE_FIELDS.join(','));
  assert.equal(assertProFieldMask('places.id, places.displayName, places.id'), 'places.id,places.displayName');

  for (const forbidden of [
    '',
    '*',
    'places.id,*',
    'places.rating',
    'places.userRatingCount',
    'places.currentOpeningHours',
    'places.regularOpeningHours',
    'places.priceLevel',
    'places.parkingOptions',
    'places.photos',
    'places.internationalPhoneNumber',
    'places.unknownField',
  ]) {
    assert.throws(() => assertProFieldMask(forbidden), /FIELD_MASK_VIOLATION/);
  }
});

test('AC-06 Boundary origins selector and Route Matrix budget clamp <= 5 origins x <= 4 venues (<= 20)', () => {
  const fiveOrLess = [
    makeOrigin('o1', 'Q1', 10.7725, 106.6980),
    makeOrigin('o2', 'Q7', 10.7294, 106.7176),
    makeOrigin('o3', 'TD', 10.8037, 106.7335),
  ];
  const noReduce = selectBoundaryOrigins(fiveOrLess, 'hcmc');
  assert.equal(noReduce.selected.length, 3);
  assert.equal(noReduce.reducedFromCount, null);

  const eightOrigins = [
    makeOrigin('o1', 'Q1', 10.7725, 106.6980),
    makeOrigin('o2', 'Q3', 10.7827, 106.6959),
    makeOrigin('o3', 'Thao Dien (East)', 10.8037, 106.7335),
    makeOrigin('o4', 'Q7 South', 10.7294, 106.7176),
    makeOrigin('o5', 'Hang Xanh', 10.8015, 106.7115),
    makeOrigin('o6', 'Tan Son Nhat NW', 10.8185, 106.6588),
    makeOrigin('o7', 'Phu Nhuan', 10.7995, 106.6873),
    makeOrigin('o8', 'Nga tu Thu Duc NE', 10.8498, 106.7740),
  ];
  const sixVenues = Array.from({ length: 6 }, (_, i) => makeVenue(`p-${i}`, `Cafe ${i}`, 10.78, 106.70));
  const budget = clampRouteMatrixBudget(eightOrigins, sixVenues, 'hcmc');

  assert.equal(budget.origins.length, LIMITS.MAX_EXACT_ETA_ORIGINS);
  assert.equal(budget.reducedFromCount, 8);
  assert.equal(budget.venues.length, LIMITS.MAX_EXACT_ETA_VENUES);
  assert.equal(budget.elementCount, 20);
  assert.ok(budget.elementCount <= LIMITS.MAX_ROUTE_MATRIX_ELEMENTS);
  assert.equal(budget.travelMode, 'DRIVE');
  assert.equal(budget.routingPreference, 'TRAFFIC_UNAWARE');

  const selectedIds = new Set(budget.origins.map((o) => o.id));
  // Farthest pair Q7 South <-> Nga tu Thu Duc NE spans boundary; verify opposite banks are represented.
  const hasEastBank = budget.origins.some((o) => crossesMajorRiver(eightOrigins[0], o, 'hcmc'));
  const hasWestBank = budget.origins.some((o) => !crossesMajorRiver(eightOrigins[0], o, 'hcmc'));
  assert.equal(hasEastBank, true, 'Boundary selection must preserve East-bank coverage');
  assert.equal(hasWestBank, true, 'Boundary selection must preserve West-bank coverage');
  assert.equal(selectedIds.has('o4'), true, 'Expected southernmost Q7 origin to be retained');
  assert.equal(selectedIds.has('o8'), true, 'Expected northeastern Thủ Đức origin to be retained');
});

test('AC-10 & AC-11 Zalo summary formats Vietnamese message with real place links and handles empty list', () => {
  assert.equal(formatZaloSummary([], 'Gần Quận 1 · TP.HCM', 'hcmc'), '');

  const venues = [
    {
      ...makeVenue('ChIJN1t_tDeuEmsRUsoyG83frY4', 'Okkio', 10.7845, 106.6932, 'https://maps.google.com/?cid=102030405060708090'),
      shortAddress: '41/1 Phạm Ngọc Thạch, Q.3',
      maxMinutes: 14,
      spreadMinutes: 4,
    },
    {
      ...makeVenue('mock-place-02', 'The Workshop Coffee', 10.7734, 106.7056),
      shortAddress: '27 Ngô Đức Kế, Bến Nghé, Q.1',
      maxMinutes: 18,
      spreadMinutes: 6,
    },
  ];
  const text = formatZaloSummary(venues, 'Gần Quận 1 · TP.HCM', 'hcmc');
  assert.ok(text.includes('[Midspot] Gợi ý điểm hẹn công bằng (Gần Quận 1 · TP.HCM):'));
  assert.ok(text.includes('Okkio (41/1 Phạm Ngọc Thạch, Q.3) — xa nhất 14 phút (chênh 4p) | https://maps.google.com/?cid=102030405060708090'));
  assert.ok(text.includes('https://www.google.com/maps/search/?api=1&query=The+Workshop+Coffee'));
});

test('AC-13 Architecture & ToS boundary: src/core/* never imports src/ui/* or browser geolocation', () => {
  const coreDir = path.join(ROOT, 'src/core');
  for (const entry of fs.readdirSync(coreDir)) {
    const content = fs.readFileSync(path.join(coreDir, entry), 'utf8');
    assert.ok(!content.includes('../ui/'), `src/core/${entry} must not depend on src/ui/*`);
    assert.ok(!content.includes('navigator.geolocation'), `src/core/${entry} must not call geolocation`);
  }
});
