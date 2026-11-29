import type { CSSProperties } from 'react';
import { LIMITS, MIDSPOT_TEST_IDS as ids, type MidspotViewState } from '../contracts/midspot';
import { Icon } from './Icon';
import { GoogleMap } from './GoogleMap';

const cityViews = {
  hcmc: { lat: 10.784, lng: 106.704, range: 0.13, label: 'TP. Hồ Chí Minh', river: 'Sông Sài Gòn' },
  hanoi: { lat: 21.029, lng: 105.843, range: 0.15, label: 'Hà Nội', river: 'Sông Hồng' },
};
const river = 'M735-40C710 36 661 62 648 127S682 220 661 269 575 306 588 378 687 394 696 465 653 538 650 593 731 673 704 735 661 783 660 841';
function MapDrawing({ city }: { city: MidspotViewState['city'] }) {
  return (
    <svg className="map-drawing" viewBox="0 0 1000 800" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <pattern id="map-grid" width="80" height="80" patternUnits="userSpaceOnUse">
          <path d="M80 0H0v80" className="map-grid-line" />
        </pattern>
      </defs>
      <rect width="1000" height="800" className="map-land" />
      <rect width="1000" height="800" fill="url(#map-grid)" />
      <path d={river} className="map-bank" />
      <path d={river} className="map-water" />
      <path d="m620 136 43-1m-98 284 63 11m47 188 69-9" className="map-bridge" />
      <text className="map-river-label" x="709" y="549" transform="rotate(-64 709 549)">{cityViews[city].river}</text>
    </svg>
  );
}

interface MapStageProps {
  state: MidspotViewState;
  embedUrl?: string;
  embedTitle: string;
  useGoogleMap: boolean;
  keepGoogleMap: boolean;
  onGoogleFailure: () => void;
  onSelectVenue: (id: string) => void;
}

export function MapStage({ state, embedUrl, embedTitle, useGoogleMap, keepGoogleMap, onGoogleFailure, onSelectVenue }: MapStageProps) {
  const city = cityViews[state.city];
  const venues = state.venues.slice(0, LIMITS.MAX_VENUES_PER_SEARCH);
  const selectedVenue = venues.find(({ placeId }) => placeId === state.selectedVenueId);
  const points = [...state.origins, ...venues, ...(state.midpoint ? [state.midpoint] : [])];
  const range = Math.max(city.range, ...points.map(({ lat, lng }) =>
    Math.max(Math.abs(lat - city.lat), Math.abs(lng - city.lng)) * 2.65));
  const project = ({ lat, lng }: { lat: number; lng: number }) => ({
    x: 50 + ((lng - city.lng) / range) * 100,
    y: 50 - ((lat - city.lat) / range) * 100,
  });
  const position = (point: Parameters<typeof project>[0]): CSSProperties => {
    const { x, y } = project(point);
    return { left: `${x}%`, top: `${y}%` };
  };
  const center = state.midpoint && project(state.midpoint);

  return (
    <section id="midspot-map-canvas" className="map-stage" aria-label="Bản đồ điểm hẹn" data-testid={ids.mapCanvas}>
      {keepGoogleMap && (
        <div className="google-map-host" hidden={!useGoogleMap}>
          <GoogleMap state={state} onFailure={onGoogleFailure} onSelectVenue={onSelectVenue} />
        </div>
      )}
      {useGoogleMap ? null : embedUrl ? (
        <iframe title={embedTitle} src={embedUrl} referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
      ) : (
        <>
          <div className="map-caption">
            <strong>{state.midpoint?.zoneLabel ?? city.label}</strong>
            <span>Sơ đồ minh hoạ</span>
          </div>
          <div className="map-plot">
            <MapDrawing city={state.city} />
            {center && (
              <svg className="map-route" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                {state.origins.map((origin) => {
                  const start = project(origin);
                  return <line key={origin.id} x1={start.x} y1={start.y} x2={center.x} y2={center.y} />;
                })}
              </svg>
            )}
            {state.midpoint && <div className="map-zone" style={position(state.midpoint)} aria-hidden="true" />}
            {state.origins.map((origin, index) => (
              <span key={origin.id} className="map-origin num" style={position(origin)} title={origin.label}>
                <span className="sr-only">{origin.label}, mốc </span>{index + 1}
              </span>
            ))}
            {venues.map((venue, index) => {
              const selected = state.selectedVenueId === venue.placeId;
              // Fans out clustered venues; the anchor stays at the projected coordinate.
              const angle = venues.length === 3
                ? [-90, 38, 142][index] * Math.PI / 180
                : (index / venues.length) * Math.PI * 2 - Math.PI / 2;
              const offset = venues.length === 1 ? 0 : 54;
              const markerStyle = {
                ...position(venue),
                '--pin-x': `${Math.cos(angle) * offset}px`,
                '--pin-y': `${Math.sin(angle) * offset}px`,
              } as CSSProperties;
              return (
                <div key={venue.placeId} className="map-venue-anchor" style={markerStyle}>
                  <span className="map-anchor-dot" aria-hidden="true" />
                  <button type="button" className="map-venue" aria-label={venue.name} title={venue.name}
                    aria-pressed={selected} onClick={() => onSelectVenue(venue.placeId)}>
                    <span className="num">{index + 1}</span>
                  </button>
                </div>
              );
            })}
          </div>
          {selectedVenue && (
            <div className="map-selection">
              <strong>{selectedVenue.name}</strong>
              <span className="num">Xa nhất {selectedVenue.maxMinutes} phút · Chênh {selectedVenue.spreadMinutes} phút</span>
            </div>
          )}
          <div className="map-legend">
            {state.midpoint?.crossesMajorRiver && <div className="map-warning"><Icon name="bridge" /> Có tuyến qua cầu</div>}
            <div className="legend-items">
              <span><i className="legend-origin" /> Mốc đi</span>
              {state.midpoint && <span><i className="legend-zone" /> Vùng hẹn</span>}
              {venues.length > 0 && <span><i className="legend-venue" /> Địa điểm</span>}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
