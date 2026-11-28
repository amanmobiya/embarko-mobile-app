import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import type { ReactNode } from 'react';

import { startQueryLifecycle } from './lifecycle';
import { persistOptions } from './persister';
import { queryClient } from './queryClient';

startQueryLifecycle();

/** Mounted once, in the root layout. */
export function QueryProvider({ children }: { children: ReactNode }) {
  return (
    <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
      {children}
    </PersistQueryClientProvider>
  );
}
