// Ported from the web panel: hostnsoft app/lib/hnsApi.ts (commit 74cb371).
// Same paths and names, sent straight to hostnsoft-api. Keep in step with it.

import { api } from '../client';
import type { Deployment, SourceDownload } from '@/shared/types';

export const deploymentsApi = {
  // GET .../source — a 10-minute download link to the code of live, or of
  // one deploy. "Can contribute" or more; the owner can turn it off for
  // contributors.
  source: (companyId: string, projectId: string, deploymentId?: string) =>
    api<SourceDownload>(
      `/companies/${companyId}/projects/${projectId}/source${deploymentId ? `?deployment=${encodeURIComponent(deploymentId)}` : ''}`,
    ),

  // GET .../deployments — deploy history, newest first.
  list: (companyId: string, projectId: string) =>
    api<Deployment[]>(`/companies/${companyId}/projects/${projectId}/deployments`),

  // POST .../deployments/:deploymentId/rollback — put an earlier deploy back in
  // service. A pointer flip onto the image that deploy already built, so it
  // takes seconds and never rebuilds; custom domains and env vars are left
  // exactly as they are. History isn't rewritten: this lands as a brand-new
  // deployment (its own version, `triggeredBy` prefixed "rollback:"), which is
  // what comes back. 422 if the target never succeeded or has no image.
  rollback: (companyId: string, projectId: string, deploymentId: string) =>
    api<Deployment>(
      `/companies/${companyId}/projects/${projectId}/deployments/${deploymentId}/rollback`,
      { method: 'POST' },
    ),

  // GET .../deployments/:id — one deploy, to follow a Put it live.
  get: (companyId: string, projectId: string, deploymentId: string) =>
    api<Deployment>(
      `/companies/${companyId}/projects/${projectId}/deployments/${encodeURIComponent(deploymentId)}`,
    ),
};
