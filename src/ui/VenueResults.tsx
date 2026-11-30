import { useEffect, useRef, useState } from 'react';
import { LIMITS, MIDSPOT_TEST_IDS as ids, type MidspotActions, type MidspotViewState } from '../contracts/midspot';
import { Icon } from './Icon';

const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });

export function VenueResults({
  state,
  actions,
  previewEstimate = false,
}: {
  state: MidspotViewState;
  actions: MidspotActions;
  previewEstimate?: boolean;
}) {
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
    <section className="results flow" aria-labelledby="results-title">
      <div className="section-head">
        <h2 id="results-title" tabIndex={-1}>Gợi ý điểm hẹn</h2>
        <span className="muted num">{venues.length} địa điểm</span>
      </div>
      {state.midpoint && <p className="results-zone"><Icon name="pin" /> {state.midpoint.zoneLabel}</p>}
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
      {previewEstimate && (
        <p className="result-sample-note">Địa điểm mẫu · Thời gian và khoảng cách ước tính theo đường chim bay.</p>
      )}
      <div className="sr-only" role="status">
        {copyMode === 'clipboard' && 'Đã copy thẻ kèo gửi Zalo'}
      </div>
      {copyMode === 'clipboard' && <p className="copy-feedback" aria-hidden="true">Đã copy thẻ kèo gửi Zalo</p>}
      {copyMode === 'manual_fallback' && (
        <div className="manual-copy flow">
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
          const extras = state.keyMode === 'byok' ? venue.byokExtras : undefined;
          const longest = Math.max(...venue.etas.map((eta) => eta.durationMinutes));
          return (
            <article className="venue flow" data-testid={ids.venueCard} data-selected={selected}
              key={venue.placeId}>
              <button type="button" className="venue-select" aria-pressed={selected}
                onClick={() => actions.onSelectVenue(venue.placeId)}>
                <span className="venue-rank num" aria-hidden="true">{index + 1}</span>
                <span>
                  {selected && <span className="venue-kicker">Đang chọn</span>}
                  <strong>{venue.name}</strong>
                  <span className="venue-address">{venue.shortAddress}</span>
                </span>
                <Icon name="pin" />
              </button>
              {venue.businessStatus === 'CLOSED_TEMPORARILY' && (
                <p className="warning-text"><Icon name="alert" /> Tạm đóng cửa</p>
              )}
              {extras && (extras.rating !== undefined || extras.isOpenNow !== undefined) && (
                <p className="byok-extras num">
                  {extras.rating !== undefined && <span>{number.format(extras.rating)}/5
                    {extras.userRatingCount !== undefined && ` (${extras.userRatingCount} lượt đánh giá)`}</span>}
                  {extras.isOpenNow !== undefined && <span>{extras.isOpenNow ? 'Đang mở cửa' : 'Đang đóng cửa'}</span>}
                </p>
              )}
              <dl className="fairness">
                <div>
                  <dt>Đi lâu nhất</dt>
                  <dd className="num">{number.format(venue.maxMinutes)} <span>phút</span></dd>
                </div>
                <div>
                  <dt>Chênh lệch</dt>
                  <dd className="num">{number.format(venue.spreadMinutes)} <span>phút</span></dd>
                </div>
              </dl>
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
                <a className="button button-accent" href={venue.directionsUrl} target="_blank" rel="noreferrer"
                  data-testid={ids.openGmapsBtn} onClick={() => actions.onOpenGoogleMaps(venue, 'directions', index + 1)}>
                  <Icon name="directions" /> Chỉ đường
                </a>
                <a className="button button-quiet" href={venue.googleMapsUri} target="_blank" rel="noreferrer"
                  onClick={() => actions.onOpenGoogleMaps(venue, 'place', index + 1)}>
                  Xem giờ &amp; đánh giá <Icon name="external" />
                </a>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
