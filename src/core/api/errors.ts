/**
 * The one error every API call throws. The same shape as the web panel's
 * HnsError (hostnsoft app/lib/client.ts), because screens branch on it.
 */
export class HnsError extends Error {
  status: number;
  details?: { path: string; message: string }[];
  /** Machine-readable code some errors carry (e.g. BILLING_CUSTOMER_NOT_FOUND). */
  code?: string;
  /** The parsed error body, untouched: some non-2xx answers carry data the UI needs. */
  payload?: unknown;

  constructor(
    message: string,
    status: number,
    details?: { path: string; message: string }[],
    code?: string,
    payload?: unknown,
  ) {
    super(message);
    this.name = 'HnsError';
    this.status = status;
    this.details = details;
    this.code = code;
    this.payload = payload;
  }
}

/**
 * The status the app uses when the API gave no answer at all: no network, a
 * timeout, or the API is down. The web panel's proxy answers 502 for the same
 * cases, so screens can treat both alike.
 */
export const UNREACHABLE = 502;

export const UNREACHABLE_MESSAGE = 'Can’t reach Embarko right now.';

/** True when the API never answered, as opposed to answering "no". */
export function isUnreachable(e: unknown): boolean {
  return e instanceof HnsError && e.status === UNREACHABLE && e.code === 'unreachable';
}

/** True when the API answered and refused (4xx): the request itself is wrong. */
export function isRefused(e: unknown): boolean {
  return e instanceof HnsError && e.status >= 400 && e.status < 500;
}

export function messageForStatus(status: number): string {
  switch (status) {
    case 401:
      return 'Your session has expired. Please sign in again.';
    case 403:
      return 'You don’t have permission to do that.';
    case 404:
      return 'Not found.';
    case 409:
      return 'That conflicts with something that already exists.';
    default:
      return 'Something went wrong. Please try again.';
  }
}

/** Turns a non-2xx answer into an HnsError, reading the body defensively. */
export function errorFromResponse(status: number, data: unknown): HnsError {
  const body = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
  const message =
    typeof body.error === 'string' && body.error ? body.error : messageForStatus(status);
  const details = Array.isArray(body.details)
    ? (body.details as { path: string; message: string }[])
    : undefined;
  const code = typeof body.code === 'string' ? body.code : undefined;
  return new HnsError(message, status, details, code, data);
}

/**
 * The words to show for any failure (build guide, Module 2 step 10). The
 * API's own message when it gave one, plain words otherwise. Never a raw
 * error, a status code or a stack.
 */
export function errorMessage(e: unknown): string {
  if (e instanceof HnsError) return e.message;
  return 'Something went wrong. Please try again.';
}
