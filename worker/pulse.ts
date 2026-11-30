import type { PulseEventName } from '../src/contracts/midspot.ts';
import type { WorkerEnv } from './types.ts';

const ALLOWED_PULSE_EVENTS = new Set<PulseEventName>([
  'session_started',
  'origins_ready',
  'midpoint_searched',
  'exact_eta_checked',
  'zalo_card_copied',
  'gmaps_dir_opened',
  'quota_fallback_triggered',
]);

const EVENT_PROP_ALLOWLIST: Record<PulseEventName, readonly string[]> = {
  session_started: ['viewport_tier'],
  origins_ready: ['origin_count', 'zero_api_count'],
  midpoint_searched: ['origin_count', 'category_id', 'map_mode'],
  exact_eta_checked: ['matrix_elements', 'reduced_from_n'],
  zalo_card_copied: ['method', 'venue_count'],
  gmaps_dir_opened: ['action', 'rank_index'],
  quota_fallback_triggered: ['reason'],
};

const STRING_ENUM_ALLOWLIST: Record<string, ReadonlySet<string>> = {
  viewport_tier: new Set(['sm', 'md', 'lg']),
  category_id: new Set(['cafe', 'restaurant', 'tea_dessert', 'bar', 'coworking', 'park', 'entertainment', 'custom']),
  map_mode: new Set(['dynamic', 'embed']),
  method: new Set(['clipboard', 'manual']),
  action: new Set(['place', 'directions']),
  reason: new Set(['worker_ip_cap', 'google_qpd', 'turnstile']),
};

export interface SanitizedPulseEvent {
  name: PulseEventName;
  props: Record<string, string | number | boolean>;
}

/** Filters an analytics event to invariant names and zero-PII allowlisted properties. */
export function sanitizePulseEvent(raw: unknown): SanitizedPulseEvent | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as { name?: unknown; props?: unknown };
  if (typeof candidate.name !== 'string' || !ALLOWED_PULSE_EVENTS.has(candidate.name as PulseEventName)) {
    return null;
  }

  const name = candidate.name as PulseEventName;
  const allowedKeys = EVENT_PROP_ALLOWLIST[name];
  const cleanProps: Record<string, string | number | boolean> = {};

  if (candidate.props && typeof candidate.props === 'object') {
    const rawProps = candidate.props as Record<string, unknown>;
    for (const key of allowedKeys) {
      if (!(key in rawProps)) continue;
      const val = rawProps[key];
      if (typeof val === 'string') {
        const trimmed = val.trim().slice(0, 32);
        const enumSet = STRING_ENUM_ALLOWLIST[key];
        if (!enumSet || enumSet.has(trimmed)) {
          cleanProps[key] = trimmed;
        }
      } else if (typeof val === 'number' && Number.isFinite(val)) {
        cleanProps[key] = val;
      } else if (typeof val === 'boolean') {
        cleanProps[key] = val;
      }
    }
  }

  return { name, props: cleanProps };
}

/** Accepts batched anonymous telemetry via POST /v1/pulse with zero cookies or PII. */
export async function handlePulseRequest(
  request: Request,
  env: WorkerEnv,
): Promise<Response> {
  let rawJson: unknown;
  try {
    rawJson = await request.json();
  } catch {
    return new Response(null, { status: 400, headers: { 'Cache-Control': 'no-store' } });
  }

  if (!rawJson || typeof rawJson !== 'object' || Array.isArray(rawJson)) {
    return new Response(null, { status: 400, headers: { 'Cache-Control': 'no-store' } });
  }

  const body = rawJson as { events?: unknown };
  const rawEvents = Array.isArray(body.events) ? body.events.slice(0, 25) : [];
  for (const rawEvent of rawEvents) {
    const sanitized = sanitizePulseEvent(rawEvent);
    if (!sanitized) continue;

    const blob1 = sanitized.name;
    const blob2 =
      typeof sanitized.props.category_id === 'string'
        ? sanitized.props.category_id
        : typeof sanitized.props.viewport_tier === 'string'
          ? sanitized.props.viewport_tier
          : typeof sanitized.props.reason === 'string'
            ? sanitized.props.reason
            : typeof sanitized.props.action === 'string'
              ? sanitized.props.action
              : typeof sanitized.props.method === 'string'
                ? sanitized.props.method
                : '';
    const double1 =
      typeof sanitized.props.origin_count === 'number'
        ? sanitized.props.origin_count
        : typeof sanitized.props.matrix_elements === 'number'
          ? sanitized.props.matrix_elements
          : typeof sanitized.props.venue_count === 'number'
            ? sanitized.props.venue_count
            : typeof sanitized.props.rank_index === 'number'
              ? sanitized.props.rank_index
              : 1;

    env.PULSE_AE?.writeDataPoint({
      blobs: [blob1, blob2],
      doubles: [double1],
      indexes: [blob1],
    });
  }

  return new Response(null, {
    status: 204,
    headers: { 'Cache-Control': 'no-store' },
  });
}
