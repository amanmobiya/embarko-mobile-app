// Ported from the web panel: hostnsoft app/lib/hnsApi.ts (commit 74cb371).
// Same paths and names, sent straight to hostnsoft-api. Keep in step with it.

import { api } from '../client';
import type { JoinRequest, JoinResult, JoinableWorkspace } from '@/shared/types';

// Joining through a link, for a signed-in person. The web's signed-out
// preview of a link runs on the website's own server and is not here.
// Every bad, old or disabled code is the same 404.
export const inviteLinksApi = {
  mine: (code: string) =>
    api<{
      request: { status: JoinRequest['status']; eligible: boolean; createdAt: string } | null;
    }>(`/invite-links/${encodeURIComponent(code)}/me`),
  // 403 not_eligible when the link's rule doesn't let them in.
  join: (code: string) =>
    api<JoinResult>(`/invite-links/${encodeURIComponent(code)}/join`, { method: 'POST' }),
  request: (code: string, reason?: string) =>
    api<JoinResult>(`/invite-links/${encodeURIComponent(code)}/request`, {
      method: 'POST',
      body: { reason },
    }),
  // Workspaces the caller may join because of their email's domain, and
  // joining one of them without its link.
  joinable: () => api<{ workspaces: JoinableWorkspace[] }>(`/me/joinable-workspaces`),
  joinByDomain: (companyId: string) =>
    api<JoinResult>(`/me/joinable-workspaces/${encodeURIComponent(companyId)}/join`, {
      method: 'POST',
    }),
};
