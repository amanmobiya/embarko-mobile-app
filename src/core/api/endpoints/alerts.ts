// Ported from the web panel: hostnsoft app/lib/hnsApi.ts (commit 74cb371).
// Same paths and names, sent straight to hostnsoft-api. Keep in step with it.

import { api } from '../client';
import type { AlertChannel, AlertChannelType, AlertSettings, Incident } from '@/shared/types';

// Crash alerts — hostnsoft-api routes/alerts.routes.ts.
export const alertsApi = {
  get: (companyId: string, projectId: string) =>
    api<AlertSettings>(`/companies/${companyId}/projects/${projectId}/alerts`),
  update: (
    companyId: string,
    projectId: string,
    change: { enabled?: boolean; warnings?: boolean; mute?: '1h' | '24h' | 'off' },
  ) =>
    api<AlertSettings>(`/companies/${companyId}/projects/${projectId}/alerts`, {
      method: 'PATCH',
      body: change,
    }),
  // signingSecret: only for a generic webhook, only in this response.
  addChannel: (companyId: string, projectId: string, type: AlertChannelType, target: string) =>
    api<{ channel: AlertChannel; signingSecret: string | null }>(
      `/companies/${companyId}/projects/${projectId}/alerts/channels`,
      {
        method: 'POST',
        body: { type, target },
      },
    ),
  setChannel: (companyId: string, projectId: string, channelId: string, enabled: boolean) =>
    api<{ channel: AlertChannel }>(
      `/companies/${companyId}/projects/${projectId}/alerts/channels/${channelId}`,
      { method: 'PATCH', body: { enabled } },
    ),
  removeChannel: (companyId: string, projectId: string, channelId: string) =>
    api<void>(`/companies/${companyId}/projects/${projectId}/alerts/channels/${channelId}`, {
      method: 'DELETE',
    }),
  // channelId "owner": the app creator's email.
  test: (companyId: string, projectId: string, channelId: string) =>
    api<{ ok: true; delivered: number | null }>(
      `/companies/${companyId}/projects/${projectId}/alerts/channels/${channelId}/test`,
      { method: 'POST' },
    ),
  incidents: (companyId: string, projectId: string) =>
    api<{ incidents: Incident[] }>(`/companies/${companyId}/projects/${projectId}/incidents`),
};
