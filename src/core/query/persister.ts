import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';
import type { PersistQueryClientProviderProps } from '@tanstack/react-query-persist-client';
import Constants from 'expo-constants';

import { storage } from '@/core/storage/mmkv';

import { KEEP_MS } from './queryClient';

/**
 * Keeps the safe reads on the phone, so a screen opens on last visit's data
 * and refreshes underneath (build guide, Module 2 step 5).
 *
 * - Only reads marked `meta: PERSIST` are kept. Everything else stays in
 *   memory and is gone when the app closes.
 * - Written at most once a second, however often the data changes, so saving
 *   never makes scrolling stutter.
 * - A new app version starts with an empty cache: old shapes are never read
 *   by new code.
 * - Wiped on sign-out with the rest of the phone's storage.
 */
const persister = createSyncStoragePersister({
  key: 'query.cache',
  throttleTime: 1_000,
  storage: {
    getItem: (key) => storage.getString(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => void storage.remove(key),
  },
});

export const persistOptions: PersistQueryClientProviderProps['persistOptions'] = {
  persister,
  maxAge: KEEP_MS,
  buster: Constants.expoConfig?.version ?? '0',
  dehydrateOptions: {
    shouldDehydrateQuery: (query) =>
      query.state.status === 'success' && query.meta?.persist === true,
  },
};
