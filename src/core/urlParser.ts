import type { MidspotError, OriginPoint } from '../contracts/midspot.ts';

export type ParseMapsUrlResult =
  | { ok: true; origin: OriginPoint }
  | { ok: false; error: MidspotError };

const SHORT_MAPS_HOST_RE = /^https?:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps)\b/i;
const EXACT_PIN_RE = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/g;
const VIEWPORT_AT_RE = /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/;
const PLAIN_COORDS_RE = /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/;
const PLACE_SEGMENT_RE = /\/maps\/place\/([^/]+)/i;
const COORD_QUERY_KEYS = ['q', 'query', 'll', 'destination', 'center', 'daddr'] as const;

function makeInvalidUrlError(messageVi: string): ParseMapsUrlResult {
  return {
    ok: false,
    error: {
      code: 'INVALID_URL',
      messageVi,
      recoverableToEmbed: false,
    },
  };
}

function isValidCoordinates(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180 &&
    !(Math.abs(lat) < 1e-7 && Math.abs(lng) < 1e-7)
  );
}

function extractPlaceLabel(rawUrl: string, lat: number, lng: number): string {
  const match = rawUrl.match(PLACE_SEGMENT_RE);
  if (match && match[1] && !match[1].startsWith('@')) {
    try {
      const decoded = decodeURIComponent(match[1].replaceAll('+', ' ')).trim();
      if (decoded && !PLAIN_COORDS_RE.test(decoded)) {
        return decoded;
      }
    } catch {
      // Fallback to coordinate label when percent-encoding is malformed.
    }
  }
  return `Ghim bản đồ (${lat.toFixed(3)}, ${lng.toFixed(3)})`;
}

function extractQueryParamCoords(rawUrl: string): { lat: number; lng: number } | null {
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`);
  } catch {
    return null;
  }

  for (const key of COORD_QUERY_KEYS) {
    const val = parsedUrl.searchParams.get(key)?.trim();
    if (!val) continue;
    const match = val.match(PLAIN_COORDS_RE);
    if (!match) continue;
    const lat = Number(match[1]);
    const lng = Number(match[2]);
    if (isValidCoordinates(lat, lng)) {
      return { lat, lng };
    }
  }
  return null;
}

/** Returns true when input is a shortened Google Maps URL needing server-side redirect expansion. */
export function isShortGoogleMapsUrl(rawInput: string): boolean {
  return SHORT_MAPS_HOST_RE.test(rawInput.trim());
}

/** Parses pasted Google Maps links or plain `lat, lng` coordinates into an OriginPoint without API calls. */
export function parseGoogleMapsOriginUrl(
  rawInput: string,
  idFactory: () => string = () => crypto.randomUUID(),
): ParseMapsUrlResult {
  const raw = rawInput.trim();
  if (!raw) {
    return makeInvalidUrlError('Vui lòng dán link Google Maps hoặc toạ độ lat, lng.');
  }

  if (SHORT_MAPS_HOST_RE.test(raw)) {
    return makeInvalidUrlError(
      'Link rút gọn maps.app.goo.gl chưa có toạ độ trực tiếp. Hãy mở link trên trình duyệt rồi copy URL đầy đủ hoặc gõ tên địa điểm.',
    );
  }

  let coords: { lat: number; lng: number } | null = null;

  const pinMatches = [...raw.matchAll(EXACT_PIN_RE)];
  if (pinMatches.length > 0) {
    const lastPin = pinMatches[pinMatches.length - 1];
    const lat = Number(lastPin[1]);
    const lng = Number(lastPin[2]);
    if (isValidCoordinates(lat, lng)) {
      coords = { lat, lng };
    }
  }

  if (!coords) {
    coords = extractQueryParamCoords(raw);
  }

  if (!coords) {
    const viewportMatch = raw.match(VIEWPORT_AT_RE);
    if (viewportMatch) {
      const lat = Number(viewportMatch[1]);
      const lng = Number(viewportMatch[2]);
      if (isValidCoordinates(lat, lng)) {
        coords = { lat, lng };
      }
    }
  }

  if (!coords) {
    const plainMatch = raw.match(PLAIN_COORDS_RE);
    if (plainMatch) {
      const lat = Number(plainMatch[1]);
      const lng = Number(plainMatch[2]);
      if (isValidCoordinates(lat, lng)) {
        coords = { lat, lng };
      }
    }
  }

  if (!coords) {
    return makeInvalidUrlError('Link Google Maps chưa chứa toạ độ hợp lệ (!3d/!4d, @lat,lng hoặc q=lat,lng).');
  }

  return {
    ok: true,
    origin: {
      id: idFactory(),
      label: extractPlaceLabel(raw, coords.lat, coords.lng),
      lat: coords.lat,
      lng: coords.lng,
      source: 'maps_url',
    },
  };
}
