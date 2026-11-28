// Ported from the web panel: hostnsoft app/lib/hnsApi.ts (commit 74cb371).
// Same paths and names, sent straight to hostnsoft-api. Keep in step with it.

import { api } from '../client';
import type { DeployToken, DeployTokenKind, DeployTokenSecret } from '@/shared/types';

export const tokensApi = {
  // POST /companies/:companyId/tokens — create; raw token returned once.
  // kind defaults to "user" on the server too; sent explicitly so the
  // person's choice is what decides, not a default either side could change.
  create: (companyId: string, label: string, kind: DeployTokenKind) =>
    api<DeployTokenSecret>(`/companies/${companyId}/tokens`, {
      method: 'POST',
      body: { label, kind },
    }),

  // GET /companies/:companyId/tokens — list. Prefixes only.
  list: (companyId: string) => api<DeployToken[]>(`/companies/${companyId}/tokens`),

  // DELETE /companies/:companyId/tokens/:tokenId — revoke immediately.
  revoke: (companyId: string, tokenId: string) =>
    api<null>(`/companies/${companyId}/tokens/${tokenId}`, { method: 'DELETE' }),

  // POST /companies/:companyId/tokens/:tokenId/rotate — issue a replacement;
  // old token valid 1h. Returns the new raw token once.
  rotate: (companyId: string, tokenId: string) =>
    api<DeployTokenSecret>(`/companies/${companyId}/tokens/${tokenId}/rotate`, { method: 'POST' }),
};
