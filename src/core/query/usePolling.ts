import { useIsFocused } from 'expo-router';
import { useRef } from 'react';

/**
 * A `refetchInterval` for a read that should repeat only while something is
 * still settling (an app building, a domain being checked). The app's version
 * of the web panel's pollWhileVisible (hostnsoft app/lib/pollWhileVisible.ts).
 *
 * It repeats every `intervalMs` while `isSettling(data)` is true and this
 * screen is the one in front, and stops for good `giveUpMs` after the
 * settling began. The cache already pauses every interval while the app is in
 * the background.
 */
export function usePolling<T>(
  isSettling: (data: T | undefined) => boolean,
  { intervalMs, giveUpMs }: { intervalMs: number; giveUpMs: number },
): (query: { state: { data: T | undefined } }) => number | false {
  const focused = useIsFocused();
  const startedAt = useRef<number | null>(null);

  return (query) => {
    if (!isSettling(query.state.data)) {
      startedAt.current = null;
      return false;
    }
    startedAt.current ??= Date.now();
    if (Date.now() - startedAt.current > giveUpMs) return false;
    return focused ? intervalMs : false;
  };
}
