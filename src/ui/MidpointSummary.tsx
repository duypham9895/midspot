import { useEffect, useRef, useState } from 'react';
import { MIDSPOT_TEST_IDS as ids, type MidspotActions, type MidspotViewState } from '../contracts/midspot';
import { estimateHeuristicEta } from '../core/fairness';
import { buildMidpointMapsSearchUrl } from '../core/geometry';
import { PLACE_CATEGORIES } from '../mocks/midspotFixtures';
import { Icon } from './Icon';
import { MeetingRouteLinks } from './MeetingRoutes';

const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });

interface MidpointSummaryProps {
  state: MidspotViewState;
  actions: MidspotActions;
  showingEmbed: boolean;
  onToggleEmbed: () => void;
}

export function MidpointSummary({ state, actions, showingEmbed, onToggleEmbed }: MidpointSummaryProps) {
  const [copyMode, setCopyMode] = useState<'clipboard' | 'manual_fallback' | null>(null);
  const copyInput = useRef<HTMLTextAreaElement>(null);
  const copyButton = useRef<HTMLButtonElement>(null);
  const midpoint = state.midpoint;

  useEffect(() => setCopyMode(null), [state.zaloSummaryText]);
  useEffect(() => {
    if (copyMode !== 'manual_fallback') return;
    copyInput.current?.focus();
    copyInput.current?.select();
  }, [copyMode]);

  if (!midpoint || state.status !== 'success' || state.venues.length > 0) {
    return null;
  }

  const category = PLACE_CATEGORIES.find((item) => item.id === state.selectedCategory);
  const searchTerm = state.selectedCategory === 'custom'
    ? state.customQuery.trim()
    : (category?.defaultQuery || 'địa điểm');
  const searchLabel = state.selectedCategory === 'custom'
    ? (state.customQuery.trim() || 'địa điểm')
    : (category?.labelVi || 'địa điểm');

  const mapsSearchUrl = buildMidpointMapsSearchUrl(midpoint, searchTerm);
  const etas = state.origins.map((origin) => estimateHeuristicEta(origin, midpoint, state.city));
  const maxMinutes = etas.length ? Math.max(...etas.map((eta) => eta.durationMinutes)) : 0;
  const minMinutes = etas.length ? Math.min(...etas.map((eta) => eta.durationMinutes)) : 0;
  const spreadMinutes = Math.max(0, maxMinutes - minMinutes);
  const etaScale = Math.max(1, maxMinutes);

  return (
    <section className="results" aria-labelledby="results-title">
      <div className="results-head">
        <h2 id="results-title" tabIndex={-1}>{midpoint.zoneLabel}</h2>
        <span className="muted num">Bán kính 1,5 km</span>
      </div>

      <p className="midpoint-summary-meta muted num">
        Xa nhất {number.format(maxMinutes)} phút · chênh {number.format(spreadMinutes)} phút
        {midpoint.crossesMajorRiver && ' · Có qua cầu sông'}
      </p>

      <a
        className="button button-accent midpoint-primary-cta"
        href={mapsSearchUrl}
        target="_blank"
        rel="noreferrer"
        data-testid={ids.openGmapsBtn}
      >
        <Icon name="directions" /> Mở Google Maps tìm {searchLabel}
      </a>

      <div className="result-actions">
        <button
          type="button"
          className="button"
          data-testid="toggle-embed-btn"
          aria-pressed={showingEmbed}
          onClick={onToggleEmbed}
        >
          {showingEmbed ? 'Xem lại mốc & tâm' : 'Xem quán trên bản đồ'}
        </button>
        <button
          type="button"
          className="button"
          data-testid={ids.copyZaloBtn}
          ref={copyButton}
          onClick={async () => setCopyMode(await actions.onCopyZaloSummary())}
        >
          <Icon name={copyMode === 'clipboard' ? 'check' : 'copy'} /> Sao chép gửi nhóm
        </button>
      </div>

      <div className="sr-only" role="status">
        {copyMode === 'clipboard' && 'Đã copy thẻ kèo gửi Zalo'}
      </div>
      {copyMode === 'clipboard' && <p className="copy-feedback" aria-hidden="true">Đã copy thẻ kèo gửi Zalo</p>}
      {copyMode === 'manual_fallback' && (
        <div className="manual-copy">
          <label htmlFor="midspot-summary">Sao chép đoạn đã chọn để gửi vào nhóm.</label>
          <textarea
            id="midspot-summary"
            ref={copyInput}
            readOnly
            rows={5}
            value={state.zaloSummaryText}
            onFocus={(event) => event.currentTarget.select()}
          />
          <button
            type="button"
            className="button"
            onClick={() => {
              setCopyMode(null);
              copyButton.current?.focus();
            }}
          >
            Đóng
          </button>
        </div>
      )}

      <ul className="eta-list" data-testid={ids.etaBreakdown} aria-label="Thời gian và khoảng cách từng mốc">
        {etas.map((eta) => (
          <li key={eta.originId} data-longest={eta.durationMinutes === maxMinutes}>
            <span>
              {eta.originLabel}
              {eta.durationMinutes === maxMinutes && <small>Đi lâu nhất</small>}
            </span>
            <span className="num eta-value">
              ~{number.format(eta.durationMinutes)} phút · {number.format(eta.distanceKm)} km
            </span>
            <span className="eta-track" aria-hidden="true">
              <span style={{ inlineSize: `${(eta.durationMinutes / etaScale) * 100}%` }} />
            </span>
          </li>
        ))}
      </ul>

      <MeetingRouteLinks origins={state.origins} midpoint={midpoint} />
    </section>
  );
}
