/**
 * Reads what the sign-in page sent back to the app, e.g.
 * embarko://auth?token=… . The token may be in the query or after a "#", and
 * under any of the names the web panel accepts (hostnsoft app/lib/session.tsx).
 */
const TOKEN_KEYS = [
  'proxy_auth_token',
  'token',
  'access_token',
  'accessToken',
  'auth_token',
  'authToken',
];

export type SignInReturn =
  { kind: 'token'; token: string } | { kind: 'error'; code: string } | { kind: 'none' };

function params(part: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const pair of part.split('&')) {
    if (!pair) continue;
    const eq = pair.indexOf('=');
    const key = eq === -1 ? pair : pair.slice(0, eq);
    const value = eq === -1 ? '' : pair.slice(eq + 1);
    try {
      out.set(decodeURIComponent(key), decodeURIComponent(value.replace(/\+/g, ' ')));
    } catch {
      // A badly encoded pair is not a token; skip it.
    }
  }
  return out;
}

export function parseSignInReturn(url: string): SignInReturn {
  const hashAt = url.indexOf('#');
  const hash = hashAt === -1 ? '' : url.slice(hashAt + 1);
  const beforeHash = hashAt === -1 ? url : url.slice(0, hashAt);
  const queryAt = beforeHash.indexOf('?');
  const query = queryAt === -1 ? '' : beforeHash.slice(queryAt + 1);

  const all = new Map([...params(hash), ...params(query)]);
  for (const key of TOKEN_KEYS) {
    const token = all.get(key);
    if (token) return { kind: 'token', token };
  }
  const code = all.get('auth_error');
  if (code !== undefined) return { kind: 'error', code };
  return { kind: 'none' };
}

/** True for the address the sign-in page returns to: <scheme>://auth… */
export function isSignInReturn(url: string): boolean {
  return /^[a-z][a-z0-9+.-]*:\/\/auth(?:[/?#]|$)/i.test(url) || /^\/?auth(?:[/?#]|$)/i.test(url);
}

/** The same two messages the web panel shows (hostnsoft app/lib/session.tsx). */
export function signInErrorMessage(code: string): string {
  switch (code) {
    case 'invalid_token':
      return 'That sign-in link was invalid or expired. Please try again.';
    default:
      return 'Sign-in didn’t complete. Please try again.';
  }
}
