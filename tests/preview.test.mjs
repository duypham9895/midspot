import assert from 'node:assert/strict';
import test from 'node:test';
import { isValidOfficialMapsUri } from '../src/core/googleMapsLinks.ts';
import { calculatePreview } from '../src/mocks/calculatePreview.ts';
import {
  createMockScenario,
  CURATED_PRESETS,
  MOCK_VENUES_HCMC,
  PLACE_CATEGORIES,
} from '../src/mocks/midspotFixtures.ts';
import { PREVIEW_VENUES_BY_CITY } from '../src/mocks/previewVenues.ts';

const CITY_BOUNDS = {
  hcmc: { minLat: 10.65, maxLat: 10.90, minLng: 106.55, maxLng: 106.85 },
  hanoi: { minLat: 20.95, maxLat: 21.12, minLng: 105.70, maxLng: 105.98 },
};

test('Preview fixtures preserve MOCK_VENUES_HCMC and populate all 7 non-custom categories in HCMC & Hanoi', () => {
  assert.equal(MOCK_VENUES_HCMC.length, 3);
  for (const city of ['hcmc', 'hanoi']) {
    const cityVenues = PREVIEW_VENUES_BY_CITY[city];
    assert.equal(cityVenues.length, 21, `Expected 21 preview venues in ${city}`);
    const uniqueIds = new Set(cityVenues.map((v) => v.placeId));
    assert.equal(uniqueIds.size, 21, `Expected unique placeIds in ${city}`);
  }
});

test('All 7 non-custom PLACE_CATEGORIES return >= 3 ranked venues with valid Google Maps links in HCMC and Hanoi', () => {
  const nonCustomCategories = PLACE_CATEGORIES.filter((c) => c.id !== 'custom');
  assert.equal(nonCustomCategories.length, 7);

  for (const city of ['hcmc', 'hanoi']) {
    const bounds = CITY_BOUNDS[city];
    const origins = CURATED_PRESETS[city].slice(0, 3);

    for (const category of nonCustomCategories) {
      const base = createMockScenario('idle');
      const result = calculatePreview({
        ...base,
        city,
        origins,
        selectedCategory: category.id,
      });

      assert.equal(result.status, 'success', `Expected success for ${city}/${category.id}`);
      assert.ok(result.midpoint !== null, `Expected midpoint for ${city}/${category.id}`);
      assert.ok(result.venues.length >= 3, `Expected >= 3 venues for ${city}/${category.id}, got ${result.venues.length}`);
      assert.ok(result.selectedVenueId, `Expected selectedVenueId for ${city}/${category.id}`);
      assert.ok(result.zaloSummaryText.length > 0, `Expected Zalo summary for ${city}/${category.id}`);

      for (const venue of result.venues) {
        assert.ok(
          category.includedTypes.includes(venue.primaryType),
          `Venue ${venue.name} type ${venue.primaryType} must match ${category.id}`,
        );
        assert.ok(
          venue.lat >= bounds.minLat && venue.lat <= bounds.maxLat &&
          venue.lng >= bounds.minLng && venue.lng <= bounds.maxLng,
          `Venue ${venue.name} coords out of bounds for ${city}`,
        );
        assert.equal(isValidOfficialMapsUri(venue.googleMapsUri), true, `Expected valid googleMapsUri for ${venue.name}`);
        assert.ok(venue.googleMapsUri.startsWith('https://www.google.com/maps/search/?api=1&query='));
        assert.ok(venue.directionsUrl.startsWith('https://www.google.com/maps/dir/?api=1&destination='));
        assert.equal(venue.etas.length, origins.length);
        assert.ok(venue.maxMinutes >= 1);
      }
    }
  }
});

test('Custom category handles empty error, Vietnamese keyword search, and unmatched embed fallback', () => {
  const base = createMockScenario('idle');

  const emptyRes = calculatePreview({
    ...base,
    city: 'hcmc',
    selectedCategory: 'custom',
    customQuery: '   ',
  });
  assert.equal(emptyRes.status, 'error');
  assert.equal(emptyRes.error?.code, 'NETWORK_ERROR');

  const cases = [
    { city: 'hcmc', query: 'phở', expectMatch: 'Phở Hòa Pasteur' },
    { city: 'hcmc', query: 'trà sữa', expectMatch: 'Phê La Hồ Tùng Mậu' },
    { city: 'hcmc', query: 'cocktail', expectMatch: 'Layla' },
    { city: 'hcmc', query: 'rạp phim', expectMatch: 'CGV' },
    { city: 'hanoi', query: 'bún chả', expectMatch: 'Bún Chả Hương Liên' },
    { city: 'hanoi', query: 'kem', expectMatch: 'Kem Tràng Tiền' },
    { city: 'hanoi', query: 'cocktail', expectMatch: 'Polite' },
    { city: 'hanoi', query: 'rạp phim', expectMatch: 'CGV' },
  ];

  for (const c of cases) {
    const res = calculatePreview({
      ...base,
      city: c.city,
      origins: CURATED_PRESETS[c.city].slice(0, 2),
      selectedCategory: 'custom',
      customQuery: c.query,
    });
    assert.equal(res.status, 'success', `Expected success for ${c.city} query "${c.query}"`);
    assert.ok(
      res.venues.some((v) => v.name.includes(c.expectMatch)),
      `Expected "${c.expectMatch}" in results for "${c.query}"`,
    );
  }

  const unmatched = calculatePreview({
    ...base,
    city: 'hanoi',
    origins: CURATED_PRESETS.hanoi.slice(0, 2),
    selectedCategory: 'custom',
    customQuery: 'sân trượt băng',
  });
  assert.equal(unmatched.status, 'empty');
  assert.equal(unmatched.venues.length, 0);
  assert.ok(unmatched.midpoint?.embedSearchUrl.includes('output=embed'));
  assert.ok(new URL(unmatched.midpoint?.embedSearchUrl ?? '').searchParams.get('q')?.includes('sân trượt băng'));
});
