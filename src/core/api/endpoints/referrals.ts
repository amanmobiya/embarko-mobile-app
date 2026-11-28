// Ported from the web panel: hostnsoft app/lib/hnsApi.ts (commit 74cb371).
// Same paths and names, sent straight to hostnsoft-api. Keep in step with it.

import { api } from '../client';
import type { MaskedPayoutMethod, MyReferral, PayoutMethodInput } from '@/shared/types';

// Refer & earn — per person, not per workspace (hostnsoft-api docs/referrals.md).
export const referralsApi = {
  // GET /referrals/me — the person's link, counts, money and history.
  me: () => api<MyReferral>('/referrals/me'),

  // POST /referrals/me/join — one click, no form; returns the same as me().
  join: () => api<MyReferral>('/referrals/me/join', { method: 'POST' }),

  // PUT /referrals/me/payout-method — answers the masked version only.
  setPayoutMethod: (method: PayoutMethodInput) =>
    api<{ payoutMethod: MaskedPayoutMethod }>('/referrals/me/payout-method', {
      method: 'PUT',
      body: method,
    }),
};
