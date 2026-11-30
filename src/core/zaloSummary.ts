import type { CityId, VenueCandidate } from '../contracts/midspot.ts';
import { buildPlaceMapsUrl } from './googleMapsLinks.ts';

/** Formats top fair venue picks into a concise Vietnamese Zalo group message. */
export function formatZaloSummary(
  venues: readonly VenueCandidate[],
  zoneLabel: string,
  city: CityId,
  maxItems = 3,
): string {
  const top = venues.slice(0, Math.max(0, maxItems));
  if (top.length === 0) return '';

  const lines = [`[Midspot] Gợi ý điểm hẹn công bằng (${zoneLabel}):`];
  top.forEach((venue, index) => {
    const mapsUrl = buildPlaceMapsUrl(venue, city);
    const addr = venue.shortAddress.trim();
    const addrPart = addr ? ` (${addr})` : '';
    lines.push(
      `${index + 1}. ${venue.name}${addrPart} — xa nhất ${venue.maxMinutes} phút (chênh ${venue.spreadMinutes}p) | ${mapsUrl}`,
    );
  });
  return lines.join('\n');
}
