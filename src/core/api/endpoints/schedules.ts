// Ported from the web panel: hostnsoft app/lib/hnsApi.ts (commit 74cb371).
// Same paths and names, sent straight to hostnsoft-api. Keep in step with it.

import { api } from '../client';
import type { Schedule, ScheduleRun, ScheduleRunsPage } from '@/shared/types';

// Read-only: the panel shows schedules, the AI changes them (embarko.json).
export const schedulesApi = {
  // GET .../schedules — every scheduled job of the app, with its last run.
  list: (companyId: string, projectId: string) =>
    api<{ schedules: Schedule[]; limit: number }>(
      `/companies/${companyId}/projects/${projectId}/schedules`,
    ),

  // GET .../schedules/:scheduleId/runs — one page, newest first, optionally
  // only one result (ok/failed/skipped) or one trigger (schedule/manual).
  runs: (
    companyId: string,
    projectId: string,
    scheduleId: string,
    opts: {
      page?: number;
      limit?: number;
      outcome?: ScheduleRun['outcome'];
      trigger?: ScheduleRun['trigger'];
    } = {},
  ) => {
    const q = new URLSearchParams({
      page: String(opts.page ?? 1),
      limit: String(opts.limit ?? 20),
    });
    if (opts.outcome) q.set('outcome', opts.outcome);
    if (opts.trigger) q.set('trigger', opts.trigger);
    return api<ScheduleRunsPage>(
      `/companies/${companyId}/projects/${projectId}/schedules/${scheduleId}/runs?${q}`,
    );
  },
};
