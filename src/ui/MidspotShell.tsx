import { useState } from 'react';
import {
  LIMITS,
  MIDSPOT_TEST_IDS,
  type MidspotActions,
  type MidspotViewState,
} from '../contracts/midspot';
import { CURATED_PRESETS, PLACE_CATEGORIES } from '../mocks/midspotFixtures';

export interface MidspotShellProps {
  state: MidspotViewState;
  actions: MidspotActions;
}

/**
 * Minimal typed shell matching MidspotViewState + MIDSPOT_TEST_IDS.
 * Codex replaces and upgrades everything inside src/ui/* and src/styles/*.
 */
export function MidspotShell({ state, actions }: MidspotShellProps) {
  const [urlDraft, setUrlDraft] = useState('');
  const [manualCopyOpen, setManualCopyOpen] = useState(false);

  const presets = CURATED_PRESETS[state.city];

  const handleCopy = async () => {
    const mode = await actions.onCopyZaloSummary();
    if (mode === 'manual_fallback') setManualCopyOpen(true);
  };

  return (
    <div className="midspot-stub">
      <aside className="midspot-stub__panel">
        <header>
          <strong>midspot</strong> · <span>{state.city === 'hcmc' ? 'TP.HCM' : 'Hà Nội'}</span>
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <button
              type="button"
              className="midspot-stub__btn"
              onClick={() => actions.onSelectCity(state.city === 'hcmc' ? 'hanoi' : 'hcmc')}
            >
              Đổi thành phố
            </button>
            <button
              type="button"
              className="midspot-stub__btn"
              data-testid={MIDSPOT_TEST_IDS.byokToggleBtn}
              onClick={() => actions.onSetByokKey(state.hasByokKey ? null : 'DEMO_BYOK_KEY')}
            >
              {state.hasByokKey ? 'Đang dùng BYOK' : 'Nhập BYOK'}
            </button>
          </div>
        </header>

        <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--fg-muted)' }}>
          Chọn quận, giao lộ hoặc mốc gần bạn — không cần nhập địa chỉ nhà riêng.
        </p>

        <input
          className="midspot-stub__input"
          data-testid={MIDSPOT_TEST_IDS.originInput}
          placeholder="Tìm mốc hoặc dán link Google Maps..."
          value={state.autocompleteQuery || urlDraft}
          onChange={(e) => {
            const val = e.target.value;
            setUrlDraft(val);
            actions.onTypeAutocomplete(val);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === 'Enter' && urlDraft.includes('http')) {
              actions.onPasteMapsUrl(urlDraft);
              setUrlDraft('');
            }
          }}
        />

        <div className="midspot-stub__pills">
          {presets.slice(0, 5).map((p) => (
            <button
              key={p.id}
              type="button"
              className="midspot-stub__btn"
              onClick={() => actions.onAddOriginPreset(p.id)}
            >
              + {p.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {state.origins.map((o) => (
            <button
              key={o.id}
              type="button"
              className="midspot-stub__btn"
              data-testid={MIDSPOT_TEST_IDS.originChip}
              onClick={() => actions.onRemoveOrigin(o.id)}
            >
              {o.label} ×
            </button>
          ))}
        </div>

        <div className="midspot-stub__pills">
          {PLACE_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className="midspot-stub__btn"
              data-testid={`${MIDSPOT_TEST_IDS.categoryPillPrefix}${cat.id}`}
              aria-pressed={state.selectedCategory === cat.id}
              onClick={() => actions.onSelectCategory(cat.id)}
            >
              {cat.labelVi}
            </button>
          ))}
        </div>

        {state.selectedCategory === 'custom' && (
          <input
            className="midspot-stub__input"
            placeholder="Nhập loại địa điểm tuỳ chọn..."
            value={state.customQuery}
            onChange={(e) => actions.onChangeCustomQuery(e.target.value)}
          />
        )}

        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="midspot-stub__btn midspot-stub__btn--primary"
            data-testid={MIDSPOT_TEST_IDS.findMidpointBtn}
            disabled={state.origins.length < LIMITS.MIN_ORIGINS}
            onClick={actions.onSearchMidpoint}
          >
            Tìm quán ở giữa ({state.origins.length}/{LIMITS.MAX_ORIGINS})
          </button>
          {state.venues.length > 0 && (
            <button
              type="button"
              className="midspot-stub__btn"
              data-testid={MIDSPOT_TEST_IDS.exactEtaBtn}
              onClick={actions.onCheckExactEta}
            >
              Đo ETA chính xác
            </button>
          )}
        </div>

        {state.status === 'quota_fallback' && (
          <div className="midspot-stub__card" data-testid={MIDSPOT_TEST_IDS.quotaFallbackBanner}>
            {state.error?.messageVi}
          </div>
        )}

        {state.status === 'error' && state.error && (
          <div className="midspot-stub__card" data-testid={MIDSPOT_TEST_IDS.errorState}>
            {state.error.messageVi}
          </div>
        )}

        {state.status === 'empty' && (
          <div className="midspot-stub__card" data-testid={MIDSPOT_TEST_IDS.emptyState}>
            Không tìm thấy quán phù hợp quanh điểm giữa. Thử đổi loại địa điểm khác.
          </div>
        )}

        {state.venues.length > 0 && (
          <button
            type="button"
            className="midspot-stub__btn"
            data-testid={MIDSPOT_TEST_IDS.copyZaloBtn}
            onClick={handleCopy}
          >
            Copy thẻ gửi nhóm
          </button>
        )}

        {manualCopyOpen && state.zaloSummaryText && (
          <textarea
            readOnly
            className="midspot-stub__input"
            rows={4}
            value={state.zaloSummaryText}
          />
        )}

        {state.venues.map((venue, idx) => (
          <article
            key={venue.placeId}
            className="midspot-stub__card"
            data-testid={MIDSPOT_TEST_IDS.venueCard}
            onClick={() => actions.onSelectVenue(venue.placeId)}
          >
            <strong>{venue.name}</strong>
            <div style={{ fontSize: '0.875rem', color: 'var(--fg-muted)' }}>{venue.shortAddress}</div>
            <div className="num" data-testid={MIDSPOT_TEST_IDS.etaBreakdown}>
              Xa nhất {venue.maxMinutes} phút · Lệch {venue.spreadMinutes} phút
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <a
                href={venue.directionsUrl}
                target="_blank"
                rel="noreferrer"
                data-testid={MIDSPOT_TEST_IDS.openGmapsBtn}
                onClick={(e) => {
                  e.stopPropagation();
                  actions.onOpenGoogleMaps(venue, 'directions', idx + 1);
                }}
              >
                Chỉ đường
              </a>
              <a
                href={venue.googleMapsUri}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => {
                  e.stopPropagation();
                  actions.onOpenGoogleMaps(venue, 'place', idx + 1);
                }}
              >
                Xem giờ &amp; đánh giá
              </a>
            </div>
          </article>
        ))}
      </aside>

      <main className="midspot-stub__map" data-testid={MIDSPOT_TEST_IDS.mapCanvas}>
        {state.mapMode === 'embed' && state.midpoint ? (
          <iframe
            title="Google Maps Embed"
            src={state.midpoint.embedSearchUrl}
            style={{ width: '100%', height: '100%', minHeight: 360, border: 0 }}
            loading="lazy"
          />
        ) : (
          <div style={{ textAlign: 'center', color: 'var(--fg-muted)' }}>
            <p>Khung bản đồ Google Maps ({state.mapMode})</p>
            {state.midpoint && <p className="num">{state.midpoint.zoneLabel}</p>}
          </div>
        )}
      </main>
    </div>
  );
}
