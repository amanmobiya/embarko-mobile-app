import { useQuery } from '@tanstack/react-query';

import { membersApi } from '@/core/api/endpoints';
import { useSession } from '@/core/auth/session';
import { usePermissions } from '@/core/auth/usePermissions';
import { keys } from '@/core/query/keys';
import { PERSIST, queryClient, STALE } from '@/core/query/queryClient';

/** Everyone in the workspace, and the invites still waiting. Opens on last visit's copy. */
export function useMembers() {
  const companyId = useSession((s) => (s.status === 'authed' ? s.activeCompanyId : null));
  return useQuery({
    queryKey: keys.members(companyId ?? 'none'),
    queryFn: () => membersApi.list(companyId as string),
    enabled: !!companyId,
    staleTime: STALE.list,
    meta: PERSIST,
  });
}

/** People asking to join. Only for someone who manages members. */
export function useJoinRequests() {
  const companyId = useSession((s) => s.activeCompanyId);
  const { can, settled } = usePermissions();
  return useQuery({
    queryKey: keys.joinRequests(companyId ?? 'none'),
    queryFn: () => membersApi.joinRequests(companyId as string).then((r) => r.requests),
    enabled: !!companyId && settled && can('members.manage'),
    staleTime: STALE.list,
  });
}

/** The workspace's invite link, or null when there is none. */
export function useInviteLink(enabled: boolean) {
  const companyId = useSession((s) => s.activeCompanyId);
  return useQuery({
    queryKey: keys.inviteLink(companyId ?? 'none'),
    queryFn: () => membersApi.getLink(companyId as string).then((r) => r.link),
    enabled: !!companyId && enabled,
    staleTime: STALE.list,
  });
}

/** After any change to people: read members, requests and permissions again. */
export function refreshMembers(companyId: string | null) {
  if (!companyId) return Promise.resolve();
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: keys.members(companyId) }),
    queryClient.invalidateQueries({ queryKey: keys.joinRequests(companyId) }),
    queryClient.invalidateQueries({ queryKey: keys.permissions(companyId) }),
  ]);
}

/** Whether the signed-in person is an Owner of the open workspace. */
export function useIsOwner(): boolean {
  return usePermissions().role === 'owner';
}
