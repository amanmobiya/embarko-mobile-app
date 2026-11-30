import { useQuery } from '@tanstack/react-query';

import { companiesApi } from '@/core/api/endpoints';
import { useSession } from '@/core/auth/session';
import { keys } from '@/core/query/keys';
import { PERSIST, STALE } from '@/core/query/queryClient';

/**
 * The workspace's own facts, with today's deploy limit and its app limit.
 * The same read Settings makes, so the two share one request and one copy.
 */
export function useWorkspaceLimits() {
  const companyId = useSession((s) => (s.status === 'authed' ? s.activeCompanyId : null));
  return useQuery({
    queryKey: keys.company(companyId ?? 'none'),
    queryFn: () => companiesApi.get(companyId as string),
    enabled: !!companyId,
    staleTime: STALE.slow,
    meta: PERSIST,
  }).data;
}
