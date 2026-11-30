import type { WorkerEnv } from './types.ts';

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const MAX_TOKEN_LENGTH = 2048;

interface SiteverifyPayload {
  success?: boolean;
  action?: string;
  hostname?: string;
  'error-codes'?: string[];
}

export type TurnstileCheckResult =
  | { ok: true }
  | { ok: false; reason: string };

/** Verifies a single-use Turnstile token server-side with fail-closed action and hostname checks. */
export async function verifyTurnstileToken(params: {
  token: unknown;
  remoteIp: string;
  expectedAction: string;
  env: WorkerEnv;
  fetchFn?: typeof fetch;
}): Promise<TurnstileCheckResult> {
  const { token, remoteIp, expectedAction, env, fetchFn = fetch } = params;

  const expectedHostnames = new Set(
    (env.TURNSTILE_HOSTNAMES ?? '')
      .split(',')
      .map((hostname) => hostname.trim().toLowerCase())
      .filter(Boolean),
  );

  if (
    !env.TURNSTILE_SECRET ||
    expectedHostnames.size === 0 ||
    typeof token !== 'string' ||
    token.length === 0 ||
    token.length > MAX_TOKEN_LENGTH
  ) {
    return { ok: false, reason: 'missing_turnstile_config_or_token' };
  }

  let payload: SiteverifyPayload;
  try {
    const response = await fetchFn(SITEVERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      signal: AbortSignal.timeout(10_000),
      body: new URLSearchParams({
        secret: env.TURNSTILE_SECRET,
        response: token,
        remoteip: remoteIp,
      }),
    });

    if (!response.ok) {
      return { ok: false, reason: `siteverify_http_${response.status}` };
    }

    payload = (await response.json()) as SiteverifyPayload;
  } catch {
    return { ok: false, reason: 'siteverify_unreachable' };
  }

  const normalizedHostname = typeof payload.hostname === 'string'
    ? payload.hostname.trim().toLowerCase()
    : '';

  if (
    payload.success !== true ||
    payload.action !== expectedAction ||
    !normalizedHostname ||
    !expectedHostnames.has(normalizedHostname)
  ) {
    return { ok: false, reason: 'turnstile_validation_failed' };
  }

  return { ok: true };
}
