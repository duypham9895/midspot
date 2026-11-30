import type { PulseEventName } from '../contracts/midspot.ts';

const EVENT_PROP_ALLOWLIST: Record<PulseEventName, readonly string[]> = {
  session_started: ['viewport_tier'],
  origins_ready: ['origin_count', 'zero_api_count'],
  midpoint_searched: ['origin_count', 'category_id', 'map_mode'],
  exact_eta_checked: ['matrix_elements', 'reduced_from_n'],
  zalo_card_copied: ['method', 'venue_count'],
  gmaps_dir_opened: ['action', 'rank_index'],
  quota_fallback_triggered: ['reason'],
};

const MAX_BUFFER_SIZE = 50;

export interface QueuedPulseEvent {
  name: PulseEventName;
  props: Record<string, string | number | boolean>;
}

export interface VisibilityDocumentLike {
  visibilityState: string;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
}

function sanitizeProps(
  name: PulseEventName,
  rawProps?: Record<string, unknown>,
): Record<string, string | number | boolean> {
  const clean: Record<string, string | number | boolean> = {};
  if (!rawProps) return clean;
  for (const key of EVENT_PROP_ALLOWLIST[name]) {
    if (!(key in rawProps)) continue;
    const val = rawProps[key];
    if (typeof val === 'string') {
      clean[key] = val.trim().slice(0, 32);
    } else if (typeof val === 'number' && Number.isFinite(val)) {
      clean[key] = val;
    } else if (typeof val === 'boolean') {
      clean[key] = val;
    }
  }
  return clean;
}

/**
 * Buffers zero-PII events in memory and flushes once on `visibilitychange -> hidden`
 * to neutral endpoint `POST /v1/pulse` using `keepalive: true` (AC-16).
 */
export function createPulseTracker(options?: {
  endpoint?: string;
  fetchFn?: typeof fetch;
  doc?: VisibilityDocumentLike;
}) {
  const endpoint = options?.endpoint ?? '/v1/pulse';
  const fetchFn = options?.fetchFn ?? fetch;
  const doc = options?.doc ?? (typeof document !== 'undefined' ? document : undefined);

  const buffer: QueuedPulseEvent[] = [];

  function track(name: PulseEventName, props?: Record<string, unknown>): void {
    if (buffer.length >= MAX_BUFFER_SIZE) {
      buffer.shift();
    }
    buffer.push({
      name,
      props: sanitizeProps(name, props),
    });
  }

  async function flush(): Promise<boolean> {
    if (buffer.length === 0) return false;
    const events = buffer.splice(0, buffer.length);
    try {
      await fetchFn(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ events }),
        keepalive: true,
      });
      return true;
    } catch {
      return false;
    }
  }

  function attach(): () => void {
    if (!doc) return () => {};
    const onVisibilityChange = () => {
      if (doc.visibilityState === 'hidden') {
        void flush();
      }
    };
    doc.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      doc.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }

  return {
    track,
    flush,
    attach,
    getBufferedEvents: () => [...buffer],
  };
}
