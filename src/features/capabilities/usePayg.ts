import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { integrationsApi } from '@/core/api/endpoints';
import { errorMessage } from '@/core/api/errors';
import { useSession } from '@/core/auth/session';
import { keys } from '@/core/query/keys';
import { queryClient, STALE } from '@/core/query/queryClient';

/**
 * "Pay as you use": one switch for the whole workspace, which an Owner turns
 * on. Anyone else can ask the Owners to. After the web panel's Capabilities.
 *
 * `state` is null while it is being read, and "unavailable" when it can't be
 * (the service isn't set up here, or the read failed).
 */
export function usePayg() {
  const companyId = useSession((s) => (s.status === 'authed' ? s.activeCompanyId : null));
  const key = keys.integrations(companyId ?? 'none');
  const [asked, setAsked] = useState<string | null>(null);

  const read = useQuery({
    queryKey: key,
    queryFn: () => integrationsApi.workspace(companyId as string),
    enabled: !!companyId,
    staleTime: STALE.slow,
    retry: false,
  });

  const set = useMutation({
    mutationFn: (enabled: boolean) => integrationsApi.setWorkspace(companyId as string, enabled),
    onSuccess: (next) => queryClient.setQueryData(key, next),
  });
  const ask = useMutation({
    mutationFn: () => integrationsApi.requestWorkspace(companyId as string),
    onSuccess: ({ ownersNotified }) =>
      setAsked(
        ownersNotified
          ? 'Asked. The Owners have an email.'
          : 'Already asked today. The Owners have the email.',
      ),
  });

  const failure = set.error ?? ask.error;
  return {
    state: read.data ?? (read.isError ? ('unavailable' as const) : null),
    on: !!read.data?.enabled,
    canChange: !!read.data?.canChange,
    busy: set.isPending || ask.isPending,
    asked,
    error: failure ? errorMessage(failure) : null,
    turnOn: () => set.mutate(true),
    turnOff: () => set.mutate(false),
    askOwners: () => ask.mutate(),
  };
}
