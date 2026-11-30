/**
 * Where a link that opened the app should go (build guide, Module 3 step 4).
 * Emails and invites carry the web panel's addresses (embarko.ai/app/…), so
 * each one is mapped to the app's own screen for the same thing.
 *
 * An address the app has no screen for opens in the browser instead, so a
 * link never lands on "page not found".
 */
export type LinkTarget = { kind: 'route'; path: string } | { kind: 'browser'; url: string };

const WEB_HOST = 'embarko.ai';
const WEB_ORIGIN = `https://${WEB_HOST}`;

/** Splits a URL or a bare path into its path and its query string. */
function split(input: string): { path: string; query: string; web: boolean } {
  let rest = input;
  let web = false;
  const scheme = /^([a-z][a-z0-9+.-]*):\/\//i.exec(rest);
  if (scheme) {
    rest = rest.slice(scheme[0].length);
    const isWeb = /^https?$/i.test(scheme[1]);
    if (isWeb) {
      // Drop the host: "embarko.ai/app/people" → "/app/people".
      const slash = rest.indexOf('/');
      const host = slash === -1 ? rest : rest.slice(0, slash);
      web = host.replace(/^www\./, '').toLowerCase() === WEB_HOST;
      rest = slash === -1 ? '/' : rest.slice(slash);
    } else {
      // The app's own scheme: "embarko://members" → "/members".
      rest = `/${rest}`;
    }
  }
  if (!rest.startsWith('/')) rest = `/${rest}`;
  rest = rest.split('#')[0];
  const q = rest.indexOf('?');
  const path = (q === -1 ? rest : rest.slice(0, q)).replace(/\/+$/, '') || '/';
  return { path, query: q === -1 ? '' : rest.slice(q + 1), web };
}

function queryValue(query: string, name: string): string | null {
  for (const pair of query.split('&')) {
    const [key, value = ''] = pair.split('=');
    if (key === name && value) {
      try {
        return decodeURIComponent(value);
      } catch {
        return null;
      }
    }
  }
  return null;
}

/* An app's screen is /project/<id>, not /app/<id>: every address under /app
   belongs to the web panel, and the two must never be confused. */
const appRoute = (projectId: string) => `/project/${encodeURIComponent(projectId)}`;

export function resolveLink(input: string): LinkTarget {
  const { path, query, web } = split(input);
  const route = (to: string): LinkTarget => ({ kind: 'route', path: to });

  // The web panel's addresses.
  if (path === '/app') {
    // The web opens an app beside the sidebar as /app?open=<id>.
    const open = queryValue(query, 'open');
    return route(open ? appRoute(open) : '/');
  }
  const project = /^\/app\/projects\/([^/]+)/.exec(path);
  if (project) return route(appRoute(decodeURIComponent(project[1])));
  if (path === '/app/people' || path === '/app/members') return route('/members');
  if (path === '/app/capabilities') return route('/capabilities');
  if (path === '/app/settings') return route('/settings');
  // The agent guide sends people to /app/tokens for a key; it lives here now.
  if (path === '/app/settings/developer' || path === '/app/tokens') {
    return route('/settings/developer');
  }
  if (path === '/app/settings/trash') return route('/settings/trash');
  // The plan, to read. Nothing in the app sells one.
  if (path === '/app/billing') return route('/billing');
  if (path === '/app/profile') return route('/profile');
  if (path === '/app/refer') return route('/refer');
  if (path === '/app/connect') return route('/connect');
  if (path === '/app/switch-workspace') return route('/workspace-menu');
  if (path === '/app/showcase') return route('/showcase');
  if (path === '/app/showcase/new') return route('/showcase/new');

  // Any other web address has no screen in the app yet: open it on the web.
  if (web || path.startsWith('/app/')) {
    return { kind: 'browser', url: `${WEB_ORIGIN}${path}${query ? `?${query}` : ''}` };
  }

  // Already one of the app's own addresses.
  return route(path + (query ? `?${query}` : ''));
}
