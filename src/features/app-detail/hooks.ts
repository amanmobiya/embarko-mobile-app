import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import {
  alertsApi,
  deploymentsApi,
  membersApi,
  projectsApi,
  schedulesApi,
} from '@/core/api/endpoints';
import { useSession } from '@/core/auth/session';
import { usePermissions } from '@/core/auth/usePermissions';
import { keys } from '@/core/query/keys';
import { PERSIST, STALE } from '@/core/query/queryClient';
import { usePolling } from '@/core/query/usePolling';
import { useProjects } from '@/features/home/useProjects';
import type { Deployment, Permission, Project } from '@/shared/types';

import { problemFromRow, withIncidents, withSchedules, type Problem } from './problem';

/**
 * One app. It comes from the list Home already has, so opening an app from
 * Home costs no request and shows its name and state at once. Only an app
 * that is not in the list (opened from a link) is asked for by itself.
 */
export function useProject(projectId: string) {
  const companyId = useSession((s) => s.activeCompanyId);
  const list = useProjects();
  const fromList = list.data?.find((p) => p.id === projectId) ?? null;
  const askAlone = !!companyId && !!list.data && !fromList;

  const alone = useQuery({
    queryKey: keys.projectDetail(companyId ?? 'none', projectId),
    queryFn: () => projectsApi.get(companyId as string, projectId),
    enabled: askAlone,
    staleTime: STALE.list,
  });

  const project: Project | null = fromList ?? alone.data ?? null;
  return {
    project,
    loading: !project && (list.isPending || (askAlone && alone.isPending)),
    error: !project ? (alone.error ?? (list.data ? null : list.error)) : null,
  };
}

/**
 * Who has a Private app. A Public app needs no list (anyone with the link can
 * open it), so nothing is asked for one.
 */
export function useAppAccessList(project: Project, always = false) {
  const companyId = useSession((s) => s.activeCompanyId);
  return useQuery({
    queryKey: keys.appAccess(companyId ?? 'none', project.id),
    queryFn: () => membersApi.appAccess(companyId as string, project.id),
    // The header asks only for a Private app; the Members tab always asks.
    enabled: !!companyId && (always || project.isLocked),
    staleTime: STALE.list,
  });
}

/**
 * What is wrong with an app that needs attention. The sentence is on screen
 * at once, from the app's own row; the cause is one more read, made only when
 * `needsAttention` is true.
 */
export function useAppProblem(project: Project, needsAttention: boolean): Problem {
  const companyId = useSession((s) => s.activeCompanyId);
  const base = useMemo(() => problemFromRow(project), [project]);
  const ask = needsAttention && !!companyId;

  const incidents = useQuery({
    queryKey: keys.incidents(companyId ?? 'none', project.id),
    queryFn: () => alertsApi.incidents(companyId as string, project.id),
    enabled: ask && (base.kind === 'crash' || base.kind === 'unknown'),
    staleTime: STALE.list,
  });
  const schedules = useQuery({
    queryKey: keys.schedules(companyId ?? 'none', project.id),
    queryFn: () => schedulesApi.list(companyId as string, project.id),
    enabled: ask && base.kind === 'job',
    staleTime: STALE.list,
  });

  return useMemo(() => {
    if (incidents.data) return withIncidents(base, incidents.data.incidents);
    if (schedules.data) return withSchedules(base, schedules.data.schedules);
    return base;
  }, [base, incidents.data, schedules.data]);
}

/**
 * What this person may do to one app. The permissions read lists apps as they
 * were when it was made, so an app deployed since is missing from it; until
 * it is known, the app's controls show (the API still refuses what it must).
 */
export function useAppCan(projectId: string): (permission: Permission) => boolean {
  const { can, knows } = usePermissions();
  return (permission) => (knows(projectId) ? can(permission, projectId) : true);
}

function newestFirst(updates: Deployment[]): Deployment[] {
  return [...updates].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

/**
 * Every update the app has had, newest first. Opens on last visit's copy.
 * An update in flight finishes in front of you (re-read every 4s for up to
 * 15 minutes, as the web does); nothing polls otherwise.
 */
export function useDeployments(projectId: string, enabled = true) {
  const companyId = useSession((s) => s.activeCompanyId);
  const refetchInterval = usePolling<Deployment[]>(
    (updates) => updates?.some((d) => d.status === 'in_progress') ?? false,
    { intervalMs: 4_000, giveUpMs: 15 * 60_000 },
  );
  return useQuery({
    queryKey: keys.deployments(companyId ?? 'none', projectId),
    queryFn: () => deploymentsApi.list(companyId as string, projectId),
    enabled: !!companyId && enabled,
    staleTime: STALE.list,
    select: newestFirst,
    refetchInterval,
    meta: PERSIST,
  });
}
