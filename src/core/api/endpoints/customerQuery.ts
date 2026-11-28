// Ported from the web panel: hostnsoft app/lib/hnsApi.ts (commit 74cb371).
// Same paths and names, sent straight to hostnsoft-api. Keep in step with it.

import { api } from '../client';

export const customerQueryApi = {
  // POST /companies/:companyId/customer-query — feedback from a signed-in
  // user. The API takes the email from the verified session, so don't send one;
  // these land under "Dashboard Queries" in /admin.
  create: (companyId: string, type: 'feature' | 'feedback', message: string) =>
    api<{ id: string }>(`/companies/${companyId}/customer-query`, {
      method: 'POST',
      body: { type, message },
    }),
};
