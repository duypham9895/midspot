import type { CityId, EtaEntry, MidpointCenter, VenueCandidate } from '../contracts/midspot.ts';
import { buildPlaceMapsUrl } from './googleMapsLinks.ts';

/** Formats a computed fair midpoint, per-origin ETAs, and Google Maps search link into a Zalo group invite. */
export function formatMidpointZaloSummary(
  midpoint: MidpointCenter,
  etas: readonly EtaEntry[],
  searchLabel: string,
  mapsSearchUrl: string,
  vehicleLabel?: string,
): string {
  if (etas.length === 0) return '';
  const maxMinutes = Math.max(...etas.map((e) => e.durationMinutes));
  const minMinutes = Math.min(...etas.map((e) => e.durationMinutes));
  const spreadMinutes = Math.max(0, maxMinutes - minMinutes);
  const breakdown = etas.map((e) => `${e.originLabel} (${e.durationMinutes}p)`).join(' · ');
  const riverNote = midpoint.crossesMajorRiver ? ' · Có qua cầu' : '';
  const modeLabel = vehicleLabel ? `${searchLabel} · ${vehicleLabel}` : searchLabel;
  return [
    `[Midspot] Điểm hẹn công bằng quanh ${midpoint.zoneLabel} (${modeLabel}):`,
    `• Xa nhất ${maxMinutes} phút · chênh ${spreadMinutes}p${riverNote}`,
    `• Từ các mốc: ${breakdown}`,
    `• Xem quán quanh tâm: ${mapsSearchUrl}`,
  ].join('\n');
}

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
