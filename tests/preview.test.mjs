import assert from 'node:assert/strict';
import test from 'node:test';
import { buildMidpointMapsSearchUrl } from '../src/core/geometry.ts';
import { calculatePreview } from '../src/mocks/calculatePreview.ts';
import { createMockScenario, CURATED_PRESETS, PLACE_CATEGORIES } from '../src/mocks/midspotFixtures.ts';

test('Option C1 returns dynamic midpoint with zero hard-coded venues across all 7 categories in HCMC & Hanoi', () => {
  const nonCustomCategories = PLACE_CATEGORIES.filter((c) => c.id !== 'custom');
  assert.equal(nonCustomCategories.length, 7);

  for (const city of ['hcmc', 'hanoi']) {
    const origins = CURATED_PRESETS[city].slice(0, 3);
    for (const category of nonCustomCategories) {
      const result = calculatePreview({
        ...createMockScenario('idle'),
        city,
        origins,
        selectedCategory: category.id,
      });

      assert.equal(result.status, 'success', `Expected success for ${city}/${category.id}`);
      assert.equal(result.venues.length, 0, 'C1 preview mode must emit zero hard-coded venues');
      assert.ok(result.midpoint !== null, `Expected midpoint for ${city}/${category.id}`);
      assert.ok(result.midpoint.embedSearchUrl.includes('output=embed'));
      assert.ok(result.midpoint.embedSearchUrl.includes('ll='));
      assert.ok(result.zaloSummaryText.includes(result.midpoint.zoneLabel));
      assert.ok(result.zaloSummaryText.includes('https://www.google.com/maps/search/'));
    }
  }
});

test('Moving origins across districts dynamically shifts midpoint coords, zoneLabel, Embed URL, and Zalo card', () => {
  const base = createMockScenario('idle');

  const southWest = calculatePreview({
    ...base,
    city: 'hcmc',
    origins: [CURATED_PRESETS.hcmc[0], CURATED_PRESETS.hcmc[3]], // Q1 + Q7
    selectedCategory: 'restaurant',
  });
  const northEast = calculatePreview({
    ...base,
    city: 'hcmc',
    origins: [CURATED_PRESETS.hcmc[2], CURATED_PRESETS.hcmc[7]], // Thảo Điền + Ngã tư Thủ Đức
    selectedCategory: 'restaurant',
  });
  const hanoiCross = calculatePreview({
    ...base,
    city: 'hanoi',
    origins: [CURATED_PRESETS.hanoi[0], CURATED_PRESETS.hanoi[5]], // Hoàn Kiếm + Long Biên
    selectedCategory: 'cafe',
  });

  assert.ok(southWest.midpoint && northEast.midpoint && hanoiCross.midpoint);
  const deltaHcmc = Math.hypot(
    southWest.midpoint.lat - northEast.midpoint.lat,
    southWest.midpoint.lng - northEast.midpoint.lng,
  );
  assert.ok(deltaHcmc > 0.05, 'Shifting origins from Q1+Q7 to Thao Dien+Thu Duc must shift midpoint significantly');
  assert.notEqual(southWest.midpoint.embedSearchUrl, northEast.midpoint.embedSearchUrl);
  assert.notEqual(southWest.zaloSummaryText, northEast.zaloSummaryText);
  assert.equal(hanoiCross.midpoint.crossesMajorRiver, true);
  assert.ok(hanoiCross.midpoint.zoneLabel.includes('Hà Nội'));

  const directSearch = buildMidpointMapsSearchUrl(northEast.midpoint, 'nhà hàng');
  assert.ok(directSearch.includes(`@${northEast.midpoint.lat.toFixed(6)},${northEast.midpoint.lng.toFixed(6)},15z`));
});

test('Custom category requires keyword when empty and propagates custom query into Embed & Zalo URLs', () => {
  const base = createMockScenario('idle');

  const emptyRes = calculatePreview({
    ...base,
    city: 'hcmc',
    selectedCategory: 'custom',
    customQuery: '   ',
  });
  assert.equal(emptyRes.status, 'error');
  assert.equal(emptyRes.error?.code, 'NETWORK_ERROR');

  const bunBo = calculatePreview({
    ...base,
    city: 'hanoi',
    origins: [CURATED_PRESETS.hanoi[0], CURATED_PRESETS.hanoi[4]],
    selectedCategory: 'custom',
    customQuery: 'bún bò',
  });
  assert.equal(bunBo.status, 'success');
  assert.equal(bunBo.venues.length, 0);
  assert.ok(bunBo.midpoint?.embedSearchUrl.includes('output=embed'));
  assert.ok(new URL(bunBo.midpoint?.embedSearchUrl ?? '').searchParams.get('q')?.includes('bún bò'));
  assert.ok(bunBo.zaloSummaryText.includes('bún bò'));
  assert.ok(bunBo.zaloSummaryText.includes(encodeURIComponent('bún bò')));
});
