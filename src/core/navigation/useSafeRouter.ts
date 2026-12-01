import { useRouter } from 'expo-router';
import { useMemo } from 'react';

import { navigateOnce } from './navLock';

/**
 * `useRouter()` with every screen change behind the shared lock (navLock.ts).
 * Use this in place of `useRouter` everywhere, so a double tap never opens
 * the same screen twice.
 */
export function useSafeRouter() {
  const router = useRouter();
  return useMemo(
    () => ({
      ...router,
      push: ((...args) => {
        navigateOnce(() => router.push(...args));
      }) as typeof router.push,
      navigate: ((...args) => {
        navigateOnce(() => router.navigate(...args));
      }) as typeof router.navigate,
      replace: ((...args) => {
        navigateOnce(() => router.replace(...args));
      }) as typeof router.replace,
      back: (() => {
        navigateOnce(() => router.back());
      }) as typeof router.back,
      dismiss: ((...args) => {
        navigateOnce(() => router.dismiss(...args));
      }) as typeof router.dismiss,
      dismissTo: ((...args) => {
        navigateOnce(() => router.dismissTo(...args));
      }) as typeof router.dismissTo,
    }),
    [router],
  );
}
