export type TurnstileAction = 'midpoint_search' | 'exact_eta';

interface TurnstileGlobalApi {
  render(
    container: HTMLElement,
    options: {
      sitekey: string;
      action?: string;
      execution?: 'render' | 'execute';
      appearance?: 'always' | 'execute' | 'interaction-only';
      callback?: (token: string) => void;
      'error-callback'?: () => void;
      'expired-callback'?: () => void;
    },
  ): string;
  execute(widgetId: string): void;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
}

const TURNSTILE_SCRIPT_SRC =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

let scriptPromise: Promise<TurnstileGlobalApi | null> | null = null;

function readTurnstileGlobal(): TurnstileGlobalApi | null {
  const win = globalThis as typeof globalThis & { turnstile?: TurnstileGlobalApi };
  return win.turnstile ?? null;
}

function loadTurnstileScript(): Promise<TurnstileGlobalApi | null> {
  const existing = readTurnstileGlobal();
  if (existing) return Promise.resolve(existing);
  if (typeof document === 'undefined') return Promise.resolve(null);

  if (!scriptPromise) {
    scriptPromise = new Promise((resolve) => {
      const prior = document.querySelector<HTMLScriptElement>(
        'script[data-midspot-turnstile="1"]',
      );
      if (prior) {
        prior.addEventListener('load', () => resolve(readTurnstileGlobal()), { once: true });
        prior.addEventListener('error', () => {
          scriptPromise = null;
          resolve(null);
        }, { once: true });
        return;
      }

      const script = document.createElement('script');
      script.src = TURNSTILE_SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      script.dataset.midspotTurnstile = '1';
      script.onload = () => resolve(readTurnstileGlobal());
      script.onerror = () => {
        scriptPromise = null;
        resolve(null);
      };
      document.head.appendChild(script);
    });
  }

  return scriptPromise;
}

function getOrCreateContainer(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  let el = document.querySelector<HTMLElement>('[data-midspot-turnstile-host="1"]');
  if (!el) {
    el = document.createElement('div');
    el.dataset.midspotTurnstileHost = '1';
    el.setAttribute('aria-hidden', 'true');
    el.style.position = 'fixed';
    el.style.left = '-9999px';
    el.style.top = '0';
    el.style.width = '1px';
    el.style.height = '1px';
    el.style.opacity = '0';
    el.style.pointerEvents = 'none';
    document.body.appendChild(el);
  }
  return el;
}

export interface TurnstileClient {
  readonly isEnabled: boolean;
  getToken(action: TurnstileAction): Promise<string | null>;
}

/** Manages explicit single-use Cloudflare Turnstile widget execution and cleanup. */
export function createTurnstileClient(siteKey?: string): TurnstileClient {
  const trimmedKey = siteKey?.trim() ?? '';
  const isEnabled = trimmedKey.length > 0;

  async function getToken(action: TurnstileAction): Promise<string | null> {
    if (!isEnabled || typeof window === 'undefined' || typeof document === 'undefined') {
      return null;
    }

    const api = await loadTurnstileScript();
    const host = getOrCreateContainer();
    if (!api || !host) return null;

    return new Promise<string | null>((resolve) => {
      let widgetId = '';
      let settled = false;

      const finish = (token: string | null) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeoutId);
        if (widgetId) {
          try {
            api.reset(widgetId);
            api.remove(widgetId);
          } catch {
            // Widget already removed.
          }
        }
        resolve(token);
      };

      const timeoutId = setTimeout(() => finish(null), 12_000);

      try {
        widgetId = api.render(host, {
          sitekey: trimmedKey,
          action,
          execution: 'execute',
          appearance: 'interaction-only',
          callback: (token) => finish(token),
          'error-callback': () => finish(null),
          'expired-callback': () => finish(null),
        });
        api.execute(widgetId);
      } catch {
        finish(null);
      }
    });
  }

  return { isEnabled, getToken };
}
