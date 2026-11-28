// Ported from the web panel: hostnsoft app/lib/hnsApi.ts (commit 74cb371).
// Same paths and names, sent straight to hostnsoft-api. Keep in step with it.

import { api } from '../client';
import type { Preview, ShipAccepted, ShipUpdating } from '@/shared/types';

// Changes being tried at their own address (docs/previews-collaboration-plan.md
// in the workspace, P1.7). Made by the AI with "Can contribute" or more; put
// live by "Can edit".
export const previewsApi = {
  list: (companyId: string, projectId: string) =>
    api<Preview[]>(`/companies/${companyId}/projects/${projectId}/previews`),

  // Your own with "Can contribute"; anyone's with "Can edit". 409 while it deploys.
  remove: (companyId: string, projectId: string, previewId: string) =>
    api<{ deleted: true; id: string }>(
      `/companies/${companyId}/projects/${projectId}/previews/${encodeURIComponent(previewId)}`,
      {
        method: 'DELETE',
      },
    ),

  // Ask the people who can put it live to look (P2.1): the maker, or anyone
  // with "Can edit". Emails them; `notified` says how many. 409
  // preview_not_ready while it builds, nothing_to_review once it is live.
  ready: (companyId: string, projectId: string, previewId: string, note?: string) =>
    api<Preview & { notified: number }>(
      `/companies/${companyId}/projects/${projectId}/previews/${encodeURIComponent(previewId)}/ready`,
      {
        method: 'POST',
        body: note ? { note } : {},
      },
    ),

  // Bring live's newer code into the preview (P2.3): 202 when a new preview
  // version is being built from the combined code. 409 already_up_to_date,
  // merge_conflict (payload: conflicts, live, base), update_unavailable when
  // the code of one version was not kept.
  update: (companyId: string, projectId: string, previewId: string) =>
    api<{ accepted: true; merged: { live: { id: string; version: string } } }>(
      `/companies/${companyId}/projects/${projectId}/previews/${encodeURIComponent(previewId)}/update`,
      { method: 'POST', body: {} },
    ),

  // Write (or read the kept) plain-language summary of what the preview
  // changes (P2.2). 503 summary_not_configured, 409 summary_unavailable when
  // the code was not kept, 502 summary_failed.
  summarize: (companyId: string, projectId: string, previewId: string) =>
    api<Preview>(
      `/companies/${companyId}/projects/${projectId}/previews/${encodeURIComponent(previewId)}/summary`,
      {
        method: 'POST',
        body: {},
      },
    ),

  // "Not yet" on a preview someone asked about ("Can edit" only).
  notYet: (companyId: string, projectId: string, previewId: string) =>
    api<Preview>(
      `/companies/${companyId}/projects/${projectId}/previews/${encodeURIComponent(previewId)}/not-yet`,
      {
        method: 'POST',
        body: {},
      },
    ),

  // Put the preview's exact version live. 409 confirm_schedule_changes (the
  // payload lists them) until confirmSchedules is true; 409
  // preview_behind_live when live's code moved on since it started.
  // updateIfBehind: when live moved on, bring its changes into the preview
  // (and ship nothing now) instead of refusing; the answer is then
  // ShipUpdating, or 409 merge_conflict (P2.4).
  ship: (
    companyId: string,
    projectId: string,
    previewId: string,
    confirmSchedules = false,
    updateIfBehind = false,
  ) =>
    api<ShipAccepted | ShipUpdating>(
      `/companies/${companyId}/projects/${projectId}/previews/${encodeURIComponent(previewId)}/ship`,
      {
        method: 'POST',
        body: {
          ...(confirmSchedules ? { confirmSchedules: true } : {}),
          ...(updateIfBehind ? { updateIfBehind: true } : {}),
        },
      },
    ),
};
