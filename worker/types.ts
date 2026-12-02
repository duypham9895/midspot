/**
 * Structural Cloudflare Worker bindings matching wrangler.jsonc.
 * Run `wrangler types` when deploying to Cloudflare to regenerate exact runtime Env types.
 */

export interface RateLimitBinding {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface AnalyticsEngineDatasetBinding {
  writeDataPoint(event?: {
    blobs?: string[];
    doubles?: number[];
    indexes?: string[];
  }): void;
}

export interface AssetsBinding {
  fetch(request: Request): Promise<Response>;
}

export interface WorkerExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

export interface WorkerEnv {
  GOOGLE_MAPS_SERVER_KEY?: string;
  VIETMAP_SERVICES_KEY?: string;
  TURNSTILE_SECRET?: string;
  TURNSTILE_HOSTNAMES?: string;
  DAILY_IP_SEARCH_LIMIT?: string;
  MY_RATE_LIMITER?: RateLimitBinding;
  PULSE_AE?: AnalyticsEngineDatasetBinding;
  ASSETS?: AssetsBinding;
}

export interface WorkerDeps {
  fetchFn?: typeof fetch;
  now?: () => number;
  dailyCounter?: Map<string, number>;
}
