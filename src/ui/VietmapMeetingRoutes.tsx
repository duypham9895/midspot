import { useEffect, useRef, useState } from 'react';
import type { MidpointCenter, OriginPoint } from '../contracts/midspot';
import { MeetingRouteLinks, MeetingRoutes, type RouteMetrics } from './MeetingRoutes';

const endpoint = '/api/preview/vietmap-routes';

export function VietmapMeetingRoutes({ origins, midpoint }: {
  origins: readonly OriginPoint[];
  midpoint: MidpointCenter;
}) {
  const [available, setAvailable] = useState(false);
  const [pending, setPending] = useState(false);
  const [results, setResults] = useState<Map<string, RouteMetrics>>();
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    const status = new AbortController();
    void fetch(endpoint, { signal: status.signal }).then((response) => response.json())
      .then((data: { available?: boolean }) => setAvailable(data.available === true)).catch(() => {});
    return () => {
      status.abort();
      request.current?.abort();
    };
  }, []);

  async function measure() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    const next = new Map(results);
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          origins: origins.filter(({ id }) => !next.has(id)).map(({ id, lat, lng }) => ({ id, lat, lng })),
          destination: { lat: midpoint.lat, lng: midpoint.lng },
        }),
      });
      if (!response.ok) throw new Error('Routes unavailable');
      const data: { results: { id: string; metrics: RouteMetrics | null }[] } = await response.json();
      for (const { id, metrics } of data.results) if (metrics) next.set(id, metrics);
    } catch {
      // Missing routes stay available for an explicit retry.
    } finally {
      if (!controller.signal.aborted) {
        setResults(next);
        setPending(false);
      }
      request.current = null;
    }
  }

  return available
    ? <div className="vietmap-routes"><MeetingRoutes origins={origins} midpoint={midpoint} provider="VIETMAP"
        pending={pending} selected={null} results={results} onMeasure={() => { void measure(); }} /></div>
    : <MeetingRouteLinks origins={origins} midpoint={midpoint} />;
}
