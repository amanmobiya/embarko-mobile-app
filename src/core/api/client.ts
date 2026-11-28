import { env } from '@/core/config/env';

import { HnsError, UNREACHABLE, UNREACHABLE_MESSAGE, errorFromResponse } from './errors';
import { timeoutFor } from './timeouts';

/**
 * The one way the app talks to hostnsoft-api. It calls the API directly
 * (build guide, section 14) and adds the session header itself; there is no
 * proxy in between, so the timeouts and the "can't reach" error live here.
 */

type ApiInit = {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
  /** Send this token instead of the session's (the sign-in exchange, logout). */
  token?: string | null;
};

/** Set once by the session (src/core/auth): where the token is read from. */
let getToken: () => string | null = () => null;
let onUnauthorized: () => void = () => {};

export function configureApi(options: {
  getToken: () => string | null;
  onUnauthorized: () => void;
}): void {
  getToken = options.getToken;
  onUnauthorized = options.onUnauthorized;
}

/** Sends one request and gives up after `ms`. Never throws anything but HnsError. */
export async function send(
  url: string,
  init: { method: string; headers: Record<string, string>; body?: string; signal?: AbortSignal },
  ms: number,
): Promise<{ status: number; ok: boolean; text: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  const onOuterAbort = () => controller.abort();
  init.signal?.addEventListener('abort', onOuterAbort);
  try {
    const res = await fetch(url, {
      method: init.method,
      headers: init.headers,
      body: init.body,
      signal: controller.signal,
    });
    const text = res.status === 204 ? '' : await res.text().catch(() => '');
    return { status: res.status, ok: res.ok, text };
  } catch (e) {
    // The caller cancelled its own read (a screen closed): pass that on as is.
    if (init.signal?.aborted) throw e;
    throw new HnsError(UNREACHABLE_MESSAGE, UNREACHABLE, undefined, 'unreachable');
  } finally {
    clearTimeout(timer);
    init.signal?.removeEventListener('abort', onOuterAbort);
  }
}

function parse(text: string): unknown {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/**
 * Calls the API. `path` starts with "/" and is the same path the web panel
 * uses in hnsApi.ts. Returns parsed JSON, or null for 204. Throws HnsError.
 */
export async function api<T = unknown>(path: string, init: ApiInit = {}): Promise<T> {
  const method = init.method ?? 'GET';
  const token = init.token !== undefined ? init.token : getToken();

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (token) headers.proxy_auth_token = token;
  const hasBody = init.body !== undefined;
  if (hasBody) headers['Content-Type'] = 'application/json';

  const res = await send(
    `${env.apiUrl}${path}`,
    { method, headers, body: hasBody ? JSON.stringify(init.body) : undefined, signal: init.signal },
    timeoutFor(method, path.split('?')[0]),
  );

  if (res.status === 204) return null as T;
  const data = parse(res.text);

  if (!res.ok) {
    // Some 401s are answers, not a dead session, so the session confirms with
    // /auth/me before signing anyone out. Not for a call that brought its own
    // token: that is the sign-in or the logout itself.
    if (res.status === 401 && init.token === undefined) onUnauthorized();
    throw errorFromResponse(res.status, data);
  }
  return data as T;
}
