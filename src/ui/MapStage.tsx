import type { CSSProperties } from 'react';
import { LIMITS, MIDSPOT_TEST_IDS as ids, type MidspotViewState } from '../contracts/midspot';
import { Icon } from './Icon';

const cityViews = {
  hcmc: { lat: 10.784, lng: 106.704, range: 0.13, label: 'TP. Hồ Chí Minh', river: 'Sông Sài Gòn' },
  hanoi: { lat: 21.029, lng: 105.843, range: 0.15, label: 'Hà Nội', river: 'Sông Hồng' },
};
const majorRoads = [
  'M-80 263 148 292 255 258 405 276 537 248 737 254 1070 210',
  'M-40 520 141 501 235 444 392 422 550 434 679 424 1030 458',
  'M-30 657 155 636 266 687 433 657 578 676 754 616 1030 650',
  'M78-30 126 126 148 292 141 501 155 636 119 848',
  'M248-30 224 126 255 258 235 444 266 687 293 820',
  'M462-30 425 130 405 276 392 422 433 657 405 830',
  'M542-30 512 126 537 248 550 434 578 676 609 840',
  'M809-30 774 141 737 254 769 368 704 489 754 616 811 839',
  'M1010 59 778 140 618 135 425 130 224 126 126 126-30 149',
  'M-40 740 210 733 377 559 491 382 558 165 648-30',
  'M933-40 928 203 882 375 897 571 945 800',
];
const river = 'M735-40C710 36 661 62 648 127S682 220 661 269 575 306 588 378 687 394 696 465 653 538 650 593 731 673 704 735 661 783 660 841';
const blockRows = Array.from({ length: 18 }, (_, index) => index * 46 - 55);
const blockColumns = Array.from({ length: 19 }, (_, index) => index * 61 - 57);

function MapDrawing({ city }: { city: MidspotViewState['city'] }) {
  return (
    <svg className="map-drawing" viewBox="0 0 1000 800" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <pattern id="map-paper" width="6" height="6" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r=".5" className="map-grain" />
        </pattern>
      </defs>
      <rect width="1000" height="800" className="map-land" />
      <rect width="1000" height="800" fill="url(#map-paper)" />
      <g className="map-parks">
        <path d="M28 145 118 132l18 111-95-18ZM255 46l74-19 32 84-89 11ZM274 298l92-11-6 66-75 21ZM158 543l70-19 18 74-77 19ZM480 541l69 29 12 84-99-14ZM772 469l100 1 8 75-93 4ZM808 73l118-32-14 70-100 21ZM787 694l84-22 33 74-91 14Z" />
        <path d="M3 693l81-22 23 56-104 8ZM310 753l83-72 17 76-62 38ZM915 255l85-25v99l-100 31Z" />
      </g>
      <g className="map-local" transform="rotate(-9 500 400)">
        {blockRows.map((y, index) => <path key={y} d={`M-100 ${y} Q330 ${y + (index % 3) * 19} 510 ${y + 9}T1100 ${y - 15}`} />)}
        {blockColumns.map((x, index) => <path key={x} d={`M${x} -100 L${x + 24} 215 ${x + (index % 3) * 18} 465 ${x - 26} 890`} />)}
      </g>
      <g className="map-road-edge">{majorRoads.map((road) => <path key={road} d={road} />)}</g>
      <g className="map-road">{majorRoads.map((road) => <path key={road} d={road} />)}</g>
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
  onSelectVenue: (id: string) => void;
}

export function MapStage({ state, embedUrl, onSelectVenue }: MapStageProps) {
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
    <section id="midspot-map" className="map-stage" aria-label="Bản đồ điểm hẹn" data-testid={ids.mapCanvas}>
      {embedUrl ? (
        <iframe title="Google Maps Embed" src={embedUrl} referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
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
