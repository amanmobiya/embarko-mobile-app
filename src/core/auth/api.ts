import { api, send } from '@/core/api/client';
import { HnsError } from '@/core/api/errors';

import { normalizeMe } from './normalize';
import type { Me } from './types';

/** MSG91's own session service. The token is its session too. */
const MSG91_BASE = 'https://routes.msg91.com';

/**
 * Turns the token the sign-in page returned into a session on the API.
 * POST /auth/msg91/exchange. Throws HnsError when the token is refused.
 */
export async function exchangeToken(token: string): Promise<void> {
  await api('/auth/msg91/exchange', { method: 'POST', body: { token }, token });
}

/** GET /auth/me: who is signed in and their workspaces. */
export async function fetchMe(token?: string): Promise<Me> {
  const data = await api('/auth/me', token ? { token } : {});
  const me = normalizeMe(data);
  if (!me) throw new HnsError('Not authenticated', 401);
  return me;
}

/** POST /auth/switch-company: tells the API which workspace is open. */
export async function switchWorkspace(companyId: string): Promise<void> {
  await api('/auth/switch-company', { method: 'POST', body: { companyId } });
}

/**
 * Ends the session everywhere: on the API, then on MSG91, as the web panel
 * does (hostnsoft app/lib/api.ts: logout). Never throws; the caller wipes the
 * phone's copy whatever happens here.
 */
export async function endSession(token: string): Promise<void> {
  await api('/auth/logout', { method: 'POST', token }).catch(() => {});
  await send(
    `${MSG91_BASE}/api/c/logout`,
    { method: 'DELETE', headers: { proxy_auth_token: token } },
    10_000,
  ).catch(() => {});
}
