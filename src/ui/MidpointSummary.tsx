import { useEffect, useRef, useState } from 'react';
import type { RoadRouteItem, RoadRouteVehicle } from '../adapters/workerClient';
import { MIDSPOT_TEST_IDS as ids, type EtaEntry, type MidspotActions, type MidspotViewState } from '../contracts/midspot';
import { estimateHeuristicEta } from '../core/fairness';
import { buildMidpointMapsSearchUrl } from '../core/geometry';
import { formatMidpointZaloSummary } from '../core/zaloSummary';
import { PLACE_CATEGORIES } from '../mocks/midspotFixtures';
import { Icon } from './Icon';
import { MeetingRouteLinks } from './MeetingRoutes';

const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });

interface MidpointSummaryProps {
  state: MidspotViewState;
  actions: MidspotActions;
  showingEmbed: boolean;
  onToggleEmbed: () => void;
  vehicle: RoadRouteVehicle;
  onChangeVehicle: (vehicle: RoadRouteVehicle) => void;
  roadRoutes: readonly RoadRouteItem[];
  roadRoutesLoading: boolean;
  roadRoutesError: boolean;
  activeOriginId: string | null;
  onSelectOrigin: (id: string | null) => void;
}

export function MidpointSummary({
  state,
  actions,
  showingEmbed,
  onToggleEmbed,
  vehicle,
  onChangeVehicle,
  roadRoutes,
  roadRoutesLoading,
  roadRoutesError,
  activeOriginId,
  onSelectOrigin,
}: MidpointSummaryProps) {
  const [copyMode, setCopyMode] = useState<'clipboard' | 'manual_fallback' | null>(null);
  const copyInput = useRef<HTMLTextAreaElement>(null);
  const copyButton = useRef<HTMLButtonElement>(null);
  const midpoint = state.midpoint;

  const roadByOriginId = new Map(roadRoutes.map((item) => [item.id, item.metrics]));
  const vehicleLabel = vehicle === 'car' ? 'Ô tô' : 'Xe máy';

  const category = PLACE_CATEGORIES.find((item) => item.id === state.selectedCategory);
  const searchTerm = state.selectedCategory === 'custom'
    ? state.customQuery.trim()
    : (category?.defaultQuery || 'địa điểm');
  const searchLabel = state.selectedCategory === 'custom'
    ? (state.customQuery.trim() || 'địa điểm')
    : (category?.labelVi || 'địa điểm');

  const mapsSearchUrl = midpoint ? buildMidpointMapsSearchUrl(midpoint, searchTerm) : '';

  const etas: Array<EtaEntry & { hasRealRoute: boolean }> = midpoint
    ? state.origins.map((origin) => {
        const road = roadByOriginId.get(origin.id);
        if (road && Number.isFinite(road.distanceMeters) && Number.isFinite(road.durationMillis)) {
          return {
            originId: origin.id,
            originLabel: origin.label,
            distanceKm: Math.round((road.distanceMeters / 1000) * 10) / 10,
            durationMinutes: Math.max(1, Math.round(road.durationMillis / 60_000)),
            source: 'drive_essentials',
            hasRealRoute: true,
          };
        }
        return {
          ...estimateHeuristicEta(origin, midpoint, state.city),
          hasRealRoute: false,
        };
      })
    : [];

  const liveZaloText = midpoint && etas.length > 0
    ? formatMidpointZaloSummary(midpoint, etas, searchLabel, mapsSearchUrl, vehicleLabel)
    : state.zaloSummaryText;

  useEffect(() => setCopyMode(null), [liveZaloText]);
  useEffect(() => {
    if (copyMode !== 'manual_fallback') return;
    copyInput.current?.focus();
    copyInput.current?.select();
  }, [copyMode]);

  if (!midpoint || state.status !== 'success' || state.venues.length > 0) {
    return null;
  }

  const maxMinutes = etas.length ? Math.max(...etas.map((eta) => eta.durationMinutes)) : 0;
  const minMinutes = etas.length ? Math.min(...etas.map((eta) => eta.durationMinutes)) : 0;
  const spreadMinutes = Math.max(0, maxMinutes - minMinutes);
  const etaScale = Math.max(1, maxMinutes);
  const hasRealRoutes = etas.some((eta) => eta.hasRealRoute);

  async function handleCopy() {
    if (navigator.clipboard && liveZaloText) {
      try {
        await navigator.clipboard.writeText(liveZaloText);
        setCopyMode('clipboard');
        return;
      } catch {
        // Fallback to manual copy box.
      }
    }
    setCopyMode(await actions.onCopyZaloSummary());
  }

  return (
    <section className="results" aria-labelledby="results-title">
      <div className="results-head">
        <h2 id="results-title" tabIndex={-1}>{midpoint.zoneLabel}</h2>
        <span className="muted num">Bán kính 1,5 km</span>
      </div>

      <div className="vehicle-toggle" role="group" aria-label="Phương tiện di chuyển">
        <button
          type="button"
          className="pill"
          data-testid="vehicle-motorcycle"
          aria-pressed={vehicle === 'motorcycle'}
          onClick={() => onChangeVehicle('motorcycle')}
        >
          Xe máy
        </button>
        <button
          type="button"
          className="pill"
          data-testid="vehicle-car"
          aria-pressed={vehicle === 'car'}
          onClick={() => onChangeVehicle('car')}
        >
          Ô tô
        </button>
      </div>

      <p className="midpoint-summary-meta muted num">
        {roadRoutesLoading
          ? 'Đang tính tuyến đường bộ…'
          : (
            <>
              {vehicleLabel} · Xa nhất {number.format(maxMinutes)} phút · chênh {number.format(spreadMinutes)} phút
              {midpoint.crossesMajorRiver && ' · Có qua cầu sông'}
              {!hasRealRoutes && roadRoutesError && ' (tạm dùng ước lượng)'}
            </>
          )}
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
          onClick={() => { void handleCopy(); }}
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
            value={liveZaloText}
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
        {etas.map((eta) => {
          const selected = activeOriginId === eta.originId && eta.hasRealRoute;
          return (
            <li key={eta.originId} data-longest={eta.durationMinutes === maxMinutes}>
              <button
                type="button"
                className="eta-row-btn"
                aria-pressed={selected}
                disabled={!eta.hasRealRoute}
                onClick={() => onSelectOrigin(activeOriginId === eta.originId ? null : eta.originId)}
              >
                <span>
                  {eta.originLabel}
                  {eta.durationMinutes === maxMinutes && <small>Đi lâu nhất</small>}
                </span>
                <span className="num eta-value">
                  {eta.hasRealRoute ? '' : '~'}{number.format(eta.durationMinutes)} phút · {number.format(eta.distanceKm)} km
                </span>
                <span className="eta-track" aria-hidden="true">
                  <span style={{ inlineSize: `${(eta.durationMinutes / etaScale) * 100}%` }} />
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <MeetingRouteLinks origins={state.origins} midpoint={midpoint} />
    </section>
  );
}
