// Ported from the web panel: hostnsoft app/lib/hnsApi.ts (commit 74cb371).
// Same paths and names, sent straight to hostnsoft-api. Keep in step with it.

import { api } from '../client';
import type { OrphanClaimResult } from '@/shared/types';

export const orphansApi = {
  // POST /companies/:companyId/orphans/claim — keep a temporary (anonymous)
  // app by its claim link: the app name and one-time code from the link the
  // deploy handed back. 404 for a wrong code, an app already kept, or one
  // whose 24 hours ran out — the API doesn't say which.
  claim: (companyId: string, appName: string, code: string) =>
    api<OrphanClaimResult>(`/companies/${companyId}/orphans/claim`, {
      method: 'POST',
      body: { appName, code },
    }),
};
