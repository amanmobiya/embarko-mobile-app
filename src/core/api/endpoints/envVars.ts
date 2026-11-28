// Ported from the web panel: hostnsoft app/lib/hnsApi.ts (commit 74cb371).
// Same paths and names, sent straight to hostnsoft-api. Keep in step with it.

import { api } from '../client';
import type { EnvVar } from '@/shared/types';

export const envVarsApi = {
  // GET .../env-vars — list. Values are plaintext; mask in UI.
  list: (companyId: string, projectId: string) =>
    api<EnvVar[]>(`/companies/${companyId}/projects/${projectId}/env-vars`),

  // PUT .../env-vars — bulk upsert. Keys omitted are left as-is.
  set: (companyId: string, projectId: string, vars: { key: string; value: string }[]) =>
    api<EnvVar[]>(`/companies/${companyId}/projects/${projectId}/env-vars`, {
      method: 'PUT',
      body: { vars },
    }),

  // DELETE .../env-vars/:key — remove one variable by key.
  remove: (companyId: string, projectId: string, key: string) =>
    api<null>(`/companies/${companyId}/projects/${projectId}/env-vars/${encodeURIComponent(key)}`, {
      method: 'DELETE',
    }),
};
