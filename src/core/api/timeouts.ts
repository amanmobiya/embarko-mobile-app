/**
 * How long to wait for the API. The same numbers as the web panel's proxy
 * (hostnsoft app/lib/hnsForward.ts), which the app does not go through.
 * Reads get 5s: a screen stuck on a dead read is what someone sees as frozen.
 * Changes get 10s: a write given up on may still land.
 */
const READ_TIMEOUT_MS = 5_000;
const WRITE_TIMEOUT_MS = 10_000;

/** Writes that take longer on purpose: a restore waits for the app to start. */
const SLOW_WRITE_TIMEOUT_MS = 45_000;
const SLOW_WRITES = [/^\/companies\/[^/]+\/projects\/[^/]+\/restore$/];

/** `path` is the API path, starting with "/", without a query string. */
export function timeoutFor(method: string, path: string): number {
  if (method.toUpperCase() === 'GET') return READ_TIMEOUT_MS;
  if (SLOW_WRITES.some((r) => r.test(path))) return SLOW_WRITE_TIMEOUT_MS;
  return WRITE_TIMEOUT_MS;
}
