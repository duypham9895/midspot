import type { MidspotError } from '../src/contracts/midspot.ts';
import { isShortGoogleMapsUrl, parseGoogleMapsOriginUrl } from '../src/core/urlParser.ts';
import { jsonNoStore } from './googleProxy.ts';

const MAX_REDIRECT_HOPS = 3;
const HOP_TIMEOUT_MS = 6_000;
const ALLOWED_REDIRECT_HOSTS = new Set([
  'maps.app.goo.gl',
  'goo.gl',
  'google.com',
  'www.google.com',
  'maps.google.com',
  'google.com.vn',
  'www.google.com.vn',
  'maps.google.com.vn',
  'consent.google.com',
]);

function invalidShortUrlResponse(messageVi: string, status = 422): Response {
  const error: MidspotError = {
    code: 'INVALID_URL',
    messageVi,
    recoverableToEmbed: false,
  };
  return jsonNoStore({ error }, status);
}

function normalizeInitialShortUrl(rawUrl: unknown): URL | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 512 || !isShortGoogleMapsUrl(trimmed)) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if ((parsed.protocol !== 'https:' && parsed.protocol !== 'http:') || parsed.username || parsed.password || parsed.port) {
    return null;
  }
  parsed.protocol = 'https:';

  const host = parsed.hostname.toLowerCase();
  if (host === 'maps.app.goo.gl') {
    if (parsed.pathname.length <= 1) return null;
    return parsed;
  }
  if (host === 'goo.gl') {
    if (!parsed.pathname.startsWith('/maps/')) return null;
    return parsed;
  }

  return null;
}

function normalizeNextHopUrl(locationHeader: string, baseUrl: URL): URL | null {
  let next: URL;
  try {
    next = new URL(locationHeader, baseUrl);
  } catch {
    return null;
  }
  if (next.protocol !== 'https:' || next.username || next.password || next.port) {
    return null;
  }
  const host = next.hostname.toLowerCase();
  if (!ALLOWED_REDIRECT_HOSTS.has(host)) {
    return null;
  }
  return next;
}

/** Resolves shortened Google Maps links server-side with strict SSRF host allowlist and manual redirects. */
export async function handleResolveShortUrl(
  body: Record<string, unknown>,
  fetchFn: typeof fetch = fetch,
): Promise<Response> {
  const initialUrl = normalizeInitialShortUrl(body.url);
  if (!initialUrl) {
    return invalidShortUrlResponse('Chỉ hỗ trợ mở rộng link rút gọn Google Maps (maps.app.goo.gl hoặc goo.gl/maps).', 400);
  }

  let currentUrl = initialUrl;

  for (let hop = 0; hop < MAX_REDIRECT_HOPS; hop += 1) {
    let res: Response;
    try {
      res = await fetchFn(currentUrl.toString(), {
        method: 'HEAD',
        redirect: 'manual',
        signal: AbortSignal.timeout(HOP_TIMEOUT_MS),
      });
      if (res.status === 405 || res.status === 501) {
        res = await fetchFn(currentUrl.toString(), {
          method: 'GET',
          redirect: 'manual',
          signal: AbortSignal.timeout(HOP_TIMEOUT_MS),
        });
      }
    } catch {
      return invalidShortUrlResponse('Không kết nối được tới máy chủ Google Maps để mở rộng link rút gọn.');
    }

    if (res.status < 300 || res.status >= 400) {
      break;
    }

    const location = res.headers.get('location')?.trim();
    if (!location) {
      break;
    }

    const nextUrl = normalizeNextHopUrl(location, currentUrl);
    if (!nextUrl) {
      return invalidShortUrlResponse('Link rút gọn chuyển hướng tới tên miền không hợp lệ.');
    }

    if (nextUrl.hostname.toLowerCase() === 'consent.google.com') {
      const continueTarget = nextUrl.searchParams.get('continue')?.trim();
      if (continueTarget) {
        const consentParsed = parseGoogleMapsOriginUrl(continueTarget);
        if (consentParsed.ok) {
          return jsonNoStore({ origin: consentParsed.origin, resolvedUrl: continueTarget });
        }
        const safeContinue = normalizeNextHopUrl(continueTarget, nextUrl);
        if (safeContinue) {
          currentUrl = safeContinue;
          continue;
        }
      }
    }

    const parsed = parseGoogleMapsOriginUrl(nextUrl.toString());
    if (parsed.ok) {
      return jsonNoStore({ origin: parsed.origin, resolvedUrl: nextUrl.toString() });
    }

    currentUrl = nextUrl;
  }

  return invalidShortUrlResponse(
    'Không mở rộng được toạ độ từ link rút gọn này. Hãy mở link trên trình duyệt rồi copy URL đầy đủ hoặc gõ tên địa điểm.',
  );
}
