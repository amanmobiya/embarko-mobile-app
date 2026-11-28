// Ported from the web panel: hostnsoft app/lib/hnsApi.ts (commit 74cb371).
// Same paths and names, sent straight to hostnsoft-api. Keep in step with it.

import { api } from '../client';
import type { AnalyticsRange, ProjectAnalytics } from '@/shared/types';

export const analyticsApi = {
  // GET /companies/:companyId/projects/:projectId/analytics — traffic and
  // resource usage over `range`. The series arrive pre-bucketed for charting
  // (hourly for 24h, 6-hourly for 7d, daily above that), so nothing here
  // re-buckets them.
  //
  // A 503 from this endpoint means the analytics pipeline is unreachable, not
  // that the app is idle — an idle app answers 200 with zeroes. Callers must
  // keep those apart; see ANALYTICS_UNAVAILABLE below.
  project: (companyId: string, projectId: string, range: AnalyticsRange = '24h') =>
    api<ProjectAnalytics>(`/companies/${companyId}/projects/${projectId}/analytics?range=${range}`),
};

// The API answers 503 when visit counts are not available for this app.
export const ANALYTICS_UNAVAILABLE = 503;
