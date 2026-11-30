import { useEffect, useRef, useState } from 'react';
import { LIMITS, MIDSPOT_TEST_IDS as ids, type MidspotActions, type MidspotViewState } from '../contracts/midspot';
import { buildDirectionsMapsUrl, buildPlaceMapsUrl } from './googleMapsLinks';
import { Icon } from './Icon';

const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });

export function VenueResults({ state, actions }: { state: MidspotViewState; actions: MidspotActions }) {
  const [copyMode, setCopyMode] = useState<'clipboard' | 'manual_fallback' | null>(null);
  const copyInput = useRef<HTMLTextAreaElement>(null);
  const copyButton = useRef<HTMLButtonElement>(null);
  const venues = state.venues.slice(0, LIMITS.MAX_VENUES_PER_SEARCH);
  const etaScale = Math.max(1, ...venues.flatMap((venue) => venue.etas.map((eta) => eta.durationMinutes)));

  useEffect(() => setCopyMode(null), [state.zaloSummaryText]);
  useEffect(() => {
    if (copyMode !== 'manual_fallback') return;
    copyInput.current?.focus();
    copyInput.current?.select();
  }, [copyMode]);

  if (venues.length === 0 || state.status === 'loading') return null;

  return (
    <section className="results" aria-labelledby="results-title">
      <div className="results-head">
        <h2 id="results-title" tabIndex={-1}>{state.midpoint?.zoneLabel ?? 'Gợi ý điểm hẹn'}</h2>
        <span className="muted num">{venues.length} quán</span>
      </div>

      <div className="result-actions">
        <button type="button" className="button" data-testid={ids.exactEtaBtn}
          disabled={state.isExactEtaLoading} onClick={actions.onCheckExactEta}>
          <Icon name={state.exactEtaUsed ? 'check' : 'clock'} />
          {state.isExactEtaLoading ? 'Đang đo…' : 'Đo thời gian đi'}
        </button>
        <button type="button" className="button button-accent" data-testid={ids.copyZaloBtn}
          ref={copyButton} onClick={async () => setCopyMode(await actions.onCopyZaloSummary())}>
          <Icon name="copy" /> Sao chép gửi nhóm
        </button>
      </div>

      {state.exactEtaReducedFromCount !== null && (
        <p className="muted num">Đo đại diện 5/{state.exactEtaReducedFromCount} mốc biên</p>
      )}

      <div className="sr-only" role="status">
        {copyMode === 'clipboard' && 'Đã copy thẻ kèo gửi Zalo'}
      </div>
      {copyMode === 'clipboard' && <p className="copy-feedback" aria-hidden="true">Đã copy thẻ kèo gửi Zalo</p>}
      {copyMode === 'manual_fallback' && (
        <div className="manual-copy">
          <label htmlFor="midspot-summary">Sao chép đoạn đã chọn để gửi vào nhóm.</label>
          <textarea id="midspot-summary" ref={copyInput} readOnly rows={5} value={state.zaloSummaryText}
            onFocus={(event) => event.currentTarget.select()} />
          <button type="button" className="button" onClick={() => {
            setCopyMode(null);
            copyButton.current?.focus();
          }}>Đóng</button>
        </div>
      )}

      <div className="venue-list">
        {venues.map((venue, index) => {
          const selected = venue.placeId === state.selectedVenueId;
          const longest = Math.max(...venue.etas.map((eta) => eta.durationMinutes));
          return (
            <article className="venue-item" data-testid={ids.venueCard} data-selected={selected} key={venue.placeId}>
              <button type="button" className="venue-trigger" aria-pressed={selected}
                onClick={() => actions.onSelectVenue(venue.placeId)}>
                <span className="venue-badge num" aria-hidden="true">Q{index + 1}</span>
                <span>
                  <strong className="venue-name">{venue.name}</strong>
                  <span className="venue-address">{venue.shortAddress}</span>
                  <span className="venue-fairness num">
                    Xa nhất {number.format(venue.maxMinutes)} phút · chênh {number.format(venue.spreadMinutes)} phút
                  </span>
                </span>
              </button>

              {venue.businessStatus === 'CLOSED_TEMPORARILY' && (
                <p className="warning-text"><Icon name="alert" /> Tạm đóng cửa</p>
              )}

              <details className="venue-eta" open={selected}>
                <summary>So sánh thời gian từng mốc</summary>
                <ul className="eta-list" data-testid={ids.etaBreakdown} aria-label="Thời gian và khoảng cách từng mốc">
                  {venue.etas.map((eta) => (
                    <li key={eta.originId} data-longest={eta.durationMinutes === longest}>
                      <span>{eta.originLabel}{eta.durationMinutes === longest && <small>Đi lâu nhất</small>}</span>
                      <span className="num eta-value">{number.format(eta.durationMinutes)} phút · {number.format(eta.distanceKm)} km</span>
                      <span className="eta-track" aria-hidden="true">
                        <span style={{ inlineSize: `${(eta.durationMinutes / etaScale) * 100}%` }} />
                      </span>
                    </li>
                  ))}
                </ul>
              </details>

              <div className="venue-links">
                <a className="button button-accent" href={buildDirectionsMapsUrl(venue, state.city)} target="_blank" rel="noreferrer"
                  data-testid={ids.openGmapsBtn} onClick={() => actions.onOpenGoogleMaps(venue, 'directions', index + 1)}>
                  <Icon name="directions" /> Chỉ đường
                </a>
                <a className="button button-quiet" href={buildPlaceMapsUrl(venue, state.city)} target="_blank" rel="noreferrer"
                  onClick={() => actions.onOpenGoogleMaps(venue, 'place', index + 1)}>
                  Xem Google Maps <Icon name="external" />
                </a>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
