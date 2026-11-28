import { useQuery } from '@tanstack/react-query';

import { projectsApi } from '@/core/api/endpoints';
import { useSession } from '@/core/auth/session';
import { keys } from '@/core/query/keys';
import { PERSIST, STALE } from '@/core/query/queryClient';
import { usePolling } from '@/core/query/usePolling';
import { isDeploying } from '@/shared/status';
import type { Project } from '@/shared/types';

import { useDeployWatch } from './deployWatch';

/**
 * Newest first, as the web panel's phone list shows them. Done here, once per
 * answer from the API, and never while a screen draws.
 */
function newestFirst(projects: Project[]): Project[] {
  return [...projects].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

/**
 * The open workspace's apps. The app's version of the web panel's useProjects
 * (hostnsoft app/lib/useProjects.ts).
 *
 * - Opens on last visit's copy, then swaps in the live read.
 * - A failed re-read keeps the list it had.
 * - While an app builds or starts, or just after the Embarko prompt was
 *   copied, it re-reads every 5s while this screen is in front, for at most
 *   10 minutes.
 */
export function useProjects() {
  const companyId = useSession((s) => (s.status === 'authed' ? s.activeCompanyId : null));
  const expectingNew = useDeployWatch((s) => s.countAtCopy !== null);

  const refetchInterval = usePolling<Project[]>(
    (projects) => expectingNew || (projects?.some(isDeploying) ?? false),
    { intervalMs: 5_000, giveUpMs: 10 * 60_000 },
  );

  return useQuery({
    queryKey: keys.projects(companyId ?? 'none'),
    queryFn: () => projectsApi.list(companyId as string),
    enabled: !!companyId,
    staleTime: STALE.list,
    select: newestFirst,
    refetchInterval,
    meta: PERSIST,
  });
}
