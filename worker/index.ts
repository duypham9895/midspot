import {
  handleAutocomplete,
  handleExactEta,
  handlePlacePoint,
  handlePlacesSearch,
  jsonNoStore,
  quotaFallbackResponse,
} from './googleProxy.ts';
import { handlePulseRequest } from './pulse.ts';
import { handleResolveShortUrl } from './resolveShortUrl.ts';
import { handleRoadRoutes } from './roadRoutes.ts';
import { verifyTurnstileToken } from './turnstile.ts';
import type { WorkerDeps, WorkerEnv, WorkerExecutionContext } from './types.ts';

const BANNED_TRACKER_PATHS = new Set([
  '/collect',
  '/event',
  '/track',
  '/beacon',
  '/metrics',
  '/api/event',
]);

async function hashClientIp(clientIp: string, nowMs: number): Promise<string> {
  const dayBucket = new Date(nowMs).toISOString().slice(0, 10);
  const input = new TextEncoder().encode(`${dayBucket}:${clientIp}`);
  const digest = await crypto.subtle.digest('SHA-256', input);
  return Array.from(new Uint8Array(digest.slice(0, 8)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');
}

async function checkRateLimit(
  clientIp: string,
  scope: 'autocomplete' | 'search' | 'exact_eta',
  env: WorkerEnv,
  deps: WorkerDeps,
): Promise<boolean> {
  const nowMs = (deps.now ?? Date.now)();
  const ipHash = await hashClientIp(clientIp, nowMs);
  const bucket = scope === 'autocomplete' ? 'ac' : 'paid';
  const key = `${bucket}:${ipHash}`;

  if (env.MY_RATE_LIMITER) {
    const res = await env.MY_RATE_LIMITER.limit({ key });
    if (!res.success) return false;
  }

  if (deps.dailyCounter) {
    const parsedLimit = Number(env.DAILY_IP_SEARCH_LIMIT ?? '10');
    const dailyCap = Number.isFinite(parsedLimit) && parsedLimit > 0 ? parsedLimit : 10;
    const limit = scope === 'autocomplete' ? dailyCap * 3 : dailyCap;
    const prev = deps.dailyCounter.get(key) ?? 0;
    if (prev >= limit) return false;
    deps.dailyCounter.set(key, prev + 1);
  }

  return true;
}

async function readJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

function logStructured(entry: Record<string, unknown>): void {
  console.log(JSON.stringify(entry));
}

/** Main Cloudflare Worker request handler with testable dependency injection. */
export async function handleWorkerRequest(
  request: Request,
  env: WorkerEnv,
  _ctx?: WorkerExecutionContext,
  deps: WorkerDeps = {},
): Promise<Response> {
  const startedAt = (deps.now ?? Date.now)();
  const fetchFn = deps.fetchFn ?? fetch;
  const url = new URL(request.url);
  const path = url.pathname;
  const clientIp =
    request.headers.get('CF-Connecting-IP')?.trim() ||
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    'unknown';

  const finish = (response: Response): Response => {
    logStructured({
      msg: 'midspot_worker_request',
      method: request.method,
      path,
      status: response.status,
      latencyMs: Math.max(0, (deps.now ?? Date.now)() - startedAt),
    });
    return response;
  };

  if (BANNED_TRACKER_PATHS.has(path)) {
    return finish(jsonNoStore({ error: 'Not found' }, 404));
  }

  if (request.method === 'GET' && path === '/api/health') {
    return finish(jsonNoStore({ ok: true, service: 'midspot' }));
  }

  if (request.method === 'POST' && path === '/v1/pulse') {
    return finish(await handlePulseRequest(request, env));
  }

  if (request.method === 'POST' && path === '/api/resolve-short-url') {
    const body = await readJsonBody(request);
    if (!body) return finish(jsonNoStore({ error: 'Invalid JSON payload' }, 400));

    const allowed = await checkRateLimit(clientIp, 'autocomplete', env, deps);
    if (!allowed) return finish(quotaFallbackResponse('worker_ip_cap'));

    return finish(await handleResolveShortUrl(body, fetchFn));
  }

  if (request.method === 'POST' && path === '/api/road-routes') {
    const body = await readJsonBody(request);
    if (!body) return finish(jsonNoStore({ error: 'Invalid JSON payload' }, 400));

    const allowed = await checkRateLimit(clientIp, 'autocomplete', env, deps);
    if (!allowed) return finish(quotaFallbackResponse('worker_ip_cap'));

    return finish(await handleRoadRoutes(body, env, fetchFn));
  }

  if (request.method === 'POST' && (path === '/api/autocomplete' || path === '/api/place-point')) {
    const body = await readJsonBody(request);
    if (!body) return finish(jsonNoStore({ error: 'Invalid JSON payload' }, 400));

    const allowed = await checkRateLimit(clientIp, 'autocomplete', env, deps);
    if (!allowed) return finish(quotaFallbackResponse('worker_ip_cap'));

    return finish(
      path === '/api/autocomplete'
        ? await handleAutocomplete(body, env, fetchFn)
        : await handlePlacePoint(body, env, fetchFn),
    );
  }

  if (request.method === 'POST' && (path === '/api/search' || path === '/api/exact-eta')) {
    const body = await readJsonBody(request);
    if (!body) return finish(jsonNoStore({ error: 'Invalid JSON payload' }, 400));

    const expectedAction = path === '/api/search' ? 'midpoint_search' : 'exact_eta';
    const turnstile = await verifyTurnstileToken({
      token: body.turnstileToken,
      remoteIp: clientIp,
      expectedAction,
      env,
      fetchFn,
    });
    if (!turnstile.ok) {
      return finish(
        jsonNoStore(
          {
            error: {
              code: 'TURNSTILE_REQUIRED',
              messageVi: 'Cần xác thực Turnstile hợp lệ trước khi tìm kiếm.',
              recoverableToEmbed: true,
            },
            fallbackToEmbed: true,
            reason: turnstile.reason,
          },
          403,
        ),
      );
    }

    const scope = path === '/api/search' ? 'search' : 'exact_eta';
    const allowed = await checkRateLimit(clientIp, scope, env, deps);
    if (!allowed) return finish(quotaFallbackResponse('worker_ip_cap'));

    return finish(
      path === '/api/search'
        ? await handlePlacesSearch(body, env, fetchFn)
        : await handleExactEta(body, env, fetchFn),
    );
  }

  if (path.startsWith('/api/') || path.startsWith('/v1/')) {
    return finish(jsonNoStore({ error: 'Not found' }, 404));
  }

  if (env.ASSETS) {
    return finish(await env.ASSETS.fetch(request));
  }

  return finish(jsonNoStore({ error: 'Not found' }, 404));
}

export default {
  async fetch(
    request: Request,
    env: WorkerEnv,
    ctx: WorkerExecutionContext,
  ): Promise<Response> {
    return handleWorkerRequest(request, env, ctx);
  },
};
