import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { membersApi } from '@/core/api/endpoints';
import { keys } from '@/core/query/keys';
import { PERSIST, STALE } from '@/core/query/queryClient';
import type { AccessLevel, MyPermissions, Permission, WorkspaceRole } from '@/shared/types';

import { useSession } from './session';

/**
 * What the signed-in person may do in the open workspace, so a screen can hide
 * what they can't do instead of offering a button that only ends in "you
 * don't have permission". The app's version of the web panel's
 * PermissionsProvider (hostnsoft app/lib/permissions.tsx).
 *
 * Presentation only: the API checks every one of these itself.
 *
 * Until the first answer arrives, everything reads as allowed. Most people
 * are Owners or Admins, and hiding then showing their controls on every
 * launch would be the worse flicker. After that the last answer is kept on
 * the phone, so a return visit opens on it at once.
 */
export interface Permissions {
  loaded: boolean;
  /** The answer has come back, or there won't be one. */
  settled: boolean;
  role: WorkspaceRole | null;
  /** Without projectId: anywhere in the workspace. With it: to that app. */
  can: (permission: Permission, projectId?: string) => boolean;
  /** Their access to one app, or null when unknown or none. */
  levelOf: (projectId: string) => AccessLevel | null;
  /** Whether the last read mentions this app at all (a new app may not be in it yet). */
  knows: (projectId: string) => boolean;
}

export function buildPermissions(data: MyPermissions | null, settled: boolean): Permissions {
  const byApp = new Map((data?.apps ?? []).map((a) => [a.projectId, new Set(a.permissions)]));
  const levels = new Map((data?.apps ?? []).map((a) => [a.projectId, a.level]));
  const workspace = new Set(data?.permissions ?? []);
  return {
    loaded: !!data,
    settled,
    role: data?.role ?? null,
    can: (permission, projectId) => {
      if (!data) return true;
      if (!projectId) return workspace.has(permission);
      return byApp.get(projectId)?.has(permission) ?? false;
    },
    levelOf: (projectId) => levels.get(projectId) ?? null,
    knows: (projectId) => !data || byApp.has(projectId),
  };
}

export function usePermissions(): Permissions {
  const companyId = useSession((s) => (s.status === 'authed' ? s.activeCompanyId : null));

  const query = useQuery({
    queryKey: keys.permissions(companyId ?? 'none'),
    queryFn: () => membersApi.myPermissions(companyId as string),
    enabled: !!companyId,
    staleTime: STALE.slow,
    meta: PERSIST,
  });

  const data = query.data ?? null;
  const settled = !companyId || !!data || query.isError;
  return useMemo(() => buildPermissions(data, settled), [data, settled]);
}
