// Ported from the web panel: hostnsoft app/lib/hnsApi.ts (commit 74cb371).
// Same paths and names, sent straight to hostnsoft-api. Keep in step with it.

import { api } from '../client';
import type { Company, CompanyDetail, CompanyWithMembership } from '@/shared/types';

export const companiesApi = {
  // POST /companies — create a company.
  create: (name: string) => api<Company>('/companies', { method: 'POST', body: { name } }),

  // GET /companies — every company the current user belongs to.
  list: () => api<CompanyWithMembership[]>('/companies'),

  // GET /companies/:companyId — one company's detail, with counts.
  get: (companyId: string) => api<CompanyDetail>(`/companies/${companyId}`),

  // PATCH /companies/:companyId — rename.
  rename: (companyId: string, name: string) =>
    api<Company>(`/companies/${companyId}`, { method: 'PATCH', body: { name } }),
};
