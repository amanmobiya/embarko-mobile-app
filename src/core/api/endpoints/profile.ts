// Ported from the web panel: hostnsoft app/lib/hnsApi.ts (commit 74cb371).
// Same paths and names, sent straight to hostnsoft-api. Keep in step with it.

import { api } from '../client';

// The signed-in member's profile photo, kept on 36Blocks. Sent as base64
// JSON because the API forwarder carries JSON only (hnsForward.ts).
export const profileApi = {
  // POST /auth/me/picture — PNG, JPG or WebP, at most 2 MB.
  uploadPhoto: (photo: { type: string; data: string }) =>
    api<{ avatarUrl: string | null }>('/auth/me/picture', { method: 'POST', body: photo }),

  // DELETE /auth/me/picture — back to initials.
  removePhoto: () => api<{ avatarUrl: string | null }>('/auth/me/picture', { method: 'DELETE' }),
};
