// Ported from the web panel: hostnsoft app/lib/hnsApi.ts (commit 74cb371).
// Same paths and names, sent straight to hostnsoft-api. Keep in step with it.

import { api } from '../client';
import type { BillingPlan, BillingStatus } from '@/shared/types';

// Read-only on purpose. The app shows the plan and never sells one: no pay
// button and no payment link (build guide, Module 9). The web panel's calls
// that change a plan, add a card or apply a coupon are left out, so nothing
// in the app can reach them.
export const billingApi = {
  // GET /billing/plans — the public plans, in display order.
  plans: () => api<BillingPlan[]>('/billing/plans'),

  // GET /companies/:companyId/billing — live subscriptions with their plans.
  // An empty list means billing hasn't been set up for the company yet.
  status: (companyId: string) => api<BillingStatus>(`/companies/${companyId}/billing`),
};
