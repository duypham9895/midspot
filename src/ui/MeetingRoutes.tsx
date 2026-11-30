import type { MidpointCenter, OriginPoint } from '../contracts/midspot';

export interface RouteMetrics {
  distanceMeters: number;
  durationMillis?: number;
}

const km = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });
const minutes = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });

function distance(value: number) {
  return `${km.format(value / 1000)} km`;
}

function time(value: number) {
  return `${minutes.format(value / 60_000)} phút`;
}

export function MeetingRouteLinks({ origins, midpoint }: {
  origins: readonly OriginPoint[];
  midpoint: MidpointCenter;
}) {
  return (
    <details className="meeting-links">
      <summary>Đường từ từng mốc đến điểm hẹn</summary>
      <ol>
        {origins.map((origin, index) => {
          const query = new URLSearchParams({
            api: '1',
            origin: `${origin.lat},${origin.lng}`,
            destination: `${midpoint.lat},${midpoint.lng}`,
            travelmode: 'driving',
          });
          return (
            <li key={origin.id}>
              <a href={`https://www.google.com/maps/dir/?${query}`} target="_blank" rel="noreferrer">
                <span className="num">{index + 1}.</span> {origin.label}
              </a>
            </li>
          );
        })}
      </ol>
    </details>
  );
}

interface MeetingRoutesProps {
  midpoint: MidpointCenter;
  origins: readonly OriginPoint[];
  results?: ReadonlyMap<string, RouteMetrics>;
  selected: string | null;
  pending: boolean;
  onMeasure: () => void;
  onSelect?: (id: string) => void;
  provider?: string;
}

export function MeetingRoutes({ origins, midpoint, results, selected, pending, onMeasure, onSelect, provider }: MeetingRoutesProps) {
  const measured = [...(results?.values() ?? [])];
  const allMeasured = measured.length === origins.length;
  const distances = measured.map(({ distanceMeters }) => distanceMeters);
  const durations = measured.flatMap(({ durationMillis }) => durationMillis === undefined ? [] : [durationMillis]);

  return (
    <section className="meeting-routes" aria-label="Đường đến điểm hẹn">
      <div className="meeting-routes-heading">
        <h2>Đường đến điểm hẹn</h2>
        {!allMeasured && (
          <button className="button button-accent" type="button" disabled={pending} onClick={onMeasure}>
            {pending ? 'Đang đo…' : results ? 'Thử lại tuyến thiếu' : 'Đo đường đi'}
          </button>
        )}
      </div>
      <p className="muted">Ô tô · Thời gian ước tính{provider && ` · ${provider}`}</p>
      {pending && <p className="muted" role="status">Đang tính tuyến cho {origins.length} mốc.</p>}
      {results && (
        <>
          <div className="meeting-route-summary num" role="status">
            {allMeasured ? (
              <>
                <p>Gần nhất {distance(Math.min(...distances))} · Xa nhất {distance(Math.max(...distances))}</p>
                <p>Chênh {distance(Math.max(...distances) - Math.min(...distances))}
                  {durations.length === origins.length && ` · Lệch ${time(Math.max(...durations) - Math.min(...durations))}`}
                </p>
              </>
            ) : measured.length > 0 ? (
              <p>Đã đo {measured.length}/{origins.length} mốc. Chưa đủ tuyến để so sánh cả nhóm.</p>
            ) : <p>Chưa lấy được tuyến đường. Có thể mở từng tuyến trong Google Maps.</p>}
          </div>
          {!allMeasured && <MeetingRouteLinks origins={origins} midpoint={midpoint} />}
          <ol className="meeting-route-list">
            {origins.map((origin, index) => {
              const route = results.get(origin.id);
              const slowest = allMeasured && durations.length === origins.length && route?.durationMillis === Math.max(...durations);
              const content = (
                <>
                  <span className="meeting-route-index num">{index + 1}</span>
                  <span>{origin.label}{slowest && <small> Đi lâu nhất</small>}</span>
                  <span className="num">
                    {route ? distance(route.distanceMeters) : 'Chưa đo được'}
                    {route?.durationMillis !== undefined && <small>{time(route.durationMillis)}</small>}
                  </span>
                </>
              );
              return (
                <li key={origin.id}>
                  {onSelect ? (
                    <button className="meeting-route-row" type="button" aria-pressed={selected === origin.id}
                      disabled={!route || route.distanceMeters === 0} onClick={() => onSelect(origin.id)}>
                      {content}
                    </button>
                  ) : <div className="meeting-route-row">{content}</div>}
                </li>
              );
            })}
          </ol>
        </>
      )}
    </section>
  );
}
