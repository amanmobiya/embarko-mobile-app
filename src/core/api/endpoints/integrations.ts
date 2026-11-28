// Ported from the web panel: hostnsoft app/lib/hnsApi.ts (commit 74cb371).
// Same paths and names, sent straight to hostnsoft-api. Keep in step with it.

import { api } from '../client';
import type { IntegrationsAppState, IntegrationsWorkspaceState } from '@/shared/types';

// The workspace's flow builder and flows, and whether one app may call
// them. See hostnsoft-api docs/integrations.md.
export const integrationsApi = {
  // GET /companies/:id/integrations — the workspace switch. Any member.
  workspace: (companyId: string) =>
    api<IntegrationsWorkspaceState>(`/companies/${companyId}/integrations`),

  // PUT — flip it. Owner only; anyone else gets 403 owner_required.
  setWorkspace: (companyId: string, enabled: boolean) =>
    api<IntegrationsWorkspaceState>(`/companies/${companyId}/integrations`, {
      method: 'PUT',
      body: { enabled },
    }),

  // GET .../integrations/console?format=json — a one-time signed link into
  // the integrations platform for this workspace (or one app's metrics),
  // already signed in. Opened in a new tab and never stored.
  consoleUrl: (companyId: string, projectId?: string) =>
    api<{ url: string }>(
      projectId
        ? `/companies/${companyId}/projects/${projectId}/integrations/console?format=json`
        : `/companies/${companyId}/integrations/console?format=json`,
    ),

  // POST .../integrations/request — ask the Owners to turn it on. Any
  // member; one email per app (or workspace) per day.
  requestWorkspace: (companyId: string, projectId?: string) =>
    api<{ ownersNotified: boolean }>(`/companies/${companyId}/integrations/request`, {
      method: 'POST',
      body: projectId ? { projectId } : {},
    }),

  // GET .../projects/:projectId/integrations — whether this app has it on.
  app: (companyId: string, projectId: string) =>
    api<IntegrationsAppState>(`/companies/${companyId}/projects/${projectId}/integrations`),

  // POST — turn it on. Creates the app's embed project and writes three
  // env vars the app reads: INTEGRATIONS_ORG_ID, INTEGRATIONS_PROJECT_ID,
  // INTEGRATIONS_SECRET.
  enable: (companyId: string, projectId: string) =>
    api<IntegrationsAppState>(`/companies/${companyId}/projects/${projectId}/integrations`, {
      method: 'POST',
    }),

  // DELETE — removes the three settings. Flows built in the embed stay.
  disable: (companyId: string, projectId: string) =>
    api<null>(`/companies/${companyId}/projects/${projectId}/integrations`, { method: 'DELETE' }),
};
