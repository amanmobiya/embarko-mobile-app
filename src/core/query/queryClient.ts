import { QueryClient } from '@tanstack/react-query';

import { isRefused } from '@/core/api/errors';

/** How long an answer counts as fresh (build guide, Module 2 step 4). */
export const STALE = {
  /** Lists that change while people work: apps, members, deployments. */
  list: 30_000,
  /** Things that rarely change: plans, capabilities, a profile. */
  slow: 5 * 60_000,
} as const;

/** How long an unused answer is kept, in memory and on the phone. */
export const KEEP_MS = 24 * 60 * 60_000;

/**
 * Mark a read as safe to keep on the phone between launches, so its screen
 * opens at once next time: `meta: PERSIST`. Opt-in on purpose. Never for
 * environment values, Embarko keys or anything about a card.
 */
export const PERSIST = { persist: true } as const;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: STALE.list,
      gcTime: KEEP_MS,
      // One more try for a read the API never answered. Never for an answer
      // of "no" (401, 403, 404…): asking again gets the same answer.
      retry: (failures, error) => !isRefused(error) && failures < 1,
      refetchOnReconnect: true,
      refetchOnWindowFocus: true,
    },
    mutations: {
      // A change is never repeated by itself: the first try may have landed.
      retry: false,
      // And never held back to send later. Offline, it fails at once with
      // "Can't reach Embarko right now", so nothing changes behind the
      // member's back when the network returns.
      networkMode: 'always',
    },
  },
});
