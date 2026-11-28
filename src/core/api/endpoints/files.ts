// Ported from the web panel: hostnsoft app/lib/hnsApi.ts (commit 74cb371).
// Same paths and names, sent straight to hostnsoft-api. Keep in step with it.

import { api } from '../client';
import type { StorageUsage, StoredFile, WorkspaceStorage } from '@/shared/types';

// Per-app file storage: reading only. On the web, upload and delete go
// through the website's own server to the deploy service, which the app does
// not call, so they are not here.
export const filesApi = {
  // GET .../storage — used/quota for the app and its workspace.
  usage: (companyId: string, projectId: string) =>
    api<StorageUsage>(`/companies/${companyId}/projects/${projectId}/storage`),

  // GET .../storage/files — every file, newest first.
  list: (companyId: string, projectId: string) =>
    api<{ files: StoredFile[] }>(
      `/companies/${companyId}/projects/${projectId}/storage/files`,
    ).then((r) => r.files),

  // POST .../storage/rotate-token — replace STORAGE_TOKEN and push it to the app.
  rotateToken: (companyId: string, projectId: string) =>
    api<{ ok: true }>(`/companies/${companyId}/projects/${projectId}/storage/rotate-token`, {
      method: 'POST',
    }),

  // GET /companies/:id/storage — the workspace total.
  workspace: (companyId: string) => api<WorkspaceStorage>(`/companies/${companyId}/storage`),
};
